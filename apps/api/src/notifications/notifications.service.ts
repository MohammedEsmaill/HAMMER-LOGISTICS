import { monthlyClearerSummaries } from '../finance/clearer-messages';
import {
  APPROVABLE,
  type ApprovableType,
} from '../finance/approvals/approvable';
import { whatsappNumber } from './whatsapp-number';
import { openContact } from '../common/crypto/personal-data';
import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { NotificationKind, Prisma, ShipmentStage } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../auth/auth-user';
import { ListQueryDto, Page, pageArgs } from '../common/dto/list-query.dto';
import { todayCairo } from '../finance/money';
import { PendingReceiptsService } from '../finance/pending-receipts.service';
import { depositAlert } from '../finance/collections.service';
import { SCAN_ROLE } from '../shipments/access-scope';
import {
  DOCUMENT_SECTIONS,
  missingDocumentsWhere,
  SECTION_LABELS,
} from '../shipments/document-sections';
import { PrismaService } from '../prisma/prisma.service';
import { StageHistoryEntry } from '../shipments/stage-history';
import {
  activeShipmentWhere,
  shipmentKind,
  stageLabel,
} from '../shipments/stages';
import { InboxService } from '../inbox/inbox.service';
import { acidStatus } from '../nafeza/acids.service';
import { daysSince, nafezaState } from '../nafeza/nafeza-state';
import { WhatsappService } from './whatsapp.service';
import { cardChecks } from '../finance/card-checks';

type Tx = Prisma.TransactionClient;

export interface WhatsappGroup {
  jid: string;
  name: string;
}

const GROUP_KEY = 'whatsapp.group';
/** The clearers' monthly summary on their WhatsApp: on unless turned off. */
const CLEARER_MONTHLY_KEY = 'whatsapp.clearerMonthly';
const STUCK_SCAN_KEY = 'notifications.stuck-scan';
/** The morning alerts go out from 9 AM, Cairo time. */
export const MORNING_HOUR = 9;
export const STUCK_HOURS = 48;
/** A custody open this many days is a reminder in the bell, then again every week. */
export const OPEN_CUSTODY_DAYS = 5;
/** A clearer's custody waits for the shipment's settlement: late after 20 days. */
export const OPEN_CLEARER_CUSTODY_DAYS = 20;
/** A transfer or a cheque not confirmed in the account after this many days: reminded daily. */
export const DEPOSIT_REMIND_DAYS = 2;
/** An awaited original receipt: the recorder is reminded from this many days on. */
export const RECEIPT_REMIND_DAYS = 2;
/** How long a custody may stay open before it is late, by who holds it. */
export const lateAfter = (holderType: string) =>
  holderType === 'CLEARER' ? OPEN_CLEARER_CUSTODY_DAYS : OPEN_CUSTODY_DAYS;
const CUSTODY_REPEAT_DAYS = 7;
const MAX_ATTEMPTS = 5;
/** Messages still unsent after this long are dropped, not sent late. */
const STALE_MS = 36 * 3600_000;
const DAY_MS = 86_400_000;

const MODE: Record<string, string> = {
  IMPORT_SEA: 'وارد بحري',
  IMPORT_AIR: 'وارد جوي',
  IMPORT_FREE_ZONE: 'وارد منطقة حرة',
  EXPORT_SEA: 'صادر بحري',
  EXPORT_AIR: 'صادر جوي',
};

const SHIPMENT_INFO = {
  id: true,
  fileNo: true,
  direction: true,
  mode: true,
  vesselName: true,
  eta: true,
  mblNumber: true,
  hblNumber: true,
  packagesCount: true,
  certificateNo: true,
  arrivalDate: true,
  deliveredToPortDate: true,
  storageFreeDays: true,
  demurrageFreeDays: true,
  operationEmployeeId: true,
  currentStage: true,
  stageHistory: true,
  client: { select: { name: true, specialCase: true } },
  factory: { select: { name: true } },
  operationEmployee: { select: { fullName: true, phone: true } },
  loadingPort: { select: { name: true } },
  dischargePort: { select: { name: true } },
  freeZone: { select: { name: true } },
} satisfies Prisma.ShipmentSelect;

type ShipmentInfo = Prisma.ShipmentGetPayload<{ select: typeof SHIPMENT_INFO }>;

function cairoHour(now = new Date()): number {
  return Number(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Africa/Cairo',
      hour: '2-digit',
      hourCycle: 'h23',
    }).format(now),
  );
}

const day = (d: Date) => d.toISOString().slice(0, 10);
/** 2026-11-15 → 15/11/2026 */
const dmy = (d: Date) => day(d).split('-').reverse().join('/');

function place(s: ShipmentInfo): string | undefined {
  if (s.mode === 'FREE_ZONE') return s.freeZone?.name;
  return (s.direction === 'IMPORT' ? s.dischargePort : s.loadingPort)?.name;
}

function header(s: ShipmentInfo): string[] {
  const kind = shipmentKind(s.direction, s.mode);
  return [
    `رقم الملف: *${s.fileNo}* (${MODE[kind]})`,
    ...(refLine(s) ? [refLine(s)] : []),
    `العميل: ${s.client.name}`,
    ...(place(s)
      ? [
          `${s.mode === 'FREE_ZONE' ? 'المنطقة الحرة' : s.direction === 'IMPORT' ? 'ميناء الوصول' : 'ميناء الشحن'}: ${place(s)}`,
        ]
      : []),
    ...(s.vesselName ? [`اسم السفينة: ${s.vesselName}`] : []),
    `مسؤول التشغيل: ${s.operationEmployee.fullName}`,
  ];
}

export { whatsappNumber } from './whatsapp-number';

