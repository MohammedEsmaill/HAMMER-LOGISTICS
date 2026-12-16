import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { AuthUser, can } from '../auth/auth-user';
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
 * Another client on a shipment with live invoices or collections would leave them on
 * the old client's account (a collection keeps its own client): refused until they
 * are voided (reopen the account) or cancelled.
 */
export async function assertClientChangeSafe(tx: Tx, shipmentId: number) {
  const [invoices, collections] = await Promise.all([
    tx.invoice.count({ where: { shipmentId, voidedAt: null } }),
    tx.collection.count({
      where: {
        approvalStatus: { not: 'CANCELLED' },
        OR: [{ shipmentId }, { targets: { some: { shipmentId } } }],
      },
    }),
  ]);
  if (invoices || collections)
    throw new BadRequestException(
      `لا يمكن تغيير عميل الشحنة وعليها ${[
        invoices ? `${invoices} فاتورة` : null,
        collections ? `${collections} تحصيل` : null,
      ]
        .filter(Boolean)
        .join(
          ' و',
        )}: تبقى على حساب العميل القديم. أعد فتح حساب الشحنة (تُلغى فواتيرها) وصحّح التحصيلات أولاً`,
    );
}
