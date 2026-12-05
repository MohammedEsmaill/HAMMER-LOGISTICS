import { Prisma } from '@prisma/client';
import { openContact } from '../common/crypto/personal-data';
import { whatsappNumber } from '../notifications/whatsapp-number';
import { Tx } from '../prisma/prisma.service';

const money = (d: Prisma.Decimal | number) =>
  new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(d));
const dmy = (d: Date) =>
  d.toISOString().slice(0, 10).split('-').reverse().join('/');

/** A WhatsApp message to the clearer himself (his own number), queued with the rest. */
async function toClearer(
  tx: Tx,
  clearerId: number,
  kind: 'CLEARER_CUSTODY' | 'CLEARER_SETTLEMENT',
  key: string,
  text: string,
  shipmentId: number,
) {
  const clearer = await tx.clearer.findUnique({
    where: { id: clearerId },
    select: { phone: true },
  });
  const number = whatsappNumber(
    openContact({ phone: clearer?.phone ?? '' }).phone,
  );
  if (!number) return;
  await tx.notification.createMany({
    data: [
      {
        kind,
        dedupeKey: key,
        text,
        shipmentId,
        toJid: `${number}@s.whatsapp.net`,
      },
    ],
    skipDuplicates: true,
  });
}

/** «اتصرفتلك عهدة»: the shipment, the amount, the date, his numbers after it. */
export async function custodyMessage(
  tx: Tx,
  c: {
    id: number;
    custodyNo: string;
    amount: Prisma.Decimal;
    issueDate: Date;
    shipmentId: number;
    clearerId: number | null;
  },
  position: { openCount: number; openTotal: string; balance: string },
) {
  if (!c.clearerId) return;
  const s = await tx.shipment.findUniqueOrThrow({
    where: { id: c.shipmentId },
    select: {
      fileNo: true,
      certificateNo: true,
      mblNumber: true,
      hblNumber: true,
      client: { select: { name: true } },
    },
  });
  const text = [
    '💵 *اتصرفتلك عهدة*',
    `الشحنة: *${s.fileNo}* · ${s.client.name}`,
    ...((s.mblNumber ?? s.hblNumber)
      ? [`بوليصة رقم ${s.mblNumber ?? s.hblNumber}`]
      : []),
    ...(s.certificateNo ? [`شهادة رقم ${s.certificateNo}`] : []),
    `العهدة: ${c.custodyNo} · ${money(c.amount)} ج · ${dmy(c.issueDate)}`,
    '',
    `عُهد مفتوحة عليك: ${position.openCount} · ${money(Number(position.openTotal))} ج`,
  ].join('\n');
  await toClearer(
    tx,
    c.clearerId,
    'CLEARER_CUSTODY',
    `CUSTODY:${c.id}`,
    text,
    c.shipmentId,
  );
}

/** «تصفية شحنة»: the fee and receipts, the custodies, the difference, his balance after it. */
export async function settlementMessage(
  tx: Tx,
  t: {
    id: number;
    version: number;
    settlementNo: string;
    shipmentId: number;
    clearerId: number;
    fee: Prisma.Decimal;
    cashTotal: Prisma.Decimal;
    cardTotal: Prisma.Decimal;
    custodyTotal: Prisma.Decimal;
    difference: Prisma.Decimal;
  },
  balance: string,
) {
  const s = await tx.shipment.findUniqueOrThrow({
    where: { id: t.shipmentId },
    select: { fileNo: true, client: { select: { name: true } } },
  });
  const diff = Number(t.difference);
  const bal = Number(balance);
  const text = [
    '🧾 *تصفية شحنة (اتعتمدت)*',
    `الشحنة: *${s.fileNo}* · ${s.client.name} · ${t.settlementNo}`,
    `الفئة: ${money(t.fee)} ج`,
    `المصاريف النقدي: ${money(t.cashTotal)} ج`,
    ...(Number(t.cardTotal)
      ? [`المدفوع بالفيزا: ${money(t.cardTotal)} ج (مش داخل في الفرق)`]
      : []),
    `العهد: ${money(t.custodyTotal)} ج`,
    `الفرق: ${money(Math.abs(diff))} ج ${diff >= 0 ? 'دائن' : 'مدين'}`,
    '',
    `مستحقاتك: ${money(Math.abs(bal))} ج ${bal >= 0 ? 'دائن' : 'مدين'}`,
  ].join('\n');
  // a settlement edited is told again
  await toClearer(
    tx,
    t.clearerId,
    'CLEARER_SETTLEMENT',
    `SETTLEMENT:${t.id}:${t.version}`,
    text,
    t.shipmentId,
  );
}

/**
 * His dues as his own screen shows them: the opening balance, his approved settlements'
 * differences and approved permit copies, less what he was paid.
 */
async function approvedBalance(tx: Tx, clearerId: number) {
  const [row] = await tx.$queryRaw<{ b: string }[]>`
    SELECT (c."opening_balance"
      + COALESCE((SELECT sum(t."difference") FROM "clearer_settlements" t
                   WHERE t."clearer_id" = c."id" AND t."status" = 'SAVED' AND t."approval_status" = 'APPROVED'), 0)
      + COALESCE((SELECT sum(p."amount" + p."tip") FROM "permit_copies" p
                   WHERE p."clearer_id" = c."id" AND p."approval_status" = 'APPROVED'), 0)
      - COALESCE((SELECT sum(f."amount") FROM "clearer_fee_payments" f WHERE f."clearer_id" = c."id"), 0))::text AS b
      FROM "clearers" c WHERE c."id" = ${clearerId}`;
  return row?.b ?? '0';
}

/** Once approved: his settlement (with its numbers), or his permit copy, on his WhatsApp. */
export async function approvedForClearer(
  tx: Tx,
  type: 'SETTLEMENT' | 'PERMIT_COPY',
  id: number,
) {
  if (type === 'SETTLEMENT') {
    const t = await tx.clearerSettlement.findUnique({ where: { id } });
    if (!t || t.status !== 'SAVED') return;
    await settlementMessage(tx, t, await approvedBalance(tx, t.clearerId));
    return;
  }
  const c = await tx.permitCopy.findUnique({
    where: { id },
    include: {
      shipment: {
        select: { fileNo: true, client: { select: { name: true } } },
      },
    },
  });
  if (!c) return;
  const bal = Number(await approvedBalance(tx, c.clearerId));
  const text = [
    '📄 *نسخة سماح*',
    `الشحنة: *${c.shipment.fileNo}* · ${c.shipment.client.name}${c.reference ? ` · إيصال ${c.reference}` : ''}`,
    `النسخة: ${money(c.amount)} ج + إكرامية ${money(c.tip)} ج = ${money(c.amount.plus(c.tip))} ج`,
    '',
    `مستحقاتك: ${money(Math.abs(bal))} ج ${bal >= 0 ? 'دائن' : 'مدين'}`,
  ].join('\n');
  await toClearer(
    tx,
    c.clearerId,
    'CLEARER_SETTLEMENT',
    `PERMIT_COPY:${c.id}:${c.version}`,
    text,
    c.shipmentId,
  );
}