/** "@201012345678" in the text with its id beside it, or the plain name when there is no number. */
function mention(person: { fullName: string; phone: string | null }) {
  const number = whatsappNumber(
    openContact({ phone: person.phone ?? '' }).phone,
  );
  return number
    ? { text: `@${number}`, jid: `${number}@s.whatsapp.net` }
    : { text: person.fullName, jid: null };
}

/** The bill of lading the team knows the shipment by (the master, or the house one). */
const billOf = (s: Pick<ShipmentInfo, 'mblNumber' | 'hblNumber'>) =>
  s.mblNumber ?? s.hblNumber;

/** The line every message carries: بوليصة رقم … للمتعامل (المصنع) … شهادة رقم … */
function refLine(s: ShipmentInfo): string {
  return [
    billOf(s) ? `بوليصة رقم ${billOf(s)}` : null,
    s.factory?.name ? `للمتعامل ${s.factory.name}` : null,
    s.certificateNo ? `شهادة رقم ${s.certificateNo}` : null,
  ]
    .filter(Boolean)
    .join(' ');
}

/** When the shipment entered its current stage. */
export function stageSince(
  s: Pick<ShipmentInfo, 'currentStage' | 'stageHistory'>,
): Date | null {
  const history = (s.stageHistory as unknown as StageHistoryEntry[]) ?? [];
  for (let i = history.length - 1; i >= 0; i--) {
    if (history[i].to === s.currentStage) return new Date(history[i].at);
  }
  return null;
}

/** Arabic counting: يوم، يومان، 3 أيام، 11 يومًا */
function count(
  n: number,
  one: string,
  two: string,
  few: string,
  many: string,
): string {
  if (n === 1) return one;
  if (n === 2) return two;
  if (n % 100 >= 3 && n % 100 <= 10) return `${n} ${few}`;
  return `${n} ${many}`;
}

function duration(ms: number): string {
  const days = Math.floor(ms / DAY_MS);
  const hours = Math.floor((ms % DAY_MS) / 3600_000);
  const d = count(days, 'يوم', 'يومين', 'أيام', 'يومًا');
  const h = count(hours, 'ساعة', 'ساعتين', 'ساعات', 'ساعة');
  if (days === 0) return h;
  return hours ? `${d} و${h}` : d;
}

/**
 * The staff WhatsApp group alerts: a vessel arriving tomorrow, shipments stuck in one
 * stage (one message per operation employee, who is mentioned), and expiring papers. Alerts are queued in the database (once per event, by
 * dedupe key) and sent in order while the number is linked, so none is lost on a restart.
 */
