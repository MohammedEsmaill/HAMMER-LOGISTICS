import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Currency, MoneyDirection, Prisma } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../auth/auth-user';
import { PrismaService, Tx } from '../prisma/prisma.service';
import { APPROVAL_RESET, assertCanEdit } from './approvals/approval.service';
import { assertDayEditable, openDate } from './days';
import { claimDocument } from './document-version';
import {
  CreatePartyBoxDto,
  CreatePartyBoxEntryDto,
  PartyBoxLinesQueryDto,
  UpdatePartyBoxDto,
  UpdatePartyBoxEntryDto,
} from './dto/party-box.dto';
import { decimal } from './money';
import { DOCUMENT_INCLUDE } from './transfers.service';

const ZERO = new Prisma.Decimal(0);
const CURRENCY_LABEL: Record<Currency, string> = {
  EGP: 'الجنيه',
  USD: 'الدولار',
};
const boxName = (b: { currency: Currency; party: { name: string } }) =>
  `خزنة ${CURRENCY_LABEL[b.currency]} · ${b.party.name}`;

/** Where a box line comes from: an entry on the box alone, or money moved with us. */
type LineSource = { entryId: number } | { partyMovementId: number };

/**
 * A sister company's own cash boxes, one per currency: its money, kept apart from the
 * company's accounts and books. Money in or out of a box alone is an entry (approved
 * like ours); money between us and the company is a party movement with its box on the
 * other side (see PartiesService), so both sides and its balance with us stay matched.
 * Like ours, a box moves when the document is saved; an edit reverses and posts again.
 */
