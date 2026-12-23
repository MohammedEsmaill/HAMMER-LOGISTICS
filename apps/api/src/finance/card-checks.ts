import { Prisma } from '@prisma/client';
import { alertUsers } from '../inbox/alert-users';
import { PrismaService } from '../prisma/prisma.service';
import { cardCheckDays } from '../settings/settings.service';
import { CARD_STAFF_ROLES } from './cards.service';
import { todayCairo } from './money';

const DAY = 86_400_000;
const ZERO = new Prisma.Decimal(0);
const fmt = (v: Prisma.Decimal) =>
  Number(v).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

/**
 * Each morning, to the accounts staff, before a lost card costs more: a card not
 * reconciled for the set days, a card funded that many days ago with less than half of
 * it in receipts, and a claim on the bank still open after a week. Once a day each.
 */
export async function cardChecks(
  prisma: PrismaService,
  now = new Date(),
): Promise<number> {
  const days = await cardCheckDays(prisma);
  const today = todayCairo(now);
  const key = today.toISOString().slice(0, 10);
  const role = { name: { in: CARD_STAFF_ROLES } };
  const staff = (
    await prisma.user.findMany({
      where: {
        deletedAt: null,
        isActive: true,
        OR: [{ role }, { extraRoles: { some: { role } } }],
      },
      select: { id: true },
    })
  ).map((u) => u.id);
  if (!staff.length) return 0;
  const cards = await prisma.moneyAccount.findMany({
    where: { type: 'CARD', deletedAt: null },
    include: {
      holderClearer: { select: { fullName: true } },
      holderEmployee: { select: { fullName: true } },
      reconciliations: {
        orderBy: { toDate: 'desc' },
        take: 1,
        select: { toDate: true },
      },
    },
  });
  let sent = 0;
  for (const card of cards) {
    const label = `«${card.name}»${card.holderClearer || card.holderEmployee ? ` (${card.holderClearer?.fullName ?? card.holderEmployee?.fullName})` : ''}`;
    const link = `/treasury/${card.id}`;
    // the claims on the bank still open a week on
    const claims = await prisma.otherMovement.findMany({
      where: {
        accountId: card.id,
        kind: 'CARD_CLAIM',
        direction: 'OUT',
        approvalStatus: { notIn: ['REJECTED', 'CANCELLED'] },
        movementDate: { lte: new Date(today.getTime() - 7 * DAY) },
      },
      include: {
        paidBack: {
          where: { approvalStatus: { notIn: ['REJECTED', 'CANCELLED'] } },
          select: { amount: true },
        },
      },
    });
    const open = claims
      .map((c) => ({
        c,
        left: c.amount.minus(
          c.paidBack.reduce((t, p) => t.plus(p.amount), ZERO),
        ),
      }))
      .filter((x) => x.left.greaterThan(0));
    if (open.length) {
      const left = open.reduce((t, x) => t.plus(x.left), ZERO);
      const oldest = Math.floor(
        (today.getTime() -
          Math.min(...open.map((x) => x.c.movementDate.getTime()))) /
          DAY,
      );
      await alertUsers(prisma, staff, {
        kind: 'CARD_CHECK',
        key: `card-claims:${card.id}:${key}`,
        title: `مطالبة على البنك مفتوحة: ${label}`,
        body: `${fmt(left)} ج لم يستردها البنك بعد، أقدمها منذ ${oldest} يوماً`,
        link,
      });
      sent++;
    }
    if (!card.isActive) continue;

    // not reconciled lately (a card used since)
    const lastDone = card.reconciliations[0]?.toDate ?? null;
    const used = await prisma.moneyMovement.findFirst({
      where: {
        accountId: card.id,
        ...(lastDone ? { movementDate: { gt: lastDone } } : {}),
      },
      select: { movementDate: true },
      orderBy: { movementDate: 'asc' },
    });
    const since = lastDone ?? used?.movementDate ?? null;
    if (used && since) {
      const late = Math.floor((today.getTime() - since.getTime()) / DAY);
      if (late >= days.reconcile) {
        await alertUsers(prisma, staff, {
          kind: 'CARD_CHECK',
          key: `card-reconcile:${card.id}:${key}`,
          title: `مطابقة الفيزا متأخرة: ${label}`,
          body: lastDone
            ? `آخر مطابقة لها منذ ${late} يوماً: ارفع كشف البنك وطابق`
            : `لم تُطابق منذ أول حركة عليها قبل ${late} يوماً: ارفع كشف البنك وطابق`,
          link: '/general-ledger?tab=reconcile',
        });
        sent++;
      }
    }

    // funded the set days ago, with less than half of it in receipts since
    const funding = await prisma.transfer.findFirst({
      where: {
        toAccountId: card.id,
        approvalStatus: { notIn: ['REJECTED', 'CANCELLED'] },
      },
      orderBy: [{ transferDate: 'desc' }, { id: 'desc' }],
      select: { amount: true, transferDate: true },
    });
    if (funding) {
      const age = Math.floor(
        (today.getTime() - funding.transferDate.getTime()) / DAY,
      );
      if (age >= days.receipts) {
        const receipts = await prisma.cardPayment.aggregate({
          where: {
            accountId: card.id,
            voidedAt: null,
            approvalStatus: { not: 'CANCELLED' },
            paymentDate: { gte: funding.transferDate },
          },
          _sum: { amount: true, commission: true },
        });
        const recorded = (receipts._sum.amount ?? ZERO).plus(
          receipts._sum.commission ?? ZERO,
        );
        if (recorded.lessThan(funding.amount.dividedBy(2))) {
          await alertUsers(prisma, staff, {
            kind: 'CARD_CHECK',
            key: `card-receipts:${card.id}:${key}`,
            title: `إيصالات أقل من التغذية: ${label}`,
            body: `غُذّيت بـ ${fmt(funding.amount)} ج منذ ${age} يوماً، والمسجّل عليها من إيصالات ${fmt(recorded)} ج فقط: اطلب الإيصالات من حامل الفيزا`,
            link,
          });
          sent++;
        }
      }
    }
  }
  return sent;
}