@Injectable()
export class NotificationsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(NotificationsService.name);
  private timers: NodeJS.Timeout[] = [];
  private scanning = false;
  private sending = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly whatsapp: WhatsappService,
    private readonly audit: AuditService,
    private readonly inbox: InboxService,
  ) {}

  onModuleInit() {
    if (process.env.NODE_ENV === 'test') return; // tests run the steps themselves
    this.timers.push(setInterval(() => void this.scan(), 60_000));
    this.timers.push(setInterval(() => void this.sendPending(), 20_000));
  }

  onModuleDestroy() {
    this.timers.forEach(clearInterval);
  }

  // ---- queue ----

  private async enqueue(
    tx: Tx | PrismaService,
    kind: NotificationKind,
    dedupeKey: string,
    text: string,
    shipmentId?: number,
    mentions: string[] = [],
  ): Promise<boolean> {
    const { count } = await tx.notification.createMany({
      data: [{ kind, dedupeKey, text, shipmentId, mentions }],
      skipDuplicates: true,
    });
    return count > 0;
  }

  /** Called in the registration transaction: the team's bell, only if the shipment is saved. */
  async newShipment(tx: Tx, shipmentId: number, actorId?: number) {
    const s = await tx.shipment.findUniqueOrThrow({
      where: { id: shipmentId },
      select: SHIPMENT_INFO,
    });
    // the bell only: the group does not get a message for a new shipment
    await this.inbox.forShipment(tx, s.id, {
      kind: 'SHIPMENT_NEW',
      key: `NEW:${s.id}`,
      title: `شحنة جديدة ${s.fileNo}`,
      body: `${s.client.name}${s.eta ? ` · الوصول المتوقع ${dmy(s.eta)}` : ''}`,
      exceptUserId: actorId,
    });
    // a sea import: the Nafeza team starts its follow-up
    // (not a special-case client's (H.E): its shipments have no Nafeza follow-up)
    if (s.direction === 'IMPORT' && s.mode === 'SEA' && !s.client.specialCase) {
      const users = await this.inbox.usersWith(tx, 'shipments.nafeza');
      await this.inbox.forUsers(tx, users, {
        kind: 'NAFEZA',
        key: `NAFEZA_NEW:${s.id}`,
        title: `شحنة وارد بحري جديدة ${s.fileNo}`,
        body: `${s.client.name} · تابعها من تبويب النافذة`,
        exceptUserId: actorId,
        link: `/shipments/${s.id}?tab=customs`,
        shipmentId: s.id,
      });
    }
  }

  // ---- the morning alerts ----

  /** Runs every minute; from 9 AM Cairo it queues what is due today. */
  async scan(now = new Date()) {
    if (this.scanning || cairoHour(now) < MORNING_HOUR) return;
    this.scanning = true;
    try {
      await this.etaTomorrow(now);
      await this.etaPassed(now);
      await this.stuck(now);
      await this.openCustodies(now);
      await this.awaitingDeposits(now);
      await this.documentsMissing(now);
      await this.einvoicePending(now);
      await this.receiptsPending(now);
      await this.rejectedOpen(now);
      await this.freeDaysEnding(now);
      await this.documentsDue(now);
      await this.clearerMonthly(now);
      await this.nafezaMorning(now);
      await this.cardChecks(now);
    } catch (error) {
      this.logger.error(`Notification scan failed: ${String(error)}`);
    } finally {
      this.scanning = false;
    }
  }

  /** The visa cards: not reconciled lately, receipts behind a funding, claims still open. */
  cardChecks(now = new Date()): Promise<number> {
    return cardChecks(this.prisma, now);
  }

  /**
   * The Nafeza team's morning: sea imports whose attachments are missing or not right
   * for 3 days or more, holds past their expected day, and booked ACID numbers near or
   * past their six months; and to each shipment's team, a shipment just approved.
   */
  async nafezaMorning(now = new Date()): Promise<number> {
    const today = day(now);
    const users = await this.inbox.usersWith(this.prisma, 'shipments.nafeza');
    let sent = 0;
    const open = await this.prisma.shipment.findMany({
      where: {
        direction: 'IMPORT',
        mode: 'SEA',
        client: { specialCase: false },
        approvalDate: null,
        currentStage: {
          notIn: ['APPROVED', 'DUTIES_PAID', 'RELEASE_DELIVERED', 'CLEARED'],
        },
      },
      select: {
        id: true,
        fileNo: true,
        createdAt: true,
        referenceNumber: true,
        currentStage: true,
        deliveryOrderDate: true,
        certificateNo: true,
        certificateDate: true,
        examinationDate: true,
        inspectionDate: true,
        noInspection: true,
        approvalDate: true,
        stageHistory: true,
        nafeza: true,
      },
    });
    const attachments = open.filter((s) => {
      const st = nafezaState(s);
      return (
        (st.status === 'NO_ATTACHMENTS' || st.status === 'BAD_ATTACHMENTS') &&
        daysSince(st.since, now) >= 3
      );
    });
    if (attachments.length && users.length) {
      await this.inbox.forUsers(this.prisma, users, {
        kind: 'NAFEZA',
        key: `NAFEZA_ATT:${today}`,
        title: `مرفقات نافذة ناقصة أو بها مشكلة: ${attachments.length} شحنة`,
        body: attachments
          .slice(0, 6)
          .map((s) => s.fileNo)
          .join('، '),
        link: '/nafeza?step=ATTACHMENTS',
      });
      sent++;
    }
    const overdue = await this.prisma.shipmentHold.findMany({
      where: { resolvedAt: null, expectedOn: { lt: new Date(today) } },
      include: {
        type: { select: { name: true } },
        shipment: { select: { fileNo: true } },
      },
    });
    if (overdue.length && users.length) {
      await this.inbox.forUsers(this.prisma, users, {
        kind: 'NAFEZA',
        key: `NAFEZA_HOLD:${today}`,
        title: `عوائق عدّت موعدها: ${overdue.length}`,
        body: overdue
          .slice(0, 6)
          .map((h) => `${h.shipment.fileNo} · ${h.type.name}`)
          .join('، '),
        link: '/nafeza?late=1',
      });
      sent++;
    }
    const acids = (await this.prisma.acidReservation.findMany()).filter(
      (a) => acidStatus(a, new Date(today)).status !== 'ISSUED',
    );
    if (acids.length && users.length) {
      await this.inbox.forUsers(this.prisma, users, {
        kind: 'NAFEZA',
        key: `NAFEZA_ACID:${today}`,
        title: `أرقام ACID تحتاج مد فترة أو تقرب منها: ${acids.length}`,
        body: acids
          .slice(0, 4)
          .map((a) => a.acidNo)
          .join('، '),
        link: '/acids',
      });
      sent++;
    }
    // approved in the last three days: the operation picks up the payment and release
    const approved = await this.prisma.shipment.findMany({
      where: {
        direction: 'IMPORT',
        mode: 'SEA',
        client: { specialCase: false },
        approvalDate: { gte: new Date(new Date(today).getTime() - 3 * DAY_MS) },
      },
      select: { id: true, fileNo: true, approvalDate: true },
    });
    for (const s of approved) {
      await this.inbox.forShipment(this.prisma, s.id, {
        kind: 'NAFEZA',
        key: `NAFEZA_APPROVED:${s.id}`,
        title: `اعتُمدت الشحنة ${s.fileNo}`,
        body: `انتهى دور النافذة · اعتماد ${dmy(s.approvalDate!)}: السداد والصرف`,
      });
      sent++;
    }
    return sent;
  }

  /**
   * Registered shipments whose vessel is due tomorrow. Keyed by the ETA, so a vessel
   * put back to a new date is announced again the day before that date; an ETA set to
   * tomorrow later in the day is still announced.
   */
  async etaTomorrow(now = new Date()): Promise<number> {
    const tomorrow = new Date(todayCairo(now).getTime() + DAY_MS);
    const due = await this.prisma.shipment.findMany({
      // an arrival date written: it came, no more ETA alerts
      where: { currentStage: 'REGISTERED', eta: tomorrow, arrivalDate: null },
      select: SHIPMENT_INFO,
      orderBy: { id: 'asc' },
    });
    let queued = 0;
    for (const s of due) {
      await this.inbox.forShipment(this.prisma, s.id, {
        kind: 'SHIPMENT_ETA',
        key: `ETA:${s.id}:${day(tomorrow)}`,
        title: `وصول متوقع غداً ${s.fileNo}`,
        body: `${s.client.name}${s.vesselName ? ` · ${s.vesselName}` : ''} · ${dmy(tomorrow)}`,
      });
      const who = mention(s.operationEmployee);
      const text = [
        '🚢 *وصول متوقع غداً*',
        ...header(s).filter((l) => !l.startsWith('مسؤول التشغيل')),
        `عدد الطرود: ${s.packagesCount}`,
        `تاريخ الوصول المتوقع: ${dmy(tomorrow)}`,
        '',
        `مسؤول التشغيل: ${who.text}`,
      ].join('\n');
      if (
        await this.enqueue(
          this.prisma,
          'ETA_TOMORROW',
          `ETA:${s.id}:${day(tomorrow)}`,
          text,
          s.id,
          who.jid ? [who.jid] : [],
        )
      )
        queued++;
    }
    return queued;
  }

  /**
   * Once a day: shipments in the same stage for over 48 hours, in one message. Not for
   * registered shipments (they wait for the vessel) or finished ones.
   */
  async stuck(now = new Date()): Promise<number> {
    const today = day(todayCairo(now));
    const done = await this.prisma.setting.findUnique({
      where: { key: STUCK_SCAN_KEY },
    });
    if (done?.value === today) return 0;

    const rows = await this.prisma.shipment.findMany({
      where: {
        AND: [
          activeShipmentWhere(),
          { currentStage: { not: ShipmentStage.REGISTERED } },
        ],
      },
      select: SHIPMENT_INFO,
      orderBy: { id: 'asc' },
    });
    const late = rows
      .map((s) => ({ s, since: stageSince(s) }))
      .filter(
        (x): x is { s: ShipmentInfo; since: Date } =>
          !!x.since &&
          now.getTime() - x.since.getTime() > STUCK_HOURS * 3600_000,
      )
      .sort((a, b) => a.since.getTime() - b.since.getTime());

    for (const { s, since } of late) {
      await this.inbox.forShipment(this.prisma, s.id, {
        kind: 'SHIPMENT_STUCK',
        key: `STUCK:${s.id}:${s.currentStage}:${today}`,
        title: `شحنة متأخرة ${s.fileNo}`,
        body: `${s.client.name} · ${stageLabel(shipmentKind(s.direction, s.mode), s.currentStage)} منذ ${duration(now.getTime() - since.getTime())}`,
      });
    }
    // one message per operation employee, with all their late shipments and a
    // mention of them at the end
    const byEmployee = new Map<number, { s: ShipmentInfo; since: Date }[]>();
    for (const x of late) {
      const list = byEmployee.get(x.s.operationEmployeeId) ?? [];
      list.push(x);
      byEmployee.set(x.s.operationEmployeeId, list);
    }
    for (const [employeeId, list] of byEmployee) {
      const who = mention(list[0].s.operationEmployee);
      const blocks = list.map(({ s, since }) =>
        [
          `• *${s.fileNo}* — ${s.client.name}`,
          ...(refLine(s) ? [`  ${refLine(s)}`] : []),
          `  عدد الطرود: ${s.packagesCount}`,
          `  تجاوزت ${STUCK_HOURS} ساعة في مرحلة ${stageLabel(shipmentKind(s.direction, s.mode), s.currentStage)} (منذ ${duration(now.getTime() - since.getTime())})`,
        ].join('\n'),
      );
      const text = [
        `⏳ *شحنات متأخرة*: ${list.length}`,
        '',
        ...blocks,
        '',
        `مسؤول التشغيل: ${who.text}`,
      ].join('\n');
      await this.enqueue(
        this.prisma,
        'STUCK',
        `STUCK:${today}:${employeeId}`,
        text,
        undefined,
        who.jid ? [who.jid] : [],
      );
    }
    await this.prisma.setting.upsert({
      where: { key: STUCK_SCAN_KEY },
      update: { value: today },
      create: { key: STUCK_SCAN_KEY, value: today },
    });
    return late.length;
  }

  /**
   * Once a day: registered shipments whose ETA has passed, so no one has marked them
   * arrived. One group message per operation employee (mentioned at the end), and the
   * shipment team's bell.
   */
  async etaPassed(now = new Date()): Promise<number> {
    const today = todayCairo(now);
    const rows = await this.prisma.shipment.findMany({
      where: {
        currentStage: 'REGISTERED',
        eta: { lt: today },
        arrivalDate: null,
      },
      select: SHIPMENT_INFO,
      orderBy: { eta: 'asc' },
    });
    const byEmployee = new Map<number, ShipmentInfo[]>();
    for (const s of rows) {
      const late = Math.round((today.getTime() - s.eta!.getTime()) / DAY_MS);
      await this.inbox.forShipment(this.prisma, s.id, {
        kind: 'SHIPMENT_ETA_PASSED',
        key: `ETA_PASSED:${s.id}:${day(today)}`,
        title: `${s.fileNo} تجاوزت موعد وصولها`,
        body: `${s.client.name} · كان متوقعاً ${dmy(s.eta!)} (منذ ${count(late, 'يوم', 'يومين', 'أيام', 'يومًا')}) وما زالت في التسجيل`,
      });
      const list = byEmployee.get(s.operationEmployeeId) ?? [];
      list.push(s);
      byEmployee.set(s.operationEmployeeId, list);
    }
    for (const [employeeId, list] of byEmployee) {
      const who = mention(list[0].operationEmployee);
      const blocks = list.map((s) =>
        [
          `• *${s.fileNo}* — ${s.client.name}`,
          ...(refLine(s) ? [`  ${refLine(s)}`] : []),
          ...(s.vesselName ? [`  اسم السفينة: ${s.vesselName}`] : []),
          `  الوصول المتوقع كان: ${dmy(s.eta!)}`,
        ].join('\n'),
      );
      const text = [
        `🕓 *تجاوزت موعد وصولها وما زالت في التسجيل*: ${list.length}`,
        'إذا وصلت فحدّث المرحلة، وإذا تأخرت فحدّث تاريخ الوصول المتوقع.',
        '',
        ...blocks,
        '',
        `مسؤول التشغيل: ${who.text}`,
      ].join('\n');
      await this.enqueue(
        this.prisma,
        'ETA_PASSED',
        `ETA_PASSED:${day(today)}:${employeeId}`,
        text,
        undefined,
        who.jid ? [who.jid] : [],
      );
    }
    return rows.length;
  }

  /**
   * Sea shipments whose free days at the port (storage, demurrage) end tomorrow: the
   * shipment's operation employee, in the bell and on WhatsApp. Counted from the arrival,
   * that day being the first, until the shipment is cleared (imports only).
   */
  async freeDaysEnding(now = new Date()): Promise<number> {
    const tomorrow = new Date(todayCairo(now).getTime() + DAY_MS);
    const rows = await this.prisma.shipment.findMany({
      where: {
        mode: 'SEA',
        OR: [
          { storageFreeDays: { not: null } },
          { demurrageFreeDays: { not: null } },
        ],
        // exports keep no free days
        direction: 'IMPORT',
        arrivalDate: { not: null },
        currentStage: { not: 'CLEARED' },
        AND: [activeShipmentWhere()],
      },
      select: SHIPMENT_INFO,
      orderBy: { id: 'asc' },
    });
    let queued = 0;
    for (const s of rows) {
      const start = s.arrivalDate!;
      for (const [label, days, tag] of [
        ['الحراسة', s.storageFreeDays, 'STORAGE'],
        ['الغرامة', s.demurrageFreeDays, 'DEMURRAGE'],
      ] as const) {
        if (!days) continue;
        const last = new Date(start.getTime() + (days - 1) * DAY_MS);
        if (last.getTime() !== tomorrow.getTime()) continue;
        const key = `FREE:${tag}:${s.id}:${day(last)}`;
        const users = await this.prisma.user.findMany({
          where: {
            employeeId: s.operationEmployeeId,
            deletedAt: null,
            isActive: true,
          },
          select: { id: true },
        });
        await this.inbox.forUsers(
          this.prisma,
          users.map((u) => u.id),
          {
            kind: 'FREE_DAYS_ENDING',
            key,
            title: `غداً آخر يوم سماح ${label} ${s.fileNo}`,
            body: `${s.client.name}${refLine(s) ? ` · ${refLine(s)}` : ''} · آخر يوم ${dmy(last)}`,
            link: `/shipments/${s.id}`,
            shipmentId: s.id,
          },
        );
        const who = mention(s.operationEmployee);
        const text = [
          `⚠️ *غداً آخر يوم سماح ${label}*`,
          ...header(s).filter((l) => !l.startsWith('مسؤول التشغيل')),
          `${s.direction === 'IMPORT' ? 'تاريخ الوصول' : 'تاريخ تسليم الحاويات للميناء'}: ${dmy(start)}`,
          `أيام سماح ${label}: ${days} · آخر يوم: ${dmy(last)}`,
          '',
          `مسؤول التشغيل: ${who.text}`,
        ].join('\n');
        if (
          await this.enqueue(
            this.prisma,
            'FREE_DAYS_ENDING',
            key,
            text,
            s.id,
            who.jid ? [who.jid] : [],
          )
        )
          queued++;
      }
    }
    return queued;
  }

  /**
   * Custodies open over OPEN_CUSTODY_DAYS (a clearer's: OPEN_CLEARER_CUSTODY_DAYS): the
   * bell only (no WhatsApp), to who settles custodies and to who issued it; again every
   * week while it stays open.
   */
  async openCustodies(now = new Date()): Promise<number> {
    const today = todayCairo(now);
    const custodies = await this.prisma.custody.findMany({
      where: {
        status: 'OPEN',
        approvalStatus: { notIn: ['REJECTED', 'CANCELLED'] },
        issueDate: {
          lte: new Date(today.getTime() - OPEN_CUSTODY_DAYS * DAY_MS),
        },
      },
      select: {
        id: true,
        custodyNo: true,
        holderType: true,
        issueDate: true,
        amount: true,
        currency: true,
        createdById: true,
        agent: { select: { fullName: true } },
        clearer: { select: { fullName: true } },
        beneficiary: { select: { name: true } },
        shipment: { select: { id: true, fileNo: true } },
      },
    });
    if (!custodies.length) return 0;
    const settlers = await this.inbox.usersWith(
      this.prisma,
      'finance.custody.settle',
    );
    let late = 0;
    for (const c of custodies) {
      const age = Math.round(
        (today.getTime() - c.issueDate.getTime()) / DAY_MS,
      );
      const after = lateAfter(c.holderType);
      if (age < after) continue;
      late++;
      const round = Math.floor((age - after) / CUSTODY_REPEAT_DAYS);
      const holder =
        c.clearer?.fullName ?? c.agent?.fullName ?? c.beneficiary?.name ?? '';
      await this.inbox.forUsers(this.prisma, [...settlers, c.createdById], {
        kind: 'CUSTODY_OPEN',
        key: `CUSTODY_OPEN:${c.id}:${round}`,
        title: `عهدة ${c.custodyNo} مفتوحة من ${count(age, 'يوم', 'يومين', 'أيام', 'يومًا')}`,
        body: `${holder ? `${holder} · ` : ''}ملف ${c.shipment.fileNo} · ${c.amount.toFixed(2)} ${c.currency === 'EGP' ? 'ج' : '$'} · تحتاج إلى تصفية`,
        link: `/custodies?search=${encodeURIComponent(c.custodyNo)}`,
        shipmentId: c.shipment.id,
      });
    }
    return late;
  }

  /**
   * Each morning, to the SCAN desk: the shipments under operation whose papers are not
   * complete (a part with no file yet), the oldest of them, and the parts missing.
   */
  async documentsMissing(now = new Date()): Promise<number> {
    const where = { AND: [activeShipmentWhere(), missingDocumentsWhere()] };
    const count = await this.prisma.shipment.count({ where });
    if (!count) return 0;
    const role = { name: SCAN_ROLE };
    const scan = (
      await this.prisma.user.findMany({
        where: {
          deletedAt: null,
          isActive: true,
          OR: [{ role }, { extraRoles: { some: { role } } }],
        },
        select: { id: true },
      })
    ).map((u) => u.id);
    if (!scan.length) return count;
    const today = todayCairo(now);
    const oldest = await this.prisma.shipment.findFirst({
      where,
      orderBy: { createdAt: 'asc' },
      select: { fileNo: true, createdAt: true },
    });
    const parts = await Promise.all(
      DOCUMENT_SECTIONS.map(
        async (s) =>
          [
            s,
            await this.prisma.shipment.count({
              where: {
                AND: [activeShipmentWhere(), missingDocumentsWhere(s)],
              },
            }),
          ] as const,
      ),
    );
    const age = oldest
      ? Math.max(
          0,
          Math.round(
            (today.getTime() - todayCairo(oldest.createdAt).getTime()) / DAY_MS,
          ),
        )
      : 0;
    await this.inbox.forUsers(this.prisma, scan, {
      kind: 'DOCUMENTS_MISSING',
      key: `DOCUMENTS_MISSING:${today.toISOString().slice(0, 10)}`,
      title: `${count} شحنة مستنداتها غير مكتملة`,
      body: [
        oldest ? `أقدمها ${oldest.fileNo} منذ ${age} يوم` : '',
        parts
          .filter(([, n]) => n)
          .map(([s, n]) => `${SECTION_LABELS[s]} ${n}`)
          .join(' · '),
      ]
        .filter(Boolean)
        .join(' · '),
      link: '/missing-documents',
    });
    return count;
  }

  /**
   * Each morning, to each client accountant: their clients' approved CLEARANCE and
   * TRUCKING invoices not on the tax portal yet, or refused there. Counted from the
   * day the office first sent an invoice to the real portal: the invoices before it
   * went with the old system, and the test portal's sendings are only trials. The
   * clients with no accountant go to the client accountants' role.
   */
  async einvoicePending(now = new Date()): Promise<number> {
    const first = await this.prisma.invoice.findFirst({
      where: { etaSubmittedAt: { not: null }, etaEnv: 'prod' },
      orderBy: { invoiceDate: 'asc' },
      select: { invoiceDate: true },
    });
    if (!first) return 0;
    const open = { in: ['REJECTED', 'INVALID'] as ('REJECTED' | 'INVALID')[] };
    const invoices = await this.prisma.invoice.findMany({
      where: {
        type: { in: ['CLEARANCE', 'TRUCKING'] },
        voidedAt: null,
        approvalStatus: 'APPROVED',
        invoiceDate: { gte: first.invoiceDate },
        OR: [{ etaStatus: null }, { etaStatus: open }],
      },
      select: {
        etaStatus: true,
        shipment: {
          select: {
            client: {
              select: {
                accountantEmployee: {
                  select: {
                    users: {
                      where: { deletedAt: null, isActive: true },
                      select: { id: true },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });
    if (!invoices.length) return 0;
    const role = { name: 'CLIENT_ACCOUNTANT' };
    const fallback = (
      await this.prisma.user.findMany({
        where: {
          deletedAt: null,
          isActive: true,
          OR: [{ role }, { extraRoles: { some: { role } } }],
        },
        select: { id: true },
      })
    ).map((u) => u.id);
    // per accountant: not sent, refused
    const counts = new Map<number, { todo: number; refused: number }>();
    for (const i of invoices) {
      const users =
        i.shipment.client.accountantEmployee?.users.map((u) => u.id) ?? [];
      for (const id of users.length ? users : fallback) {
        const c = counts.get(id) ?? { todo: 0, refused: 0 };
        if (i.etaStatus) c.refused++;
        else c.todo++;
        counts.set(id, c);
      }
    }
    const today = todayCairo(now).toISOString().slice(0, 10);
    for (const [userId, c] of counts)
      await this.inbox.forUsers(this.prisma, [userId], {
        kind: 'EINVOICE_PENDING',
        key: `EINVOICE_PENDING:${today}`,
        title: `${c.todo + c.refused} فاتورة بانتظار منظومة الضرائب`,
        body: [
          c.todo ? `${c.todo} لم تُرسَل` : '',
          c.refused ? `${c.refused} مرفوضة تحتاج تصحيحًا` : '',
        ]
          .filter(Boolean)
          .join(' · '),
        link: '/einvoice',
      });
    return invoices.length;
  }

  /**
   * Each morning, to whoever recorded them: their rejected operations, still waiting to be
   * corrected or cancelled (their money stays out until then).
   */
  async rejectedOpen(now = new Date()): Promise<number> {
    const rows = await this.prisma.$queryRaw<
      {
        type: string;
        id: number;
        created_by: number;
        rejection_reason: string | null;
      }[]
    >`
      SELECT "type", "id", "created_by", "rejection_reason" FROM "financial_operations_v"
       WHERE "approval_status" = 'REJECTED' ORDER BY "id"`;
    const byUser = new Map<number, typeof rows>();
    for (const r of rows) {
      const list = byUser.get(r.created_by);
      if (list) list.push(r);
      else byUser.set(r.created_by, [r]);
    }
    const day = todayCairo(now).toISOString().slice(0, 10);
    for (const [userId, mine] of byUser) {
      const shown = mine
        .slice(0, 5)
        .map(
          (r) =>
            `${APPROVABLE[r.type as ApprovableType]?.label ?? r.type} #${r.id}`,
        );
      await this.inbox.forUsers(this.prisma, [userId], {
        kind: 'REJECTED_OPEN',
        key: `REJECTED_OPEN:${day}`,
        title:
          mine.length === 1
            ? 'معاملة مرفوضة تحتاج تصحيحاً أو إلغاءً'
            : `${mine.length} معاملات مرفوضة تحتاج تصحيحاً أو إلغاءً`,
        body: `${shown.join(' · ')}${mine.length > shown.length ? ' …' : ''}`,
        link: '/approvals?status=REJECTED',
      });
    }
    return rows.length;
  }

  /**
   * Each morning, to whoever recorded them: the original receipts not received two days
   * after the operation was recorded (paid before the receipt came).
   */
  async receiptsPending(now = new Date()): Promise<number> {
    const today = todayCairo(now);
    const late = (
      await new PendingReceiptsService(this.prisma, this.audit).rows()
    ).filter(
      (r) =>
        todayCairo(r.since).getTime() <=
        today.getTime() - RECEIPT_REMIND_DAYS * DAY_MS,
    );
    const byUser = new Map<number, typeof late>();
    for (const r of late) {
      const list = byUser.get(r.recordedById);
      if (list) list.push(r);
      else byUser.set(r.recordedById, [r]);
    }
    const day = today.toISOString().slice(0, 10);
    for (const [userId, rows] of byUser) {
      const shown = rows
        .slice(0, 5)
        .map((r) => (r.receiptNo ? `${r.what} (${r.receiptNo})` : r.what));
      await this.inbox.forUsers(this.prisma, [userId], {
        kind: 'RECEIPT_PENDING',
        key: `RECEIPT_PENDING:${day}`,
        title:
          rows.length === 1
            ? 'إيصال لم يُستلم بعد'
            : `${rows.length} إيصالات لم تُستلم بعد`,
        body: `مضى يومان أو أكثر: ${shown.join(' · ')}${rows.length > shown.length ? ' …' : ''}`,
        link: '/pending?tab=receipts',
      });
    }
    return late.length;
  }

  /**
   * Transfers and cheques whose deposit is not confirmed two days after they were
   * recorded: a reminder each morning to the accounts manager and financial relations.
   */
  async awaitingDeposits(now = new Date()): Promise<number> {
    const today = todayCairo(now);
    const late = await this.prisma.collection.findMany({
      where: {
        depositStatus: 'AWAITING',
        approvalStatus: { notIn: ['REJECTED', 'CANCELLED'] },
        collectionDate: {
          lte: new Date(today.getTime() - DEPOSIT_REMIND_DAYS * DAY_MS),
        },
      },
      select: { id: true, collectionDate: true },
    });
    if (!late.length) return 0;
    const confirmers = await this.inbox.usersWith(
      this.prisma,
      'finance.collections.deposit',
    );
    const day = today.toISOString().slice(0, 10);
    for (const c of late) {
      const age = Math.round(
        (today.getTime() - c.collectionDate.getTime()) / DAY_MS,
      );
      await this.inbox.forUsers(this.prisma, confirmers, {
        ...(await depositAlert(this.prisma, c.id, age)),
        key: `DEPOSIT_AWAITING:${c.id}:${day}`,
      });
    }
    return late.length;
  }

  /**
   * Client and factory papers: 30 days, 7 days and one day before they expire, and on
   * the day. Each step once per expiry date (a renewal starts over), to the client's
   * operation team and to Nafeza, in the bell and in the group.
   */
  async documentsDue(now = new Date()): Promise<number> {
    const today = todayCairo(now);
    const docs = await this.prisma.partyDocument.findMany({
      where: {
        deletedAt: null,
        expiryDate: {
          lte: new Date(today.getTime() + 30 * DAY_MS),
          gte: today,
        },
      },
      select: {
        id: true,
        title: true,
        number: true,
        expiryDate: true,
        clientId: true,
        factoryId: true,
        type: { select: { name: true } },
        factory: { select: { name: true } },
        client: {
          select: {
            name: true,
            importOperationEmployeeId: true,
            exportOperationEmployeeId: true,
            importReviewerEmployeeId: true,
            exportReviewerEmployeeId: true,
          },
        },
      },
    });
    if (!docs.length) return 0;
    const nafeza = await this.inbox.usersWith(
      this.prisma,
      'documents.view.all',
    );
    let sent = 0;
    for (const d of docs) {
      const left = Math.round(
        (d.expiryDate.getTime() - today.getTime()) / DAY_MS,
      );
      const step = left <= 0 ? 0 : left <= 1 ? 1 : left <= 7 ? 7 : 30;
      const when =
        step === 0
          ? 'ينتهي اليوم'
          : step === 1
            ? 'ينتهي غداً'
            : `ينتهي خلال ${count(left, 'يوم', 'يومين', 'أيام', 'يومًا')}`;
      const name = d.title || d.type.name;
      const owner = d.factory
        ? `${d.factory.name} — ${d.client.name}`
        : d.client.name;
      const key = `DOC:${d.id}:${day(d.expiryDate)}:${step}`;
      const c = d.client;
      const team = await this.prisma.user.findMany({
        where: {
          deletedAt: null,
          isActive: true,
          employeeId: {
            in: [
              c.importOperationEmployeeId,
              c.exportOperationEmployeeId,
              c.importReviewerEmployeeId,
              c.exportReviewerEmployeeId,
            ].filter((x): x is number => x !== null),
          },
        },
        select: { id: true },
      });
      await this.inbox.forUsers(
        this.prisma,
        [...team.map((u) => u.id), ...nafeza],
        {
          kind: 'DOCUMENT_EXPIRY',
          key,
          title: `${name} ${when}`,
          body: `${owner} · ينتهي ${dmy(d.expiryDate)}`,
          link: `/documents?client=${d.clientId}${d.factoryId ? `&factory=${d.factoryId}` : ''}`,
        },
      );
      const text = [
        `📄 *${name} ${when}*`,
        `العميل: ${owner}`,
        ...(d.number ? [`الرقم: ${d.number}`] : []),
        `تاريخ الانتهاء: ${dmy(d.expiryDate)}`,
      ].join('\n');
      if (await this.enqueue(this.prisma, 'DOCUMENT_EXPIRY', key, text)) sent++;
    }
    return sent;
  }

  /** Day 1 of the month: last month's summary to each clearer (once per month). */
  async clearerMonthly(now = new Date()): Promise<number> {
    const today = todayCairo(now);
    if (today.getUTCDate() !== 1 || !(await this.clearerMonthlyOn())) return 0;
    const start = new Date(
      Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - 1, 1),
    );
    return this.prisma.$transaction(
      (tx) => monthlyClearerSummaries(tx, start),
      {
        timeout: 60_000,
      },
    );
  }

  async clearerMonthlyOn(): Promise<boolean> {
    const row = await this.prisma.setting.findUnique({
      where: { key: CLEARER_MONTHLY_KEY },
    });
    return row?.value !== false;
  }

  async setClearerMonthly(actor: AuthUser, on: boolean) {
    const before = await this.clearerMonthlyOn();
    await this.prisma.$transaction(async (tx) => {
      await tx.setting.upsert({
        where: { key: CLEARER_MONTHLY_KEY },
        update: { value: on },
        create: { key: CLEARER_MONTHLY_KEY, value: on },
      });
      await this.audit.log(
        {
          userId: actor.id,
          action: 'UPDATE',
          entity: 'setting',
          entityId: CLEARER_MONTHLY_KEY,
          before: { on: before },
          after: { on },
        },
        tx,
      );
    });
    return { on };
  }

  // ---- sending ----

  async group(): Promise<WhatsappGroup | null> {
    const row = await this.prisma.setting.findUnique({
      where: { key: GROUP_KEY },
    });
    return (row?.value as unknown as WhatsappGroup) ?? null;
  }

  async setGroup(actor: AuthUser, group: WhatsappGroup) {
    const before = await this.group();
    await this.prisma.$transaction(async (tx) => {
      const value = group as unknown as Prisma.InputJsonValue;
      await tx.setting.upsert({
        where: { key: GROUP_KEY },
        update: { value },
        create: { key: GROUP_KEY, value },
      });
      await this.audit.log(
        {
          userId: actor.id,
          action: 'UPDATE',
          entity: 'setting',
          entityId: GROUP_KEY,
          before,
          after: group,
        },
        tx,
      );
    });
    return group;
  }

  /** Sends the queue oldest first while the number is linked and the group is chosen. */
  async sendPending(now = new Date()): Promise<number> {
    if (this.sending || !this.whatsapp.ready) return 0;
    const group = await this.group();
    this.sending = true;
    let sent = 0;
    try {
      await this.prisma.notification.updateMany({
        where: {
          status: 'PENDING',
          createdAt: { lt: new Date(now.getTime() - STALE_MS) },
        },
        data: {
          status: 'FAILED',
          error: 'لم يُرسَل في موعده لانقطاع الاتصال بواتساب',
        },
      });
      const queue = await this.prisma.notification.findMany({
        // with no group set, the messages to one person still go
        where: {
          status: 'PENDING',
          ...(group ? {} : { toJid: { not: null } }),
        },
        orderBy: { id: 'asc' },
        take: 10,
      });
      for (const n of queue) {
        try {
          await this.whatsapp.send(n.toJid ?? group!.jid, n.text, n.mentions);
          await this.prisma.notification.update({
            where: { id: n.id },
            data: {
              status: 'SENT',
              sentAt: new Date(),
              attempts: { increment: 1 },
              error: null,
            },
          });
          sent++;
        } catch (error) {
          const attempts = n.attempts + 1;
          await this.prisma.notification.update({
            where: { id: n.id },
            data: {
              attempts,
              error: String(error).slice(0, 500),
              status: attempts >= MAX_ATTEMPTS ? 'FAILED' : 'PENDING',
            },
          });
          break; // try again on the next round
        }
        // a short gap between messages, as a person would send them
        if (process.env.NODE_ENV !== 'test') {
          await new Promise((r) => setTimeout(r, 2000));
        }
      }
    } finally {
      this.sending = false;
    }
    return sent;
  }

  /** A test message to the chosen group. */
  async test(actor: AuthUser) {
    const group = await this.group();
    if (!group) return { queued: false };
    const at = new Date().toISOString();
    await this.enqueue(
      this.prisma,
      'TEST',
      `TEST:${at}`,
      `✅ رسالة تجريبية من نظام HAMMER LINE\nأرسلها: ${actor.email}`,
    );
    void this.sendPending();
    return { queued: true };
  }

  async list(q: ListQueryDto): Promise<
    Page<
      Prisma.NotificationGetPayload<{
        include: { shipment: { select: { id: true; fileNo: true } } };
      }>
    >
  > {
    const [items, total] = await Promise.all([
      this.prisma.notification.findMany({
        orderBy: { id: 'desc' },
        include: { shipment: { select: { id: true, fileNo: true } } },
        ...pageArgs(q),
      }),
      this.prisma.notification.count(),
    ]);
    return { items, total, page: q.page, pageSize: q.pageSize };
  }

  /** Puts failed messages back in the queue. */
  async retryFailed() {
    const { count } = await this.prisma.notification.updateMany({
      where: {
        status: 'FAILED',
        createdAt: { gte: new Date(Date.now() - STALE_MS) },
      },
      data: { status: 'PENDING', attempts: 0 },
    });
    void this.sendPending();
    return { count };
  }
}
