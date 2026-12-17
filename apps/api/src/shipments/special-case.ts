import { BadRequestException, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { AuthUser, can } from '../auth/auth-user';
import type { PrismaService, Tx } from '../prisma/prisma.service';
import { LAST_STAGE } from './nafeza-check';
import type { StageHistoryEntry } from './stage-history';

/**
 * حالة خاصة (H.E): the client pays its shipments' costs itself and settles with its clearer
 * outside; we clear only. Nothing of the clearer's money (custodies, settlements, visa
 * receipts, permit copies), no transport supplier's invoice, no operation stages. Its
 * invoices, its account and its statement are for «حسابات عملاء الحالة الخاصة» only.
 */
export async function isSpecialShipment(
  db: Tx | PrismaService,
  shipmentId: number,
): Promise<boolean> {
  const s = await db.shipment.findUnique({
    where: { id: shipmentId },
    select: { client: { select: { specialCase: true } } },
  });
  return !!s?.client.specialCase;
}

/** Refused on a special-case client's shipment: what the client pays for itself. */
export async function assertNotSpecial(
  db: Tx | PrismaService,
  shipmentId: number,
  what: string,
) {
  if (await isSpecialShipment(db, shipmentId))
    throw new BadRequestException(
      `شحنة عميل حالة خاصة: العميل يدفع مصاريفها بنفسه، فلا يُسجَّل عليها ${what}`,
    );
}

/** Who sees the special-case clients' invoices and accounts. */
export const seesSpecial = (actor: AuthUser) =>
  can(actor, 'finance.special.clients') ||
  can(actor, 'finance.special.approve');

/** A shipments filter: the special-case clients' left out for who may not see their money. */
export const specialShipmentWhere = (
  actor: AuthUser,
): Prisma.ShipmentWhereInput =>
  seesSpecial(actor) ? {} : { client: { specialCase: false } };

/** A clients filter, the same. */
export const specialClientWhere = (actor: AuthUser): Prisma.ClientWhereInput =>
  seesSpecial(actor) ? {} : { specialCase: false };

/** A special-case client's account, invoice or statement: as if it were not there. */
export async function assertSeesShipmentMoney(
  db: Tx | PrismaService,
  actor: AuthUser,
  shipmentId: number,
) {
  if (!seesSpecial(actor) && (await isSpecialShipment(db, shipmentId)))
    throw new NotFoundException('حساب الشحنة غير موجود');
}

export async function assertSeesClientMoney(
  db: Tx | PrismaService,
  actor: AuthUser,
  clientId: number,
) {
  if (seesSpecial(actor)) return;
  const c = await db.client.findUnique({
    where: { id: clientId },
    select: { specialCase: true },
  });
  if (c?.specialCase) throw new NotFoundException('غير موجود');
}

/**
 * Its transport recorded: the shipment is released («تم الصرف» / «تم الشحن»), once.
 * The history says why.
 */
export async function markSpecialReleased(
  tx: Tx,
  shipmentId: number,
  actorId: number,
  reason: string,
) {
  const s = await tx.shipment.findUniqueOrThrow({
    where: { id: shipmentId },
    select: { direction: true, currentStage: true, stageHistory: true },
  });
  const to = LAST_STAGE[s.direction].stage;
  if (s.currentStage === to) return;
  const now = new Date().toISOString();
  const entry: StageHistoryEntry = {
    from: s.currentStage,
    to,
    movement: 'FORWARD',
    at: now,
    recordedAt: now,
    by: actorId,
    reason,
  };
  await tx.shipment.update({
    where: { id: shipmentId },
    data: {
      currentStage: to,
      stageHistory: [
        ...((s.stageHistory as unknown as StageHistoryEntry[]) ?? []),
        entry,
      ] as unknown as Prisma.InputJsonArray,
    },
  });
}
