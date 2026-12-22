import { STAGE_FLOWS, stageLabel } from '../shipments/stages';
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { NafezaList, Prisma } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../auth/auth-user';
import { PrismaService, Tx } from '../prisma/prisma.service';
import { shipmentScope } from '../shipments/access-scope';
import {
  AttachmentState,
  NafezaData,
  NafezaState,
  Stamp,
  asNafeza,
  attachmentsOf,
  daysSince,
  nafezaState,
} from './nafeza-state';

/** What the state is worked out from. */
const STATE_SELECT = {
  id: true,
  fileNo: true,
  direction: true,
  mode: true,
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
} as const;

const HOLD_INCLUDE = {
  type: { select: { id: true, name: true } },
  openedBy: {
    select: { id: true, email: true, employee: { select: { fullName: true } } },
  },
  resolvedBy: {
    select: { id: true, email: true, employee: { select: { fullName: true } } },
  },
} as const;

/**
 * The Nafeza follow-up is for sea imports, not the special-case clients' (H.E): theirs
 * have no stages, the Nafeza team records only the certificate.
 */
export const isSeaImport = (s: {
  direction: string;
  mode: string;
  client: { specialCase: boolean };
}) => s.direction === 'IMPORT' && s.mode === 'SEA' && !s.client.specialCase;

/** The selection the guard needs. */
const GUARD = {
  direction: true,
  mode: true,
  client: { select: { specialCase: true } },
} as const;

const NOT_FOLLOWED =
  'متابعة النافذة للوارد البحري فقط، ولا تشمل عملاء الحالة الخاصة';

const personName = (
  u: { email: string; employee: { fullName: string } | null } | null,
) => (u ? (u.employee?.fullName ?? u.email.split('@')[0]) : null);

/**
 * The Nafeza team's follow-up of a sea import, from its registration to its approval:
 * the attachments on the Nafeza site, the checklists, what holds it up and the daily
 * follow-up. Every change carries who made it and when; the whole team works on every
 * shipment (no one takes it).
 */
