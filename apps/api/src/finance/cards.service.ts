import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../auth/auth-user';
import { alertUsers } from '../inbox/alert-users';
import { PrismaService } from '../prisma/prisma.service';
import { ClearerFeesService } from './clearer-fees.service';
import { decimal } from './money';
import { OtherMovementsService } from './other-movements.service';
import { PayrollService } from './payroll.service';
import { TransfersService } from './transfers.service';

const ZERO = new Prisma.Decimal(0);

/** Who hears of a lost card and the morning card checks: the accounts staff. */
export const CARD_STAFF_ROLES = [
  'ACCOUNTS_MANAGER',
  'TREASURY_MANAGER',
  'GENERAL_AUDITOR',
  'FINANCIAL_RELATIONS',
];

/** What a card's line on the bank statement with no receipt becomes. */
export type UnmatchedKind = 'CARD_CLAIM' | 'CARD_LOSS' | 'CARD_HOLDER';

export interface LostInput {
  lostAt: Date;
  reportNo: string;
  lastUse?: string;
  notes?: string;
}

export interface UnmatchedInput {
  kind: UnmatchedKind;
  amount: number;
  date?: Date;
  reason: string;
}

/**
 * A visa card lost, and its bank statement's lines with no receipt: reported (stopped at
 * once, the bank's report number and time kept), its balance moved to the new card, each
 * line put on the bank (a claim, until it pays back), the company (a loss) or the holder
 * (a payment to the clearer, an advance to the employee: off his dues).
 */
