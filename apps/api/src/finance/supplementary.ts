import { withChargesNote } from './bank-charges';
import { isDirect } from './direct-payments';
import { Currency, Prisma } from '@prisma/client';
import { alertUsers, usersWithPermission } from '../inbox/alert-users';
import { Tx } from '../prisma/prisma.service';
import { defaultLine } from './shipment-account.service';

const ZERO = new Prisma.Decimal(0);

/**
 * A shipment's STATEMENT number: IMP / EXP + the certificate (the file number without
 * one), then -1 for the one issued with the invoices, -2, -3 … for the supplementary
 * ones, then -USD for the dollar one. (Before Dec 2026 the certificate's year followed
 * it: those keep their numbers.)
 */
export function statementNumber(
  s: {
    direction: 'IMPORT' | 'EXPORT';
    certificateNo: string | null;
    fileNo: string;
  },
  currency: Currency,
  seq: number,
) {
  const base = s.certificateNo
    ? `${s.direction === 'IMPORT' ? 'IMP' : 'EXP'}${s.certificateNo}`
    : s.fileNo;
  return `${base}-${seq}${currency === 'USD' ? '-USD' : ''}`;
}

/** The root of an issued STATEMENT number: without its -1 (or none, before Dec 2026) and -USD. */
const rootOf = (invoiceNo: string) =>
  invoiceNo.replace(/-USD$/, '').replace(/-1$/, '');

/** A supplementary STATEMENT's number from the shipment's first one: its root, -seq, -USD. */
export const supplementNo = (baseNo: string, seq: number, currency: Currency) =>
  `${rootOf(baseNo)}-${seq}${currency === 'USD' ? '-USD' : ''}`;

/**
 * A line billed after the shipment's invoices (a transfer to a shipping line, paid by
 * bank or by the agencies' representative): a supplementary STATEMENT of its own, no VAT,
 * numbered after the shipment's STATEMENT (-2, -3 …), on its way through the approvals.
 * The general auditor, the accounts manager, the client's accountant and the financial
 * relations manager are told.
 */
export async function issueSupplementary(
  tx: Tx,
  actorId: number,
  shipmentId: number,
  itemIds: number[],
) {
  const [shipment, items] = await Promise.all([
    tx.shipment.findUniqueOrThrow({
      where: { id: shipmentId },
      select: {
        id: true,
        fileNo: true,
        direction: true,
        certificateNo: true,
        client: {
          select: {
            name: true,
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
    }),
    tx.custodyItem.findMany({
      where: { id: { in: itemIds }, notBillable: false },
      include: {
        expenseType: { select: { name: true } },
        custody: {
          select: {
            currency: true,
            repId: true,
            holderType: true,
            bankCharges: true,
            chargesOnClient: true,
          },
        },
      },
      orderBy: { lineNo: 'asc' },
    }),
  ]);
  const today = new Date(new Date().toISOString().slice(0, 10));
  const issued: { invoiceNo: string; total: Prisma.Decimal }[] = [];
  for (const currency of ['EGP', 'USD'] as Currency[]) {
    const mine = items.filter(
      (i) => (i.custody?.currency ?? 'EGP') === currency,
    );
    if (!mine.length) continue;
    const statements = await tx.invoice.findMany({
      where: { shipmentId, type: 'STATEMENT', currency },
      select: { invoiceNo: true, supplement: true, issuingCompanyId: true },
      orderBy: { id: 'asc' },
    });
    const base = statements.find((s) => s.supplement === null);
    const seq = Math.max(1, ...statements.map((s) => s.supplement ?? 1)) + 1;
    const invoiceNo = supplementNo(
      base?.invoiceNo ?? statementNumber(shipment, currency, 1),
      seq,
      currency,
    );
    const lines = mine.map((i, n) => ({
      lineNo: n + 1,
      // a transfer's bank charges on the client: in its amount, named in its line
      description: withChargesNote(
        defaultLine(i, !!i.custody?.repId),
        i.amount,
        i.custody && isDirect(i.custody.holderType) && i.custody.chargesOnClient
          ? i.custody.bankCharges
          : null,
      ),
      quantity: new Prisma.Decimal(1),
      unitPrice: i.amount,
      total: i.amount,
      custodyItemId: i.id,
    }));
    const subtotal = lines.reduce((t, l) => t.plus(l.total), ZERO);
    await tx.invoice.create({
      data: {
        shipmentId,
        type: 'STATEMENT',
        supplement: seq,
        currency,
        invoiceNo,
        // in the name of the company of the shipment's invoices
        issuingCompanyId: base?.issuingCompanyId ?? null,
        invoiceDate: today,
        valueDate: today,
        subtotal,
        total: subtotal,
        createdById: actorId,
        lines: { create: lines },
      },
    });
    issued.push({ invoiceNo, total: subtotal });
  }
  if (!issued.length) return [];

  const accountants = (shipment.client.accountantEmployee?.users ?? []).map(
    (u) => u.id,
  );
  const users = [
    ...(await usersWithPermission(tx, 'finance.review')),
    ...(await usersWithPermission(tx, 'finance.approve')),
    ...(await usersWithPermission(tx, 'finance.collections.manage')),
    ...(accountants.length
      ? accountants
      : await usersWithPermission(tx, 'finance.statement.manage')),
  ];
  for (const inv of issued)
    await alertUsers(tx, users, {
      kind: 'INVOICE_SUPPLEMENT',
      key: `INVOICE_SUPPLEMENT:${inv.invoiceNo}`,
      title: `فاتورة استكمالية ${inv.invoiceNo}`,
      body: `على الشحنة ${shipment.fileNo} (${shipment.client.name}) بمبلغ ${inv.total.toFixed(2)}، بانتظار المراجعة`,
      link: `/shipment-accounts/${shipmentId}`,
      shipmentId,
      exceptUserId: actorId,
    });
  return issued;
}
