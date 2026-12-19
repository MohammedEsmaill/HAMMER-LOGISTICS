import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  Currency,
  MoneyAccountType,
  MoneyDirection,
  PartyMovementKind,
  Prisma,
} from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { AuthUser, can } from '../auth/auth-user';
import { Permission } from '../auth/permissions';
import { PrismaService, Tx } from '../prisma/prisma.service';
import { APPROVAL_RESET, assertCanEdit } from './approvals/approval.service';
import {
  assertMayRecordOn,
  bankPayment,
  BankPayment,
  postBankCharges,
} from './bank-payment';
import { claimDocument } from './document-version';
import { assertDayEditable, openDate } from './days';
import {
  CreatePartyDto,
  CreatePartyMovementDto,
  PartyStatementQueryDto,
  UpdatePartyDto,
  UpdatePartyMovementDto,
} from './dto/party.dto';
import { LedgerService } from './ledger.service';
import { decimal } from './money';
import { DOCUMENT_INCLUDE } from './transfers.service';
import { PartyBoxesService } from './party-boxes.service';

const ZERO = new Prisma.Decimal(0);

/** Funding brings money in; a payment or a shared debt takes it out. */
const DIRECTION: Record<PartyMovementKind, MoneyDirection> = {
  FUNDING: 'IN',
  PAYMENT: 'OUT',
  SHARED_DEBT: 'OUT',
};

const ACCOUNT = {
  select: {
    id: true,
    name: true,
    type: true,
    currency: true,
    ownership: true,
  },
} as const;

/** What a party owes per currency: money out to them minus money in from them. */
export interface PartyBalance {
  currency: Currency;
  /** Positive: they owe us (مدين). Negative: we owe them (دائن). */
  balance: string;
  in: string;
  out: string;
}

/**
 * The internal accounts: sister companies and owners. Each movement posts one ledger
 * line on a cash box or a bank account at once, and goes through the approval cycle.
 * A party's balance counts every movement, since the money already moved.
 */
