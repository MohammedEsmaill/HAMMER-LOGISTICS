import { Prisma } from '@prisma/client';
import { openContact } from '../common/crypto/personal-data';
import { whatsappNumber } from '../notifications/notifications.service';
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
    '🧾 *تصفية شحنة*',
    `الشحنة: *${s.fileNo}* · ${s.client.name} · ${t.settlementNo}`,
    `الفئة: ${money(t.fee)} ج`,
    `المصاريف النقدي: ${money(t.cashTotal)} ج`,
    ...(Number(t.cardTotal)
      ? [`المدفوع بالفيزا: ${money(t.cardTotal)} ج (مش داخل في الفرق)`]
      : []),
    `العهد: ${money(t.custodyTotal)} ج`,
    `الفرق: ${money(Math.abs(diff))} ج ${diff >= 0 ? 'ليك' : 'عليك'}`,
    '',
    `رصيدك: ${money(Math.abs(bal))} ج ${bal >= 0 ? 'ليك' : 'عليك'}`,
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
