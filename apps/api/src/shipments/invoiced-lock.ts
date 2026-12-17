import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { AuthUser, can } from '../auth/auth-user';
import { recomputeClientPayments } from '../finance/client-allocation';
import type { Tx } from '../prisma/prisma.service';

/**
 * A shipment whose invoices were issued: its data (client, containers, bills,
 * certificate 46…) is on the issued invoices, so changing it is for whoever was given
 * the right (or the CEO); the others reopen the shipment's account first.
 */
export async function assertShipmentDataEditable(
  tx: Tx,
  actor: AuthUser,
  shipmentId: number,
) {
  const account = await tx.shipmentAccount.findUnique({
    where: { shipmentId },
    select: { status: true },
  });
  if (!account || account.status === 'OPEN') return;
  if (
    can(actor, 'finance.approved.edit') ||
    can(actor, 'shipments.edit.invoiced')
  )
    return;
  throw new ForbiddenException(
    'صدرت فواتير هذه الشحنة: تعديل بياناتها لمن له صلاحية «تعديل بيانات الشحنة بعد إصدار فواتيرها»، أو أعد فتح حساب الشحنة أولاً',
  );
}

/**
 * Another client on a shipment. Live invoices stay on the old client's account: refused
 * until voided (reopen the account). Its collections follow it for whoever was given
 * «نقل الشحنة بتحصيلاتها لعميل آخر» (financial relations): those recorded on it move
 * to the new client, what was chosen on it from other collections drops off (that money
 * stays on the old client's account), and both clients' accounts are worked out again.
 * Returns the moved collections, for after the shipment's own update.
 */
export async function assertClientChangeSafe(
  tx: Tx,
  actor: AuthUser,
  shipmentId: number,
) {
  const [invoices, collections] = await Promise.all([
    tx.invoice.count({ where: { shipmentId, voidedAt: null } }),
    tx.collection.findMany({
      where: {
        approvalStatus: { not: 'CANCELLED' },
        OR: [{ shipmentId }, { targets: { some: { shipmentId } } }],
      },
      select: {
        id: true,
        shipmentId: true,
        targets: { select: { shipmentId: true } },
      },
    }),
  ]);
  const mayMove = can(actor, 'shipments.client.move');
  if (invoices || (collections.length && !mayMove))
    throw new BadRequestException(
      `لا يمكن تغيير عميل الشحنة وعليها ${[
        invoices ? `${invoices} فاتورة` : null,
        collections.length ? `${collections.length} تحصيل` : null,
      ]
        .filter(Boolean)
        .join(' و')}: ${
        invoices
          ? 'أعد فتح حساب الشحنة أولاً (تُلغى فواتيرها)'
          : 'نقلها بتحصيلاتها لمن له صلاحية «نقل شحنة عليها تحصيلات إلى عميل آخر»'
      }`,
    );
  // its own: recorded on it, or chosen for its invoices only
  return collections.map((c) => ({
    id: c.id,
    own:
      c.shipmentId === shipmentId ||
      (c.shipmentId === null &&
        c.targets.length > 0 &&
        c.targets.every((t) => t.shipmentId === shipmentId)),
  }));
}

/** The shipment moved to another client: its collections with it (see above). */
export async function moveClientCollections(
  tx: Tx,
  shipmentId: number,
  fromClientId: number,
  toClientId: number,
  collections: { id: number; own: boolean }[],
) {
  if (!collections.length) return [];
  const [a, b] = [fromClientId, toClientId].sort((x, y) => x - y);
  await tx.$queryRaw`SELECT 1 FROM "clients" WHERE "id" IN (${a}, ${b}) ORDER BY "id" FOR UPDATE`;
  const own = collections.filter((c) => c.own).map((c) => c.id);
  // chosen on it from the old client's other collections: that money stays his
  await tx.collectionTarget.deleteMany({
    where: { shipmentId, collectionId: { notIn: own } },
  });
  // its own collections: what they had chosen on the old client's other shipments drops off
  await tx.collectionTarget.deleteMany({
    where: { collectionId: { in: own }, shipmentId: { not: shipmentId } },
  });
  await tx.collection.updateMany({
    where: { id: { in: own } },
    data: { clientId: toClientId },
  });
  await recomputeClientPayments(tx, fromClientId);
  await recomputeClientPayments(tx, toClientId);
  return own;
}