@Injectable()
export class NafezaService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  // ───────────── the lists ─────────────

  lists(list?: NafezaList) {
    return this.prisma.nafezaListItem.findMany({
      where: { list },
      orderBy: [{ list: 'asc' }, { sortOrder: 'asc' }, { id: 'asc' }],
    });
  }

  async createItem(
    actor: AuthUser,
    dto: { list: NafezaList; name: string; isDefault?: boolean },
  ) {
    const name = dto.name.trim();
    if (
      await this.prisma.nafezaListItem.findFirst({
        where: { list: dto.list, name },
      })
    )
      throw new BadRequestException('موجود في القائمة بالفعل');
    const last = await this.prisma.nafezaListItem.aggregate({
      where: { list: dto.list },
      _max: { sortOrder: true },
    });
    const item = await this.prisma.nafezaListItem.create({
      data: {
        list: dto.list,
        name,
        isDefault: dto.isDefault ?? false,
        sortOrder: (last._max.sortOrder ?? 0) + 1,
      },
    });
    await this.audit.log({
      userId: actor.id,
      action: 'CREATE',
      entity: 'nafeza_list_item',
      entityId: item.id,
      after: item,
    });
    return item;
  }

  async updateItem(
    actor: AuthUser,
    id: number,
    dto: { name?: string; isDefault?: boolean; isActive?: boolean },
  ) {
    const before = await this.prisma.nafezaListItem.findUnique({
      where: { id },
    });
    if (!before) throw new NotFoundException('غير موجود');
    const name = dto.name?.trim();
    if (name && name !== before.name) {
      const same = await this.prisma.nafezaListItem.findFirst({
        where: { list: before.list, name, id: { not: id } },
      });
      if (same) throw new BadRequestException('موجود في القائمة بالفعل');
    }
    const after = await this.prisma.nafezaListItem.update({
      where: { id },
      data: { name, isDefault: dto.isDefault, isActive: dto.isActive },
    });
    await this.audit.log({
      userId: actor.id,
      action: 'UPDATE',
      entity: 'nafeza_list_item',
      entityId: id,
      before,
      after,
    });
    return after;
  }

  /** An item never used is deleted; a used one is stopped instead. */
  async removeItem(actor: AuthUser, id: number) {
    const item = await this.prisma.nafezaListItem.findUnique({ where: { id } });
    if (!item) throw new NotFoundException('غير موجود');
    if (await this.used(item.id, item.list))
      throw new BadRequestException('مستخدم في شحنات: أوقفه بدلاً من حذفه');
    await this.prisma.nafezaListItem.delete({ where: { id } });
    await this.audit.log({
      userId: actor.id,
      action: 'DELETE',
      entity: 'nafeza_list_item',
      entityId: id,
      before: item,
    });
  }

  private async used(id: number, list: NafezaList): Promise<boolean> {
    if (list === 'CONTRACT_TERM')
      return !!(await this.prisma.shipment.findFirst({
        where: { contractTermId: id },
      }));
    if (list === 'AGREEMENT')
      return !!(await this.prisma.shipment.findFirst({
        where: { agreementId: id },
      }));
    if (list === 'HOLD_TYPE')
      return !!(await this.prisma.shipmentHold.findFirst({
        where: { typeId: id },
      }));
    const key = list === 'ATTACHMENT' ? 'attachments' : 'docs';
    const rows = await this.prisma.$queryRaw<{ n: number }[]>`
      SELECT count(*)::int AS n FROM shipments
      WHERE EXISTS (SELECT 1 FROM jsonb_array_elements(COALESCE(nafeza -> ${key}, '[]'::jsonb)) e
                    WHERE (e ->> 'itemId')::int = ${id})`;
    return rows[0].n > 0;
  }

  // ───────────── one shipment ─────────────

  /** The shipment's Nafeza tab: its state, lists, holds and follow-up. */
  async tab(actor: AuthUser, id: number) {
    const s = await this.prisma.shipment.findFirst({
      where: { AND: [{ id }, shipmentScope(actor)] },
      select: {
        ...STATE_SELECT,
        ...GUARD,
        contractTermId: true,
        contractTerm: { select: { id: true, name: true, isDefault: true } },
        declaredValue: true,
        acceptedValue: true,
        agreementApplies: true,
        agreementId: true,
        agreement: { select: { id: true, name: true } },
        originCertificate: true,
        holds: { include: HOLD_INCLUDE, orderBy: { openedAt: 'desc' } },
        followUps: {
          include: {
            createdBy: {
              select: {
                id: true,
                email: true,
                employee: { select: { fullName: true } },
              },
            },
          },
          orderBy: { createdAt: 'desc' },
          take: 100,
        },
      },
    });
    if (!s) throw new NotFoundException('الشحنة غير موجودة');
    if (!isSeaImport(s)) throw new BadRequestException(NOT_FOLLOWED);
    const data = await this.withDefaults(this.prisma, asNafeza(s.nafeza));
    const state = nafezaState({ ...s, nafeza: data });
    const items = await this.prisma.nafezaListItem.findMany({
      where: { list: { in: ['ATTACHMENT', 'CERT_DOC'] } },
      select: { id: true, name: true, list: true },
    });
    const names = new Map(items.map((i) => [i.id, i]));
    return {
      id: s.id,
      state: { ...state, days: daysSince(state.since) },
      contractTerm: s.contractTerm,
      contractTermId: s.contractTermId,
      /** FOB / EX-W: the client's freight receipt is asked for */
      freightAsked: !!s.contractTerm?.isDefault,
      declaredValue: s.declaredValue?.toFixed(2) ?? null,
      acceptedValue: s.acceptedValue?.toFixed(2) ?? null,
      agreementApplies: s.agreementApplies,
      agreementId: s.agreementId,
      agreement: s.agreement,
      originCertificate: s.originCertificate,
      attachments: (data.attachments ?? []).map((a) => ({
        ...a,
        name: names.get(a.itemId)?.name ?? '—',
      })),
      docs: (data.docs ?? []).map((d) => ({
        ...d,
        name: names.get(d.itemId)?.name ?? '—',
      })),
      manifest: data.manifest ?? null,
      freight: data.freight ?? null,
      bank: data.bank ?? null,
      updatedAt: data.updatedAt ?? null,
      updatedByName: data.updatedByName ?? null,
      holds: s.holds.map((h) => ({
        id: h.id,
        type: h.type,
        note: h.note,
        expectedOn: h.expectedOn,
        openedAt: h.openedAt,
        openedBy: personName(h.openedBy),
        resolvedAt: h.resolvedAt,
        resolvedBy: personName(h.resolvedBy),
        overdue:
          !h.resolvedAt &&
          !!h.expectedOn &&
          h.expectedOn.getTime() <
            new Date(new Date().toISOString().slice(0, 10)).getTime(),
      })),
      followUps: s.followUps.map((f) => ({
        id: f.id,
        text: f.text,
        at: f.createdAt,
        by: personName(f.createdBy),
      })),
    };
  }

  /**
   * A shipment that has never been touched shows the default attachments; its
   * «مستندات تشغيل الشهادة» start empty (each shipment picks its own).
   */
  private async withDefaults(
    db: Tx | PrismaService,
    data: NafezaData,
  ): Promise<NafezaData> {
    if (data.attachments) return { ...data, docs: data.docs ?? [] };
    const defaults = await db.nafezaListItem.findMany({
      where: { isDefault: true, isActive: true, list: 'ATTACHMENT' },
      orderBy: { sortOrder: 'asc' },
    });
    const blank = { at: '', by: 0, byName: '' };
    return {
      ...data,
      attachments: defaults.map((d) => ({
        itemId: d.id,
        state: 'MISSING' as const,
        ...blank,
      })),
      docs: data.docs ?? [],
    };
  }

  /**
   * One change to the shipment's Nafeza state, the row locked (two people ticking at once
   * both land), stamped with who did it and when, and logged.
   */
  private async change(
    actor: AuthUser,
    id: number,
    what: string,
    apply: (data: NafezaData, stamp: Stamp, tx: Tx) => Promise<void> | void,
  ) {
    await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM shipments WHERE id = ${id} FOR UPDATE`;
      const s = await tx.shipment.findFirst({
        where: { AND: [{ id }, shipmentScope(actor)] },
        select: { id: true, ...GUARD, nafeza: true },
      });
      if (!s) throw new NotFoundException('الشحنة غير موجودة');
      if (!isSeaImport(s)) throw new BadRequestException(NOT_FOLLOWED);
      const before = asNafeza(s.nafeza);
      const data = await this.withDefaults(tx, structuredClone(before));
      const stamp = await this.stamp(tx, actor);
      const wasAttachments = attachmentsOf(data);
      await apply(data, stamp, tx);
      if (attachmentsOf(data) !== wasAttachments)
        data.attachmentsSince = stamp.at;
      data.updatedAt = stamp.at;
      data.updatedBy = stamp.by;
      data.updatedByName = stamp.byName;
      await tx.shipment.update({
        where: { id },
        data: { nafeza: data as unknown as Prisma.InputJsonValue },
      });
      await this.audit.log(
        {
          userId: actor.id,
          action: 'NAFEZA',
          entity: 'shipment',
          entityId: id,
          before: { nafeza: before, what },
          after: { nafeza: data },
        },
        tx,
      );
    });
    return this.tab(actor, id);
  }

  private async stamp(db: Tx | PrismaService, actor: AuthUser): Promise<Stamp> {
    const u = await db.user.findUnique({
      where: { id: actor.id },
      select: { email: true, employee: { select: { fullName: true } } },
    });
    return {
      at: new Date().toISOString(),
      by: actor.id,
      byName: personName(u) ?? '—',
    };
  }

  private async item(db: Tx, itemId: number, lists: NafezaList[]) {
    const item = await db.nafezaListItem.findUnique({ where: { id: itemId } });
    if (!item || !lists.includes(item.list))
      throw new BadRequestException('البند غير موجود في القائمة');
    return item;
  }

  setAttachment(
    actor: AuthUser,
    id: number,
    dto: { itemId: number; state: AttachmentState; reason?: string },
  ) {
    return this.change(actor, id, 'attachment', async (data, stamp, tx) => {
      await this.item(tx, dto.itemId, ['ATTACHMENT']);
      if (dto.state === 'PROBLEM' && !dto.reason?.trim())
        throw new BadRequestException('اكتب سبب المشكلة');
      const list = data.attachments!;
      const row = {
        itemId: dto.itemId,
        state: dto.state,
        reason: dto.state === 'PROBLEM' ? dto.reason!.trim() : null,
        ...stamp,
      };
      const i = list.findIndex((a) => a.itemId === dto.itemId);
      if (i < 0) list.push(row);
      else list[i] = row;
    });
  }

  removeAttachment(actor: AuthUser, id: number, itemId: number) {
    return this.change(actor, id, 'attachment-remove', (data) => {
      data.attachments = data.attachments!.filter((a) => a.itemId !== itemId);
    });
  }

  /** «كل المرفقات سليمة»: every attachment on the list marked sound at once. */
  allAttachmentsOk(actor: AuthUser, id: number) {
    return this.change(actor, id, 'attachments-ok', (data, stamp) => {
      if (!data.attachments!.length)
        throw new BadRequestException('لا توجد مرفقات في القائمة');
      data.attachments = data.attachments!.map((a) => ({
        itemId: a.itemId,
        state: 'OK' as const,
        reason: null,
        ...stamp,
      }));
    });
  }

  /**
   * «مستندات تشغيل الشهادة»: puts a paper on the shipment (when new) and ticks or clears
   * «استُلم» / «تم الرفع»; each tick is stamped with who and when.
   */
  setDoc(
    actor: AuthUser,
    id: number,
    dto: { itemId: number; received?: boolean; uploaded?: boolean },
  ) {
    return this.change(actor, id, 'doc', async (data, stamp, tx) => {
      const list = data.docs!;
      let row = list.find((d) => d.itemId === dto.itemId);
      if (!row) {
        const item = await this.item(tx, dto.itemId, ['CERT_DOC']);
        if (!item.isActive) throw new BadRequestException('البند موقوف');
        row = { itemId: dto.itemId, received: null, uploaded: null };
        list.push(row);
      }
      if (dto.received !== undefined)
        row.received = dto.received ? (row.received ?? stamp) : null;
      if (dto.uploaded !== undefined)
        row.uploaded = dto.uploaded ? (row.uploaded ?? stamp) : null;
    });
  }

  removeDoc(actor: AuthUser, id: number, itemId: number) {
    return this.change(actor, id, 'doc-remove', (data) => {
      data.docs = data.docs!.filter((d) => d.itemId !== itemId);
    });
  }

  /** ربط المانيفست / استلام إيصال النولون: ticked (stamped) or cleared. */
  setFlag(
    actor: AuthUser,
    id: number,
    flag: 'manifest' | 'freight',
    on: boolean,
  ) {
    return this.change(actor, id, flag, (data, stamp) => {
      data[flag] = on ? stamp : null;
    });
  }

  /** ربط البنك: the bank, its reference and the day it was linked. */
  setBank(
    actor: AuthUser,
    id: number,
    dto: { on: boolean; bankName?: string; ref?: string; date?: Date },
  ) {
    return this.change(actor, id, 'bank', (data, stamp) => {
      if (!dto.on) {
        data.bank = null;
        return;
      }
      if (!dto.bankName?.trim())
        throw new BadRequestException('اكتب اسم البنك');
      data.bank = {
        ...stamp,
        bankName: dto.bankName.trim(),
        ref: dto.ref?.trim() || null,
        date: dto.date ? dto.date.toISOString().slice(0, 10) : null,
      };
    });
  }

  /** نوع التعاقد، القيم، الاتفاقية. */
  async updateFields(
    actor: AuthUser,
    id: number,
    dto: {
      contractTermId?: number | null;
      declaredValue?: number | null;
      acceptedValue?: number | null;
      agreementApplies?: boolean;
      agreementId?: number | null;
      originCertificate?: string | null;
    },
  ) {
    await this.prisma.$transaction(async (tx) => {
      const s = await tx.shipment.findFirst({
        where: { AND: [{ id }, shipmentScope(actor)] },
        include: { client: { select: { specialCase: true } } },
      });
      if (!s) throw new NotFoundException('الشحنة غير موجودة');
      if (!isSeaImport(s)) throw new BadRequestException(NOT_FOLLOWED);
      if (dto.contractTermId)
        await this.item(tx, dto.contractTermId, ['CONTRACT_TERM']);
      if (dto.agreementId) await this.item(tx, dto.agreementId, ['AGREEMENT']);
      const applies = dto.agreementApplies ?? s.agreementApplies;
      const money = (v: number | null | undefined) =>
        v === undefined
          ? undefined
          : v === null
            ? null
            : new Prisma.Decimal(v.toFixed(2));
      const after = await tx.shipment.update({
        where: { id },
        data: {
          contractTermId: dto.contractTermId,
          declaredValue: money(dto.declaredValue),
          acceptedValue: money(dto.acceptedValue),
          agreementApplies: dto.agreementApplies,
          // no agreement: none chosen
          agreementId: applies ? dto.agreementId : null,
          originCertificate: applies
            ? dto.originCertificate === undefined
              ? undefined
              : dto.originCertificate?.trim() || null
            : null,
        },
      });
      await this.touch(tx, actor, id);
      await this.audit.log(
        {
          userId: actor.id,
          action: 'UPDATE',
          entity: 'shipment',
          entityId: id,
          before: s,
          after,
        },
        tx,
      );
    });
    return this.tab(actor, id);
  }

  /** «آخر تحديث»: who touched the shipment's Nafeza work last. */
  private async touch(tx: Tx, actor: AuthUser, id: number) {
    const s = await tx.shipment.findUniqueOrThrow({
      where: { id },
      select: { nafeza: true },
    });
    const stamp = await this.stamp(tx, actor);
    await tx.shipment.update({
      where: { id },
      data: {
        nafeza: {
          ...asNafeza(s.nafeza),
          updatedAt: stamp.at,
          updatedBy: stamp.by,
          updatedByName: stamp.byName,
        } as unknown as Prisma.InputJsonValue,
      },
    });
  }

  // ───────────── holds and follow-up ─────────────

  async openHold(
    actor: AuthUser,
    id: number,
    dto: { typeId: number; note?: string; expectedOn?: Date },
  ) {
    await this.prisma.$transaction(async (tx) => {
      await this.assertShipment(tx, actor, id);
      await this.item(tx, dto.typeId, ['HOLD_TYPE']);
      const open = await tx.shipmentHold.findFirst({
        where: { shipmentId: id, typeId: dto.typeId, resolvedAt: null },
      });
      if (open)
        throw new BadRequestException('هذا العائق مفتوح بالفعل على الشحنة');
      const hold = await tx.shipmentHold.create({
        data: {
          shipmentId: id,
          typeId: dto.typeId,
          note: dto.note?.trim() || null,
          expectedOn: dto.expectedOn ?? null,
          openedById: actor.id,
        },
      });
      await this.touch(tx, actor, id);
      await this.audit.log(
        {
          userId: actor.id,
          action: 'CREATE',
          entity: 'shipment_hold',
          entityId: hold.id,
          after: hold,
        },
        tx,
      );
    });
    return this.tab(actor, id);
  }

  async resolveHold(actor: AuthUser, id: number, holdId: number) {
    await this.prisma.$transaction(async (tx) => {
      await this.assertShipment(tx, actor, id);
      const hold = await tx.shipmentHold.findFirst({
        where: { id: holdId, shipmentId: id },
      });
      if (!hold) throw new NotFoundException('العائق غير موجود');
      if (hold.resolvedAt) throw new BadRequestException('العائق محلول بالفعل');
      const after = await tx.shipmentHold.update({
        where: { id: holdId },
        data: { resolvedAt: new Date(), resolvedById: actor.id },
      });
      await this.touch(tx, actor, id);
      await this.audit.log(
        {
          userId: actor.id,
          action: 'UPDATE',
          entity: 'shipment_hold',
          entityId: holdId,
          before: hold,
          after,
        },
        tx,
      );
    });
    return this.tab(actor, id);
  }

  async addFollowUp(actor: AuthUser, id: number, text: string) {
    await this.prisma.$transaction(async (tx) => {
      await this.assertShipment(tx, actor, id);
      const row = await tx.shipmentFollowUp.create({
        data: { shipmentId: id, text: text.trim(), createdById: actor.id },
      });
      await this.touch(tx, actor, id);
      await this.audit.log(
        {
          userId: actor.id,
          action: 'CREATE',
          entity: 'shipment_follow_up',
          entityId: row.id,
          after: row,
        },
        tx,
      );
    });
    return this.tab(actor, id);
  }

  private async assertShipment(tx: Tx, actor: AuthUser, id: number) {
    const s = await tx.shipment.findFirst({
      where: { AND: [{ id }, shipmentScope(actor)] },
      select: GUARD,
    });
    if (!s) throw new NotFoundException('الشحنة غير موجودة');
    if (!isSeaImport(s)) throw new BadRequestException(NOT_FOLLOWED);
  }

  // ───────────── the board ─────────────

  /**
   * «متابعة النافذة»: every sea import the team still works on (and those approved in
   * the last 30 days), with its state, open holds and what is missing. Filtered here,
   * many values per filter; the page and the reports show the same rows.
   */
  async board(actor: AuthUser, q: BoardQuery) {
    const since = new Date(Date.now() - 30 * 86_400_000);
    const rows = await this.prisma.shipment.findMany({
      where: {
        AND: [
          shipmentScope(actor),
          // the special-case clients' (H.E) shipments are not followed here
          { direction: 'IMPORT', mode: 'SEA', client: { specialCase: false } },
          {
            OR: [
              {
                approvalDate: null,
                currentStage: {
                  notIn: [
                    'APPROVED',
                    'DUTIES_PAID',
                    'RELEASE_DELIVERED',
                    'CLEARED',
                  ],
                },
              },
              { approvalDate: { gte: since } },
            ],
          },
          q.from || q.to
            ? {
                createdAt: {
                  gte: q.from,
                  lte: q.to ? new Date(q.to.getTime() + 86_399_999) : undefined,
                },
              }
            : {},
        ],
      },
      select: {
        ...STATE_SELECT,
        clientId: true,
        factoryId: true,
        dischargePortId: true,
        storageYardId: true,
        contractTermId: true,
        agreementId: true,
        commodity: true,
        packagesCount: true,
        foreignPartyName: true,
        hblNumber: true,
        mblNumber: true,
        client: { select: { id: true, name: true } },
        factory: { select: { id: true, name: true } },
        dischargePort: { select: { id: true, name: true } },
        storageYard: { select: { id: true, name: true } },
        contractTerm: { select: { id: true, name: true, isDefault: true } },
        agreement: { select: { id: true, name: true } },
        holds: {
          where: { resolvedAt: null },
          include: { type: { select: { id: true, name: true } } },
        },
      },
      orderBy: { id: 'desc' },
    });
    const items = new Map(
      (
        await this.prisma.nafezaListItem.findMany({
          select: { id: true, name: true },
        })
      ).map((i) => [i.id, i.name]),
    );
    const today = new Date(new Date().toISOString().slice(0, 10)).getTime();
    const all = await Promise.all(
      rows.map(async (s) => {
        const data = await this.withDefaults(this.prisma, asNafeza(s.nafeza));
        const state: NafezaState = nafezaState({ ...s, nafeza: data });
        const missing = [
          ...(data.attachments ?? [])
            .filter((a) => a.state !== 'OK')
            .map((a) => ({
              key: `A${a.itemId}`,
              name: items.get(a.itemId) ?? '—',
              problem: a.state === 'PROBLEM',
            })),
          ...(data.docs ?? [])
            .filter((d) => !d.uploaded)
            .map((d) => ({
              key: `D${d.itemId}`,
              name: items.get(d.itemId) ?? '—',
              problem: false,
            })),
          ...(s.contractTerm?.isDefault && !data.freight
            ? [{ key: 'FREIGHT', name: 'إيصال النولون', problem: false }]
            : []),
          ...(!data.manifest
            ? [{ key: 'MANIFEST', name: 'ربط المانيفست', problem: false }]
            : []),
          ...(!data.bank
            ? [{ key: 'BANK', name: 'ربط البنك', problem: false }]
            : []),
        ];
        const holds = s.holds.map((h) => ({
          id: h.id,
          typeId: h.typeId,
          name: h.type.name,
          note: h.note,
          days: daysSince(h.openedAt),
          overdue: !!h.expectedOn && h.expectedOn.getTime() < today,
        }));
        const days = daysSince(state.since);
        return {
          id: s.id,
          fileNo: s.fileNo,
          client: s.client,
          factory: s.factory,
          port: s.dischargePort,
          yard: s.storageYard,
          contractTerm: s.contractTerm
            ? { id: s.contractTerm.id, name: s.contractTerm.name }
            : null,
          agreement: s.agreement,
          referenceNumber: s.referenceNumber,
          certificateNo: s.certificateNo,
          // for sorting the board: the certificate's day (46) and the stage in its flow
          certificateDate: s.certificateDate,
          stage: stageLabel('IMPORT_SEA', s.currentStage),
          stageIndex: STAGE_FLOWS.IMPORT_SEA.findIndex(
            (x) => x.stage === s.currentStage,
          ),
          bl: s.hblNumber ?? s.mblNumber,
          supplier: s.foreignPartyName,
          commodity: s.commodity,
          packagesCount: s.packagesCount,
          createdAt: s.createdAt,
          status: state.status,
          label: state.label,
          step: state.step,
          problem: state.problem,
          days,
          holds,
          missing,
          updatedAt: data.updatedAt ?? null,
          updatedBy: data.updatedBy ?? null,
          updatedByName: data.updatedByName ?? null,
          late:
            holds.some((h) => h.overdue) ||
            (state.status !== 'APPROVED' && days > LATE_DAYS),
          // the filters' keys
          _f: {
            client: s.clientId,
            factory: s.factoryId,
            port: s.dischargePortId,
            yard: s.storageYardId,
            term: s.contractTermId,
            agreement: s.agreementId,
          },
        };
      }),
    );
    const has = (
      list: (number | string)[] | undefined,
      v: number | string | null,
    ) => !list?.length || (v !== null && list.includes(v));
    const search = q.search?.trim().toLowerCase();
    const filtered = all.filter(
      (r) =>
        has(q.status, r.status) &&
        has(q.client, r._f.client) &&
        has(q.factory, r._f.factory) &&
        has(q.port, r._f.port) &&
        has(q.yard, r._f.yard) &&
        has(q.term, r._f.term) &&
        has(q.agreement, r._f.agreement) &&
        has(q.updatedBy, r.updatedBy) &&
        (!q.hold?.length ||
          q.hold.some((h) =>
            h === 0
              ? r.holds.length === 0
              : r.holds.some((x) => x.typeId === h),
          )) &&
        (!q.missing?.length ||
          q.missing.some((m) => r.missing.some((x) => x.key === m))) &&
        (!q.late || r.late) &&
        (!search ||
          [
            r.fileNo,
            r.referenceNumber,
            r.certificateNo,
            r.bl,
            r.supplier,
            r.client.name,
            r.factory.name,
          ]
            .filter(Boolean)
            .some((v) => String(v).toLowerCase().includes(search))),
    );
    const step = (k: string) => filtered.filter((r) => r.step === k).length;
    return {
      rows: filtered
        .filter(
          (r) =>
            !q.step ||
            r.step === q.step ||
            (q.step === 'ATTACHMENTS' && r.step === 'ACID'),
        )
        .map((r) => ({ ...r, _f: undefined })),
      counts: {
        all: filtered.length,
        ATTACHMENTS: step('ATTACHMENTS') + step('ACID'),
        DO: step('DO'),
        WORKING: step('WORKING'),
        APPROVED: step('APPROVED'),
        late: filtered.filter((r) => r.late).length,
      },
    };
  }
}

/** A shipment still in one state this many days is late (and so is an overdue hold). */
export const LATE_DAYS = 3;

export interface BoardQuery {
  step?: string;
  status?: string[];
  hold?: number[];
  client?: number[];
  factory?: number[];
  port?: number[];
  yard?: number[];
  term?: number[];
  agreement?: number[];
  missing?: string[];
  updatedBy?: number[];
  from?: Date;
  to?: Date;
  late?: boolean;
  search?: string;
}
