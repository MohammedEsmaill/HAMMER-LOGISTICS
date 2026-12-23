import { BadRequestException, Injectable } from '@nestjs/common';
import {
  MoneyDirection,
  MoneyMovement,
  MovementSource,
  Prisma,
} from '@prisma/client';
import { Tx } from '../prisma/prisma.service';
import { alertUsers } from '../inbox/alert-users';
import { formatAmount } from './money';

export interface PostLine {
  accountId: number;
  direction: MoneyDirection;
  amount: Prisma.Decimal;
  date: Date;
  source: MovementSource;
  /** The document's id, written to the FK column of its source. */
  documentId: number;
  actorId: number;
  reversalOfId?: bigint;
  /** A bank's charges line: the payment line it was charged on. */
  chargeOfId?: bigint;
  /**
   * A card's bank statement line with no receipt, put on its holder (a payment to the
   * clearer, an advance to the employee): allowed on the card, a lost one too.
   */
  cardLine?: boolean;
}

const SOURCE_COLUMN: Record<
  MovementSource,
  | 'transferId'
  | 'otherMovementId'
  | 'salaryId'
  | 'advanceId'
  | 'expenseId'
  | 'custodyId'
  | 'feePaymentId'
  | 'collectionId'
  | 'partyMovementId'
  | 'assetTransactionId'
  | 'cardPaymentId'
  | 'transportPaymentId'
> = {
  TRANSFER: 'transferId',
  OTHER: 'otherMovementId',
  SALARY: 'salaryId',
  ADVANCE: 'advanceId',
  EXPENSE: 'expenseId',
  CUSTODY: 'custodyId',
  FEE_PAYMENT: 'feePaymentId',
  COLLECTION: 'collectionId',
  PARTY: 'partyMovementId',
  ASSET: 'assetTransactionId',
  CARD_PAYMENT: 'cardPaymentId',
  TRANSPORT_PAYMENT: 'transportPaymentId',
};

/** The visa card pays shipment receipts only; it is funded by a transfer or by the management. */
const CARD_SOURCES: ReadonlySet<MovementSource> = new Set([
  'CARD_PAYMENT',
  // an employee's visa pays general expenses too (a clearer's is allowed, with a warning)
  'EXPENSE',
  'TRANSFER',
  'OTHER',
]);

interface LockedAccount {
  id: number;
  name: string;
  currency: string;
  balance: Prisma.Decimal;
  is_active: boolean;
  ownership: 'COMPANY' | 'PERSONAL';
  type: 'CASH' | 'BANK' | 'CARD';
  /** a card reported lost */
  lost: boolean;
}

/** A card reported lost still takes these: its claims and loss, its balance moved out. */
const LOST_CARD_SOURCES: ReadonlySet<MovementSource> = new Set([
  'OTHER',
  'TRANSFER',
]);

/**
 * The only way money moves: each line locks its account, refuses a company account
 * balance below zero with the amount available, updates the balance and appends one ledger line.
 * Lines are never changed; a correction appends a reversal.
 */
@Injectable()
export class LedgerService {
  /**
   * Locks the accounts a document touches, in id order (no deadlocks between two
   * documents locking the same pair). Call before posting lines on several accounts.
   */
  async lock(
    tx: Tx,
    accountIds: number[],
  ): Promise<Map<number, LockedAccount>> {
    const ids = [...new Set(accountIds)].sort((a, b) => a - b);
    const rows = await tx.$queryRaw<LockedAccount[]>`
      SELECT "id", "name", "currency"::text AS "currency", "balance", "is_active",
             "ownership"::text AS "ownership", "type"::text AS "type",
             ("lost_at" IS NOT NULL) AS "lost"
        FROM "money_accounts" WHERE "id" IN (${Prisma.join(ids)})
       ORDER BY "id" FOR UPDATE`;
    return new Map(rows.map((r) => [r.id, r]));
  }