@Injectable()
export class PartiesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: LedgerService,
    private readonly audit: AuditService,
    private readonly boxes: PartyBoxesService,
  ) {}

  /**
   * Every party with its balance per currency, and the owners' personal accounts.
   * Balances only reach who works with the money (not who just sets parties up).
   */
  async list(actor: AuthUser) {
    const money = [
      'finance.parties.view',
      'finance.parties.record',
      'finance.review',
      'finance.approve',
    ].some((p) => can(actor, p as Permission));
    const [parties, sums] = await Promise.all([
      this.prisma.internalParty.findMany({
        orderBy: [{ isActive: 'desc' }, { kind: 'asc' }, { name: 'asc' }],
        include: {
          personalAccounts: {
            select: { id: true, name: true, bankName: true, currency: true },
          },
          // a sister company's own boxes
          boxes: {
            select: { id: true, currency: true, balance: true },
            orderBy: { currency: 'asc' },
          },
          _count: { select: { movements: true } },
        },
      }),
      // a cancelled movement owes nothing
      this.prisma.partyMovement.groupBy({
        by: ['partyId', 'currency', 'direction'],
        where: { approvalStatus: { not: 'CANCELLED' } },
        orderBy: [{ partyId: 'asc' }],
        _sum: { amount: true },
      }),
    ]);
    return parties.map((p) => ({
      ...p,
      balances: money
        ? this.balances(sums.filter((s) => s.partyId === p.id))
        : [],
      ...(money ? {} : { _count: { movements: 0 }, boxes: [] }),
    }));
  }

  /** Active parties only, for the movement form. */
  options() {
    return this.prisma.internalParty.findMany({
      where: { isActive: true },
      select: { id: true, name: true, kind: true },
      orderBy: { name: 'asc' },
    });
  }

  async createParty(actor: AuthUser, dto: CreatePartyDto) {
    return this.prisma.$transaction(async (tx) => {
      await this.assertNameFree(tx, dto.name);
      const party = await tx.internalParty.create({ data: dto });
      await this.audit.log(
        {
          userId: actor.id,
          action: 'CREATE',
          entity: 'internal_party',
          entityId: party.id,
          after: party,
        },
        tx,
      );
      return party;
    });
  }

  async updateParty(actor: AuthUser, id: number, dto: UpdatePartyDto) {
    return this.prisma.$transaction(async (tx) => {
      const before = await tx.internalParty.findUnique({ where: { id } });
      if (!before) throw new NotFoundException('الجهة غير موجودة');
      if (dto.name !== undefined && dto.name !== before.name)
        await this.assertNameFree(tx, dto.name);
      const after = await tx.internalParty.update({
        where: { id },
        data: { name: dto.name, notes: dto.notes, isActive: dto.isActive },
      });
      await this.audit.log(
        {
          userId: actor.id,
          action: 'UPDATE',
          entity: 'internal_party',
          entityId: id,
          before,
          after,
        },
        tx,
      );
      return after;
    });
  }

  /**
   * A party's statement: the balance per currency before the period, then each
   * movement with the running balance of its currency.
   */
  async statement(id: number, q: PartyStatementQueryDto) {
    const party = await this.prisma.internalParty.findUnique({
      where: { id },
    });
    if (!party) throw new NotFoundException('الجهة غير موجودة');
    const [before, rows] = await Promise.all([
      q.from
        ? this.prisma.partyMovement.groupBy({
            by: ['partyId', 'currency', 'direction'],
            where: { partyId: id, movementDate: { lt: q.from }, approvalStatus: { not: 'CANCELLED' } },
            orderBy: [{ partyId: 'asc' }],
            _sum: { amount: true },
          })
        : Promise.resolve([]),
      this.prisma.partyMovement.findMany({
        where: { partyId: id, movementDate: { gte: q.from, lte: q.to }, approvalStatus: { not: 'CANCELLED' } },
        include: {
          account: ACCOUNT,
          box: { select: { id: true, currency: true } },
          createdBy: DOCUMENT_INCLUDE.createdBy,
        },
        orderBy: [{ movementDate: 'asc' }, { id: 'asc' }],
      }),
    ]);
    const opening = this.balances(before);
    const running = new Map<Currency, Prisma.Decimal>(
      opening.map((b) => [b.currency, new Prisma.Decimal(b.balance)]),
    );
    // an owner's: the bank interest sent to him, shown only (it is not on his balance)
    const interest =
      party.kind === 'OWNER'
        ? await this.prisma.otherMovement.findMany({
            where: {
              kind: 'INTEREST',
              direction: 'OUT',
              beneficiary: { partyId: id },
              approvalStatus: { notIn: ['REJECTED', 'CANCELLED'] },
              movementDate: { gte: q.from, lte: q.to },
            },
            include: { account: ACCOUNT, createdBy: DOCUMENT_INCLUDE.createdBy },
          })
        : [];
    const merged = [
      ...rows.map((m) => ({ ...m, source: 'PARTY' as const })),
      ...interest.map((o) => ({
        ...o,
        source: 'OTHER' as const,
        partyId: id,
        currency: o.account.currency,
        kind: 'INTEREST' as const,
        payee: null,
        reference: null,
        notes: null,
      })),
    ].sort((a, b) => a.movementDate.getTime() - b.movementDate.getTime() || a.createdAt.getTime() - b.createdAt.getTime());
    const lines = merged.map((m) => {
      const delta = m.source === 'OTHER' ? ZERO : m.direction === 'OUT' ? m.amount : m.amount.negated();
      const balance = (running.get(m.currency) ?? ZERO).plus(delta);
      running.set(m.currency, balance);
      return { ...m, balance: balance.toFixed(2) };
    });
    const sums = await this.prisma.partyMovement.groupBy({
      by: ['partyId', 'currency', 'direction'],
      where: { partyId: id, movementDate: { lte: q.to }, approvalStatus: { not: 'CANCELLED' } },
      orderBy: [{ partyId: 'asc' }],
      _sum: { amount: true },
    });
    return { party, opening, lines, closing: this.balances(sums) };
  }

  /** A payment into the party's own bank account: one of its accounts, still active. */
  private async partyAccount(tx: Tx, partyId: number, kind: string, currency: string, beneficiaryId?: number) {
    if (!beneficiaryId) return null;
    if (kind !== 'PAYMENT') throw new BadRequestException('حساب الجهة للصرف فقط');
    const b = await tx.beneficiary.findUnique({ where: { id: beneficiaryId } });
    if (!b || b.kind !== 'PARTY' || b.partyId !== partyId) throw new BadRequestException('هذا الحساب ليس من حسابات الجهة');
    if (!b.isActive) throw new BadRequestException(`حساب ${b.bankName} موقوف`);
    if (b.currency !== currency) throw new BadRequestException(`حساب ${b.bankName} بعملة مختلفة عن الحساب الذي يدفع`);
    return b.id;
  }

  /** A payment to an owner into one of his personal accounts: a channel, recorded for reference. */
  private async personalAccount(tx: Tx, partyId: number, kind: string, currency: string, id?: number, beneficiaryId?: number | null) {
    if (!id) return null;
    if (kind !== 'PAYMENT') throw new BadRequestException('الحساب الشخصي للصرف فقط');
    if (beneficiaryId) throw new BadRequestException('اختر حساباً واحداً فقط');
    const m = await tx.moneyAccount.findUnique({ where: { id } });
    if (!m || m.ownership !== 'PERSONAL' || m.ownerPartyId !== partyId) throw new BadRequestException('هذا الحساب ليس من حسابات المالك الشخصية');
    if (!m.isActive) throw new BadRequestException(`حساب ${m.name} موقوف`);
    if (m.currency !== currency) throw new BadRequestException(`حساب ${m.name} بعملة مختلفة عن الحساب الذي يدفع`);
    return m.id;
  }

  async get(id: number) {
    const movement = await this.prisma.partyMovement.findUnique({
      where: { id },
      include: {
        party: { select: { id: true, name: true, kind: true } },
        account: ACCOUNT,
        beneficiary: { select: { id: true, name: true, bankName: true, accountNumber: true } },
        personalAccount: { select: { id: true, name: true, bankName: true, accountNumber: true } },
        box: { select: { id: true, currency: true } },
        ...DOCUMENT_INCLUDE,
      },
    });
    if (!movement) throw new NotFoundException('الحركة غير موجودة');
    return movement;
  }

  async create(actor: AuthUser, dto: CreatePartyMovementDto) {
    const id = await this.prisma.$transaction(async (tx) => {
      const party = await tx.internalParty.findUnique({
        where: { id: dto.partyId },
      });
      if (!party || !party.isActive) {
        throw new BadRequestException('الجهة غير موجودة أو موقوفة');
      }
      const payee = this.payeeFor(dto.kind, dto.payee);
      const account = await this.account(tx, dto.accountId);
      assertMayRecordOn(actor, account, 'finance.movements.create');
      const direction = DIRECTION[dto.kind];
      const bank = this.payment(direction, account, dto);
      const beneficiaryId = await this.partyAccount(tx, party.id, dto.kind, account.currency, dto.beneficiaryId);
      const personalAccountId = await this.personalAccount(tx, party.id, dto.kind, account.currency, dto.personalAccountId, beneficiaryId);
      const boxId = dto.boxId
        ? await this.boxes.boxFor(tx, dto.boxId, party.id, account.currency, dto.kind)
        : null;
      const movement = await tx.partyMovement.create({
        data: {
          partyId: party.id,
          accountId: account.id,
          currency: account.currency,
          kind: dto.kind,
          direction,
          amount: decimal(dto.amount),
          movementDate: await openDate(tx, dto.movementDate, 'تاريخ الحركة'),
          payee,
          beneficiaryId,
          personalAccountId,
          boxId,
          ...bank,
          notes: dto.notes,
          createdById: actor.id,
        },
      });
      await this.post(tx, movement, actor.id);
      await this.postBox(tx, movement, actor.id);
      await this.audit.log(
        {
          userId: actor.id,
          action: 'CREATE',
          entity: 'party_movement',
          entityId: movement.id,
          after: movement,
        },
        tx,
      );
      return movement.id;
    });
    return this.get(id);
  }

  async update(actor: AuthUser, id: number, dto: UpdatePartyMovementDto) {
    await this.prisma.$transaction(async (tx) => {
      // the version claim locks the row first, so what is read below cannot change under us
      await claimDocument(tx, 'PARTY', id, dto.version);
      const before = await tx.partyMovement.findUniqueOrThrow({
        where: { id },
      });
      const { resetApproval } = assertCanEdit(actor, before);
      await assertDayEditable(tx, actor, before.movementDate);

      const account =
        dto.accountId !== undefined && dto.accountId !== before.accountId
          ? await this.account(tx, dto.accountId)
          : null;
      if (account && account.currency !== before.currency) {
        throw new BadRequestException(
          'يجب أن يكون الحساب الجديد بنفس عملة الحركة',
        );
      }
      const accountId = account?.id ?? before.accountId;
      const bank = this.payment(
        before.direction,
        account ??
          (await tx.moneyAccount.findUniqueOrThrow({
            where: { id: before.accountId },
          })),
        {
          paymentMethod:
            dto.paymentMethod !== undefined
              ? dto.paymentMethod
              : before.paymentMethod,
          bankCharges:
            dto.bankCharges !== undefined
              ? dto.bankCharges
              : before.bankCharges.toNumber(),
          reference:
            dto.reference !== undefined ? dto.reference : before.reference,
        },
      );
      const amount =
        dto.amount !== undefined ? decimal(dto.amount) : before.amount;
      const movementDate =
        dto.movementDate !== undefined
          ? await openDate(tx, dto.movementDate, 'تاريخ الحركة', actor)
          : before.movementDate;
      const payee =
        dto.payee !== undefined
          ? this.payeeFor(before.kind, dto.payee)
          : before.payee;
      // a correction of the party: its own accounts and box, chosen again
      const partyId = dto.partyId ?? before.partyId;
      const partyMoves = partyId !== before.partyId;
      if (partyMoves) {
        const party = await tx.internalParty.findUnique({ where: { id: partyId } });
        if (!party || !party.isActive)
          throw new BadRequestException('الجهة غير موجودة أو موقوفة');
      }
      const beneficiaryId =
        partyMoves || dto.beneficiaryId !== undefined
          ? await this.partyAccount(tx, partyId, before.kind, before.currency, dto.beneficiaryId ?? undefined)
          : before.beneficiaryId;
      const personalAccountId =
        partyMoves || dto.personalAccountId !== undefined
          ? await this.personalAccount(tx, partyId, before.kind, before.currency, dto.personalAccountId ?? undefined, beneficiaryId)
          : before.personalAccountId;
      const boxId =
        dto.boxId === undefined
          ? partyMoves
            ? null
            : before.boxId
          : dto.boxId === null
            ? null
            : await this.boxes.boxFor(tx, dto.boxId, partyId, before.currency, before.kind);
      if (account) assertMayRecordOn(actor, account, 'finance.movements.create');
      const moneyChanged =
        partyMoves ||
        personalAccountId !== before.personalAccountId ||
        accountId !== before.accountId ||
        !amount.equals(before.amount) ||
        !bank.bankCharges.equals(before.bankCharges) ||
        movementDate.getTime() !== before.movementDate.getTime();
      // the company's box moves with the amount and the date, or when another is named
      const boxChanged =
        boxId !== before.boxId ||
        !amount.equals(before.amount) ||
        movementDate.getTime() !== before.movementDate.getTime();
      if (moneyChanged)
        await this.ledger.reverseDocument(tx, 'PARTY', id, actor.id);
      if (boxChanged)
        await this.boxes.reverse(tx, { partyMovementId: id }, actor.id);
      const after = await tx.partyMovement.update({
        where: { id },
        data: {
          partyId,
          beneficiaryId,
          personalAccountId,
          accountId,
          amount,
          movementDate,
          payee,
          boxId,
          ...bank,
          notes: dto.notes,
          ...(resetApproval ? APPROVAL_RESET : {}),
        },
      });
      if (moneyChanged) await this.post(tx, after, actor.id);
      if (boxChanged) await this.postBox(tx, after, actor.id);
      await this.audit.log(
        {
          userId: actor.id,
          action: 'UPDATE',
          entity: 'party_movement',
          entityId: id,
          before,
          after,
        },
        tx,
      );
    });
    return this.get(id);
  }

  private balances(
    sums: {
      currency: Currency;
      direction: MoneyDirection;
      _sum: { amount: Prisma.Decimal | null };
    }[],
  ): PartyBalance[] {
    const currencies = [...new Set(sums.map((s) => s.currency))].sort();
    return currencies.map((currency) => {
      const total = (d: MoneyDirection) =>
        sums.find((s) => s.currency === currency && s.direction === d)?._sum
          .amount ?? ZERO;
      return {
        currency,
        balance: total('OUT').minus(total('IN')).toFixed(2),
        in: total('IN').toFixed(2),
        out: total('OUT').toFixed(2),
      };
    });
  }

  /**
   * Money out of a bank: by transfer or cheque with its reference, and the charges.
   * Money in (funding): its reference, if any, with no method and no charges.
   */
  private payment(
    direction: MoneyDirection,
    account: { type: MoneyAccountType },
    input: {
      paymentMethod?: BankPayment['paymentMethod'];
      bankCharges?: number;
      reference?: string | null;
    },
  ): BankPayment {
    if (direction === 'OUT') return bankPayment(account, input);
    if (input.paymentMethod || (input.bankCharges ?? 0) > 0) {
      throw new BadRequestException(
        'طريقة الدفع وعمولة البنك للمبالغ الصادرة فقط',
      );
    }
    return {
      paymentMethod: null,
      bankCharges: ZERO,
      reference: input.reference?.toUpperCase() || null,
    };
  }

  /** The movement's line, and the bank's charges as a second line on the same account. */
  private async post(
    tx: Tx,
    m: {
      id: number;
      accountId: number;
      direction: MoneyDirection;
      amount: Prisma.Decimal;
      bankCharges: Prisma.Decimal;
      movementDate: Date;
    },
    actorId: number,
  ) {
    const line = {
      accountId: m.accountId,
      date: m.movementDate,
      source: 'PARTY' as const,
      documentId: m.id,
      actorId,
    };
    const of = await this.ledger.post(tx, {
      ...line,
      direction: m.direction,
      amount: m.amount,
    });
    await postBankCharges(this.ledger, tx, { ...line, charges: m.bankCharges, of });
  }

  /**
   * The sister company's side: what we paid it reaches its box, what it funded us left
   * its box (the amount only: the bank's charges are ours).
   */
  private async postBox(
    tx: Tx,
    m: {
      id: number;
      boxId: number | null;
      direction: MoneyDirection;
      amount: Prisma.Decimal;
      movementDate: Date;
    },
    actorId: number,
  ) {
    if (!m.boxId) return;
    await this.boxes.post(tx, {
      boxId: m.boxId,
      direction: m.direction === 'OUT' ? 'IN' : 'OUT',
      amount: m.amount,
      date: m.movementDate,
      source: { partyMovementId: m.id },
      actorId,
    });
  }

  private payeeFor(kind: PartyMovementKind, payee?: string | null) {
    if (kind !== 'SHARED_DEBT') return null;
    if (!payee) throw new BadRequestException('أدخل اسم المدفوع له');
    return payee;
  }

  private async account(tx: Tx, id: number) {
    const account = await tx.moneyAccount.findUnique({ where: { id } });
    if (!account) throw new BadRequestException('الخزنة أو الحساب غير موجود');
    return account;
  }

  private async assertNameFree(tx: Tx, name: string) {
    const taken = await tx.internalParty.count({
      where: { name: { equals: name, mode: 'insensitive' } },
    });
    if (taken) throw new ConflictException('توجد جهة بنفس الاسم');
  }
}