@Injectable()
export class PartyBoxesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  /** A sister company's boxes with their balances. */
  boxes(partyId: number) {
    return this.prisma.partyBox.findMany({
      where: { partyId },
      orderBy: { currency: 'asc' },
      include: { _count: { select: { lines: true } } },
    });
  }

  /** Opens a sister company's box in a currency, with its opening balance. */
  async create(actor: AuthUser, partyId: number, dto: CreatePartyBoxDto) {
    return this.prisma.$transaction(async (tx) => {
      const party = await tx.internalParty.findUnique({
        where: { id: partyId },
      });
      if (!party) throw new NotFoundException('الجهة غير موجودة');
      if (party.kind !== 'SISTER_COMPANY')
        throw new BadRequestException('الخزن للشركات الشقيقة فقط');
      const exists = await tx.partyBox.count({
        where: { partyId, currency: dto.currency },
      });
      if (exists)
        throw new ConflictException(
          `لـ ${party.name} خزنة ${CURRENCY_LABEL[dto.currency]} بالفعل`,
        );
      const opening = decimal(dto.openingBalance ?? 0);
      const box = await tx.partyBox.create({
        data: {
          partyId,
          currency: dto.currency,
          openingBalance: opening,
          balance: opening,
        },
      });
      await this.audit.log(
        {
          userId: actor.id,
          action: 'CREATE',
          entity: 'party_box',
          entityId: box.id,
          after: box,
        },
        tx,
      );
      return box;
    });
  }

  /** The opening balance may change only while nothing has moved through the box. */
  async update(actor: AuthUser, id: number, dto: UpdatePartyBoxDto) {
    return this.prisma.$transaction(async (tx) => {
      const before = await this.lock(tx, id);
      const moved = await tx.partyBoxLine.count({ where: { boxId: id } });
      if (moved)
        throw new BadRequestException(
          'لا يُعدَّل الرصيد الافتتاحي بعد أول حركة على الخزنة',
        );
      const opening = decimal(dto.openingBalance);
      const after = await tx.partyBox.update({
        where: { id },
        data: { openingBalance: opening, balance: opening },
      });
      await this.audit.log(
        {
          userId: actor.id,
          action: 'UPDATE',
          entity: 'party_box',
          entityId: id,
          before,
          after,
        },
        tx,
      );
      return after;
    });
  }

  /** A box's statement: the balance before the period, then each line with the running balance. */
  async lines(id: number, q: PartyBoxLinesQueryDto) {
    const box = await this.prisma.partyBox.findUnique({
      where: { id },
      include: { party: { select: { id: true, name: true, kind: true } } },
    });
    if (!box) throw new NotFoundException('الخزنة غير موجودة');
    const [before, rows] = await Promise.all([
      q.from
        ? this.prisma.partyBoxLine.groupBy({
            by: ['direction'],
            where: { boxId: id, lineDate: { lt: q.from } },
            orderBy: { direction: 'asc' },
            _sum: { amount: true },
          })
        : Promise.resolve([]),
      this.prisma.partyBoxLine.findMany({
        where: { boxId: id, lineDate: { gte: q.from, lte: q.to } },
        orderBy: [{ lineDate: 'asc' }, { id: 'asc' }],
        include: {
          entry: {
            select: {
              id: true,
              description: true,
              notes: true,
              approvalStatus: true,
            },
          },
          partyMovement: {
            select: {
              id: true,
              kind: true,
              reference: true,
              notes: true,
              approvalStatus: true,
              account: { select: { id: true, name: true } },
            },
          },
          createdBy: DOCUMENT_INCLUDE.createdBy,
        },
      }),
    ]);
    const net = (
      sums: {
        direction: MoneyDirection;
        _sum: { amount: Prisma.Decimal | null };
      }[],
    ) =>
      sums.reduce(
        (t, s) =>
          s.direction === 'IN'
            ? t.plus(s._sum.amount ?? ZERO)
            : t.minus(s._sum.amount ?? ZERO),
        ZERO,
      );
    const opening = box.openingBalance.plus(net(before));
    let running = opening;
    let inTotal = ZERO;
    let outTotal = ZERO;
    const lines = rows.map((l) => {
      running =
        l.direction === 'IN' ? running.plus(l.amount) : running.minus(l.amount);
      if (l.direction === 'IN') inTotal = inTotal.plus(l.amount);
      else outTotal = outTotal.plus(l.amount);
      return {
        id: l.id.toString(),
        date: l.lineDate,
        direction: l.direction,
        amount: l.amount.toFixed(2),
        balance: running.toFixed(2),
        reversal: l.reversalOfId !== null,
        entry: l.entry,
        partyMovement: l.partyMovement,
        createdBy: l.createdBy,
      };
    });
    return {
      box: {
        id: box.id,
        currency: box.currency,
        balance: box.balance.toFixed(2),
        openingBalance: box.openingBalance.toFixed(2),
        party: box.party,
        name: boxName(box),
      },
      opening: opening.toFixed(2),
      in: inTotal.toFixed(2),
      out: outTotal.toFixed(2),
      closing: running.toFixed(2),
      lines,
    };
  }

  async getEntry(id: number) {
    const entry = await this.prisma.partyBoxEntry.findUnique({
      where: { id },
      include: {
        box: {
          include: { party: { select: { id: true, name: true, kind: true } } },
        },
        ...DOCUMENT_INCLUDE,
      },
    });
    if (!entry) throw new NotFoundException('الحركة غير موجودة');
    return entry;
  }

  /** Money in or out of the box alone: it moves now, and goes for approval. */
  async createEntry(actor: AuthUser, dto: CreatePartyBoxEntryDto) {
    const id = await this.prisma.$transaction(async (tx) => {
      const box = await this.lock(tx, dto.boxId);
      const entry = await tx.partyBoxEntry.create({
        data: {
          boxId: box.id,
          direction: dto.direction,
          amount: decimal(dto.amount),
          entryDate: await openDate(tx, dto.entryDate, 'تاريخ الحركة'),
          description: dto.description,
          notes: dto.notes,
          createdById: actor.id,
        },
      });
      await this.post(tx, {
        boxId: box.id,
        direction: entry.direction,
        amount: entry.amount,
        date: entry.entryDate,
        source: { entryId: entry.id },
        actorId: actor.id,
      });
      await this.audit.log(
        {
          userId: actor.id,
          action: 'CREATE',
          entity: 'party_box_entry',
          entityId: entry.id,
          after: entry,
        },
        tx,
      );
      return entry.id;
    });
    return this.getEntry(id);
  }

  async updateEntry(actor: AuthUser, id: number, dto: UpdatePartyBoxEntryDto) {
    await this.prisma.$transaction(async (tx) => {
      await claimDocument(tx, 'PARTY_BOX', id, dto.version);
      const before = await tx.partyBoxEntry.findUniqueOrThrow({
        where: { id },
      });
      const { resetApproval } = assertCanEdit(actor, before);
      await assertDayEditable(tx, actor, before.entryDate);
      const amount =
        dto.amount !== undefined ? decimal(dto.amount) : before.amount;
      const entryDate =
        dto.entryDate !== undefined
          ? await openDate(tx, dto.entryDate, 'تاريخ الحركة', actor)
          : before.entryDate;
      // a correction of the box it moved, or of its direction
      const boxId = dto.boxId ?? before.boxId;
      const direction = dto.direction ?? before.direction;
      const boxMoves = boxId !== before.boxId;
      if (boxMoves) {
        const [from, to] = await Promise.all([
          tx.partyBox.findUniqueOrThrow({ where: { id: before.boxId } }),
          this.lock(tx, boxId),
        ]);
        if (to.currency !== from.currency)
          throw new BadRequestException('اختر خزنة بعملة الحركة نفسها');
      }
      const moneyChanged =
        boxMoves ||
        direction !== before.direction ||
        !amount.equals(before.amount) ||
        entryDate.getTime() !== before.entryDate.getTime();
      if (moneyChanged) await this.reverse(tx, { entryId: id }, actor.id);
      const after = await tx.partyBoxEntry.update({
        where: { id },
        data: {
          boxId,
          direction,
          amount,
          entryDate,
          description: dto.description,
          notes: dto.notes === undefined ? undefined : dto.notes,
          ...(resetApproval ? APPROVAL_RESET : {}),
        },
      });
      if (moneyChanged)
        await this.post(tx, {
          boxId: after.boxId,
          direction: after.direction,
          amount: after.amount,
          date: after.entryDate,
          source: { entryId: id },
          actorId: actor.id,
        });
      await this.audit.log(
        {
          userId: actor.id,
          action: 'UPDATE',
          entity: 'party_box_entry',
          entityId: id,
          before,
          after,
        },
        tx,
      );
    });
    return this.getEntry(id);
  }

  /**
   * The box on the other side of money between us and a sister company: its own box in
   * the movement's currency. Checked when a party movement names it.
   */
  async boxFor(
    tx: Tx,
    boxId: number,
    partyId: number,
    currency: Currency,
    kind: string,
  ) {
    if (kind !== 'FUNDING' && kind !== 'PAYMENT')
      throw new BadRequestException('خزنة الشركة للتغذية والصرف فقط');
    const box = await tx.partyBox.findUnique({ where: { id: boxId } });
    if (!box || box.partyId !== partyId)
      throw new BadRequestException('هذه الخزنة ليست من خزن الجهة');
    if (box.currency !== currency)
      throw new BadRequestException(
        `خزنة ${CURRENCY_LABEL[box.currency]} بعملة مختلفة عن حسابنا`,
      );
    return box.id;
  }

  /**
   * One line on a box, with the balance after it. A sister company's box never goes
   * below zero: it holds cash.
   */
  async post(
    tx: Tx,
    line: {
      boxId: number;
      direction: MoneyDirection;
      amount: Prisma.Decimal;
      date: Date;
      source: LineSource;
      actorId: number;
      reversalOfId?: bigint;
    },
  ) {
    const box = await this.lock(tx, line.boxId);
    const balance =
      line.direction === 'IN'
        ? box.balance.plus(line.amount)
        : box.balance.minus(line.amount);
    if (balance.isNegative())
      throw new BadRequestException(
        `رصيد ${boxName(box)} غير كافٍ: المتاح ${box.balance.toFixed(2)} والمطلوب ${line.amount.toFixed(2)}`,
      );
    await tx.partyBox.update({ where: { id: box.id }, data: { balance } });
    return tx.partyBoxLine.create({
      data: {
        boxId: box.id,
        direction: line.direction,
        amount: line.amount,
        balanceAfter: balance,
        lineDate: line.date,
        ...line.source,
        reversalOfId: line.reversalOfId,
        createdById: line.actorId,
      },
    });
  }

  /** Reverses a document's live lines on its box (before posting its corrected ones). */
  async reverse(tx: Tx, source: LineSource, actorId: number, on?: Date) {
    const lines = await tx.partyBoxLine.findMany({
      where: { ...source, reversalOfId: null, reversedBy: null },
      orderBy: { id: 'asc' },
    });
    // what went out comes back first, so a reversal never borrows from itself
    const ordered = [...lines].sort((a, b) =>
      a.direction === b.direction ? 0 : a.direction === 'OUT' ? -1 : 1,
    );
    for (const l of ordered)
      await this.post(tx, {
        boxId: l.boxId,
        direction: l.direction === 'IN' ? 'OUT' : 'IN',
        amount: l.amount,
        date: on ?? l.lineDate,
        source,
        actorId,
        reversalOfId: l.id,
      });
  }

  private async lock(tx: Tx, id: number) {
    await tx.$queryRaw`SELECT "id" FROM "party_boxes" WHERE "id" = ${id} FOR UPDATE`;
    const box = await tx.partyBox.findUnique({
      where: { id },
      include: { party: { select: { name: true, isActive: true } } },
    });
    if (!box) throw new BadRequestException('الخزنة غير موجودة');
    return box;
  }
}