  async post(tx: Tx, line: PostLine): Promise<MoneyMovement> {
    const [account] = (await this.lock(tx, [line.accountId])).values();
    if (!account) throw new BadRequestException('الخزنة أو الحساب غير موجود');
    const lostCardLine =
      account.type === 'CARD' &&
      account.lost &&
      (line.cardLine || LOST_CARD_SOURCES.has(line.source));
    if (!account.is_active && !line.reversalOfId && !lostCardLine) {
      throw new BadRequestException(`${account.name} موقوف`);
    }
    if (
      account.type === 'CARD' &&
      !CARD_SOURCES.has(line.source) &&
      !line.cardLine &&
      !line.reversalOfId
    ) {
      throw new BadRequestException(
        `${account.name} فيزا: تُصرف منها إيصالات الشحنات والمصاريف العمومية فقط`,
      );
    }
    const delta = line.direction === 'IN' ? line.amount : line.amount.negated();
    const balance = new Prisma.Decimal(account.balance).plus(delta);
    // an owner's personal account is a payment channel: it may go below zero
    if (balance.isNegative() && account.ownership === 'COMPANY') {
      throw new BadRequestException(
        `رصيد ${account.name} غير كافٍ: المتاح ${formatAmount(account.balance)} ${account.currency} والمطلوب ${formatAmount(line.amount)}`,
      );
    }
    await tx.moneyAccount.update({
      where: { id: account.id },
      data: { balance },
    });
    if (account.type === 'CARD') await cardLowBalance(tx, account.id, balance);
    return tx.moneyMovement.create({
      data: {
        accountId: account.id,
        direction: line.direction,
        amount: line.amount,
        balanceAfter: balance,
        movementDate: line.date,
        source: line.source,
        [SOURCE_COLUMN[line.source]]: line.documentId,
        reversalOfId: line.reversalOfId,
        chargeOfId: line.chargeOfId,
        createdById: line.actorId,
      },
    });
  }

  /**
   * Reverses every live line of a document (lines not reversed and not reversals),
   * e.g. before posting its corrected lines. Returns how many were reversed.
   */
  async reverseDocument(
    tx: Tx,
    source: MovementSource,
    documentId: number,
    actorId: number,
    /** the reversal's business date (a cancellation: its day); else each line's own */
    on?: Date,
  ): Promise<number> {
    const lines = await tx.moneyMovement.findMany({
      where: {
        [SOURCE_COLUMN[source]]: documentId,
        reversalOfId: null,
        reversedBy: null,
      },
      orderBy: { id: 'asc' },
    });
    // nothing of ours moved (a receipt paid from a clearer's own debit card)
    if (!lines.length) return 0;
    await this.lock(
      tx,
      lines.map((l) => l.accountId),
    );
    // money that came in goes out first, so a reversal never borrows from itself
    const ordered = [...lines].sort((a, b) =>
      a.direction === b.direction ? 0 : a.direction === 'IN' ? -1 : 1,
    );
    // a payment's line comes before its charges line (in, then by id), so the charges'
    // reversal ties to the payment's reversal as it is posted
    const reversals = new Map<bigint, bigint>();
    for (const l of ordered) {
      const r = await this.post(tx, {
        accountId: l.accountId,
        direction: l.direction === 'IN' ? 'OUT' : 'IN',
        amount: l.amount,
        date: on ?? l.movementDate,
        source,
        documentId,
        actorId,
        reversalOfId: l.id,
        chargeOfId: l.chargeOfId ? reversals.get(l.chargeOfId) : undefined,
      });
      reversals.set(l.id, r.id);
    }
    return lines.length;
  }
}

/** Who hears that a visa card needs funding: the accounts staff. */
const CARD_ALERT_ROLES = [
  'ACCOUNTS_MANAGER',
  'ACCOUNTANT',
  'TREASURY_MANAGER',
  'GENERAL_AUDITOR',
];

/**
 * A visa card at or under its alert line tells the accounts staff, once; funded above it
 * again, it is ready to tell them the next time.
 */
async function cardLowBalance(
  tx: Tx,
  accountId: number,
  balance: Prisma.Decimal,
) {
  const card = await tx.moneyAccount.findUniqueOrThrow({
    where: { id: accountId },
    select: {
      id: true,
      name: true,
      lowBalanceAlert: true,
      lowBalanceAlerted: true,
      holderClearer: { select: { fullName: true } },
      holderEmployee: { select: { fullName: true } },
    },
  });
  const low = balance.lessThanOrEqualTo(card.lowBalanceAlert);
  if (low === card.lowBalanceAlerted) return;
  await tx.moneyAccount.update({
    where: { id: card.id },
    data: { lowBalanceAlerted: low },
  });
  if (!low) return;
  const role = { name: { in: CARD_ALERT_ROLES } };
  const users = await tx.user.findMany({
    where: {
      deletedAt: null,
      isActive: true,
      OR: [{ role }, { extraRoles: { some: { role } } }],
    },
    select: { id: true },
  });
  const holder = card.holderClearer?.fullName ?? card.holderEmployee?.fullName;
  await alertUsers(
    tx,
    users.map((u) => u.id),
    {
      kind: 'CARD_LOW_BALANCE',
      key: `card-low:${card.id}:${Date.now()}`,
      title: `رصيد فيزا ${holder ?? card.name} أوشك على الوصول للحد الأدنى`,
      body: `رصيد الفيزا ${formatAmount(balance)} ج · الحد الأدنى ${formatAmount(card.lowBalanceAlert)} ج`,
      link: `/treasury/${card.id}`,
    },
  );
}