@Injectable()
export class CardsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly others: OtherMovementsService,
    private readonly transfers: TransfersService,
    private readonly fees: ClearerFeesService,
    private readonly payroll: PayrollService,
  ) {}

  /** «إبلاغ عن فقد»: the card stopped (no receipt goes on it), the report kept, the staff told. */
  async reportLost(actor: AuthUser, id: number, input: LostInput) {
    const card = await this.card(id);
    if (card.lostAt)
      throw new BadRequestException('الفيزا مُبلَّغ عن فقدها بالفعل');
    if (input.lostAt.getTime() > Date.now() + 60_000)
      throw new BadRequestException('وقت البلاغ لا يكون في المستقبل');
    const after = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.moneyAccount.update({
        where: { id },
        data: {
          isActive: false,
          lostAt: input.lostAt,
          lostReportNo: input.reportNo.trim(),
          lostLastUse: input.lastUse?.trim() || null,
          lostNotes: input.notes?.trim() || null,
        },
      });
      await this.audit.log(
        {
          userId: actor.id,
          action: 'UPDATE',
          entity: 'money_account',
          entityId: id,
          before: { isActive: card.isActive, lostAt: null },
          after: {
            isActive: false,
            lostAt: updated.lostAt,
            lostReportNo: updated.lostReportNo,
          },
        },
        tx,
      );
      const holder =
        card.holderClearer?.fullName ?? card.holderEmployee?.fullName;
      await alertUsers(tx, await this.staff(tx), {
        kind: 'CARD_CHECK',
        key: `card-lost:${id}`,
        title: `فيزا ${holder ?? card.name} مُبلَّغ عن فقدها وأُوقفت`,
        body: `بلاغ البنك ${updated.lostReportNo} · طابق كشفها من «الحسابات العامة ← تسوية البنك» وانقل رصيدها لفيزا جديدة`,
        link: `/treasury/${id}`,
        exceptUserId: actor.id,
      });
      return updated;
    });
    return after;
  }

  /** «نقل الرصيد لفيزا جديدة»: a transfer out of the lost card, its claims left on it. */
  replace(actor: AuthUser, id: number, toAccountId: number, date?: Date) {
    return this.transfers.fromLostCard(actor, id, toAccountId, date);
  }

  /**
   * A line on the card's bank statement with no receipt: a claim on the bank, the
   * company's loss, or on the holder. Returns the document, for the reconciliation to tick.
   */
  async unmatched(actor: AuthUser, id: number, input: UnmatchedInput) {
    const card = await this.card(id);
    const reason = `${input.reason.trim()} (حركة فيزا بدون إيصال)`;
    if (input.kind === 'CARD_HOLDER') {
      if (card.holderClearerId) {
        const payment = await this.fees.pay(
          actor,
          {
            clearerId: card.holderClearerId,
            amount: input.amount,
            accountId: id,
            // a card's money: as a transfer off it, no reference
            paymentMethod: 'TRANSFER',
            paymentDate: input.date,
            notes: reason,
          },
          { cardLine: true },
        );
        return { sourceType: 'FEE_PAYMENT', id: payment.id };
      }
      if (card.holderEmployeeId) {
        const advance = await this.payroll.createAdvance(
          actor,
          {
            employeeId: card.holderEmployeeId,
            amount: input.amount,
            accountId: id,
            paymentMethod: 'TRANSFER',
            advanceDate: input.date,
            notes: reason,
          },
          { cardLine: true },
        );
        return { sourceType: 'ADVANCE', id: advance.id };
      }
      throw new BadRequestException('هذه الفيزا ليس لها حامل');
    }
    const movement = await this.others.create(actor, {
      accountId: id,
      kind: input.kind,
      direction: 'OUT',
      amount: input.amount,
      reason,
      movementDate: input.date,
    });
    return { sourceType: 'OTHER', id: movement.id };
  }

  /** The card's claims on the bank: each with what it paid back and what is left. */
  async claims(id: number) {
    await this.card(id);
    const rows = await this.prisma.otherMovement.findMany({
      where: {
        accountId: id,
        kind: 'CARD_CLAIM',
        direction: 'OUT',
        approvalStatus: { notIn: ['REJECTED', 'CANCELLED'] },
      },
      include: {
        paidBack: {
          where: { approvalStatus: { notIn: ['REJECTED', 'CANCELLED'] } },
          select: {
            id: true,
            amount: true,
            movementDate: true,
            account: { select: { name: true } },
          },
        },
      },
      orderBy: { movementDate: 'asc' },
    });
    return rows.map((c) => {
      const back = c.paidBack.reduce((t, p) => t.plus(p.amount), ZERO);
      return {
        id: c.id,
        date: c.movementDate,
        reason: c.reason,
        amount: c.amount.toFixed(2),
        paidBack: back.toFixed(2),
        left: c.amount.minus(back).toFixed(2),
        approvalStatus: c.approvalStatus,
        payments: c.paidBack.map((p) => ({
          id: p.id,
          amount: p.amount.toFixed(2),
          date: p.movementDate,
          account: p.account.name,
        })),
      };
    });
  }

  /** «تم الاسترداد»: the bank paid back (part of) a claim, on the old card or the new one. */
  async recover(
    actor: AuthUser,
    claimId: number,
    input: { accountId: number; amount: number; date?: Date },
  ) {
    const claim = await this.prisma.otherMovement.findUnique({
      where: { id: claimId },
      select: { id: true, kind: true, direction: true, reason: true },
    });
    if (!claim || claim.kind !== 'CARD_CLAIM' || claim.direction !== 'OUT')
      throw new NotFoundException('المطالبة غير موجودة');
    return this.others.create(actor, {
      accountId: input.accountId,
      kind: 'CARD_CLAIM',
      direction: 'IN',
      amount: decimal(input.amount).toNumber(),
      reason: `استرداد مطالبة OM-${claim.id} · ${claim.reason}`,
      claimOfId: claim.id,
      movementDate: input.date,
    });
  }

  private async card(id: number) {
    const card = await this.prisma.moneyAccount.findUnique({
      where: { id },
      include: {
        holderClearer: { select: { fullName: true } },
        holderEmployee: { select: { fullName: true } },
      },
    });
    if (!card || card.type !== 'CARD' || card.deletedAt)
      throw new NotFoundException('الفيزا غير موجودة');
    return card;
  }

  private async staff(db: Prisma.TransactionClient | PrismaService) {
    const role = { name: { in: CARD_STAFF_ROLES } };
    const users = await db.user.findMany({
      where: {
        deletedAt: null,
        isActive: true,
        OR: [{ role }, { extraRoles: { some: { role } } }],
      },
      select: { id: true },
    });
    return users.map((u) => u.id);
  }
}
