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
  kind: 'CLEARER_CUSTODY' | 'CLEARER_SETTLEMENT' | 'CLEARER_MONTHLY',
  key: string,
  text: string,
  shipmentId: number | null,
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
    '💵 *صُرفت لك عهدة*',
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
    '🧾 *تصفية شحنة (معتمدة)*',
    `الشحنة: *${s.fileNo}* · ${s.client.name} · ${t.settlementNo}`,
    `الفئة: ${money(t.fee)} ج`,
    `المصاريف النقدية: ${money(t.cashTotal)} ج`,
    ...(Number(t.cardTotal)
      ? [`المدفوع بالفيزا: ${money(t.cardTotal)} ج (غير داخل في الفرق)`]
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
      - COALESCE((SELECT sum(f."amount") FROM "clearer_fee_payments" f WHERE f."clearer_id" = c."id" AND f."approval_status" <> 'CANCELLED'), 0))::text AS b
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
  const tips = c.kind === 'TIPS';
  const text = [
    tips ? '🧾 *إكراميات صرف*' : '📄 *نسخة سماح*',
    `الشحنة: *${c.shipment.fileNo}* · ${c.shipment.client.name}${c.reference ? ` · إيصال ${c.reference}` : ''}`,
    tips
      ? `الإكراميات: ${money(c.tip)} ج`
      : `النسخة: ${money(c.amount)} ج + إكرامية ${money(c.tip)} ج = ${money(c.amount.plus(c.tip))} ج`,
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

const MONTHS = [
  'يناير',
  'فبراير',
  'مارس',
  'أبريل',
  'مايو',
  'يونيو',
  'يوليو',
  'أغسطس',
  'سبتمبر',
  'أكتوبر',
  'نوفمبر',
  'ديسمبر',
];
const side = (n: number) => (n >= 0 ? 'دائن' : 'مدين');

/**
 * Last month on each clearer's WhatsApp: his dues at its start, the approved settlements
 * and permit copies and the payments in it, his dues at its end; his open custodies and
 * what is still being reviewed. Approved documents only, as his own screen. `monthStart`
 * is the first day of the month being summed up (UTC date).
 */
export async function monthlyClearerSummaries(tx: Tx, monthStart: Date) {
  const next = new Date(
    Date.UTC(monthStart.getUTCFullYear(), monthStart.getUTCMonth() + 1, 1),
  );
  const ym = monthStart.toISOString().slice(0, 7);
  const label = `${MONTHS[monthStart.getUTCMonth()]} ${monthStart.getUTCFullYear()}`;
  const rows = await tx.$queryRaw<
    {
      id: number;
      name: string;
      opening: string;
      st_count: number;
      st_sum: string;
      pc_count: number;
      pc_sum: string;
      pay_count: number;
      pay_sum: string;
      open_count: number;
      open_sum: string;
      waiting: number;
    }[]
  >`
    SELECT c."id", c."full_name" AS name,
      (CASE WHEN c."opening_date" IS NULL OR c."opening_date" < ${monthStart} THEN c."opening_balance" ELSE 0 END
       + COALESCE((SELECT sum(t."difference") FROM "clearer_settlements" t WHERE t."clearer_id" = c."id"
                    AND t."status" = 'SAVED' AND t."approval_status" = 'APPROVED' AND t."settlement_date" < ${monthStart}), 0)
       + COALESCE((SELECT sum(p."amount" + p."tip") FROM "permit_copies" p WHERE p."clearer_id" = c."id"
                    AND p."approval_status" = 'APPROVED' AND p."copy_date" < ${monthStart}), 0)
       - COALESCE((SELECT sum(f."amount") FROM "clearer_fee_payments" f WHERE f."clearer_id" = c."id" AND f."approval_status" <> 'CANCELLED'
                    AND f."payment_date" < ${monthStart}), 0))::text AS opening,
      (SELECT count(*)::int FROM "clearer_settlements" t WHERE t."clearer_id" = c."id" AND t."status" = 'SAVED'
         AND t."approval_status" = 'APPROVED' AND t."settlement_date" >= ${monthStart} AND t."settlement_date" < ${next}) AS st_count,
      COALESCE((SELECT sum(t."difference") FROM "clearer_settlements" t WHERE t."clearer_id" = c."id" AND t."status" = 'SAVED'
         AND t."approval_status" = 'APPROVED' AND t."settlement_date" >= ${monthStart} AND t."settlement_date" < ${next}), 0)::text AS st_sum,
      (SELECT count(*)::int FROM "permit_copies" p WHERE p."clearer_id" = c."id" AND p."approval_status" = 'APPROVED'
         AND p."copy_date" >= ${monthStart} AND p."copy_date" < ${next}) AS pc_count,
      COALESCE((SELECT sum(p."amount" + p."tip") FROM "permit_copies" p WHERE p."clearer_id" = c."id" AND p."approval_status" = 'APPROVED'
         AND p."copy_date" >= ${monthStart} AND p."copy_date" < ${next}), 0)::text AS pc_sum,
      (SELECT count(*)::int FROM "clearer_fee_payments" f WHERE f."clearer_id" = c."id" AND f."approval_status" <> 'CANCELLED'
         AND f."payment_date" >= ${monthStart} AND f."payment_date" < ${next}) AS pay_count,
      COALESCE((SELECT sum(f."amount") FROM "clearer_fee_payments" f WHERE f."clearer_id" = c."id" AND f."approval_status" <> 'CANCELLED'
         AND f."payment_date" >= ${monthStart} AND f."payment_date" < ${next}), 0)::text AS pay_sum,
      (SELECT count(*)::int FROM "custodies" u WHERE u."clearer_id" = c."id" AND u."holder_type" = 'CLEARER'
         AND u."status" = 'OPEN' AND u."cancelled_at" IS NULL) AS open_count,
      COALESCE((SELECT sum(u."amount") FROM "custodies" u WHERE u."clearer_id" = c."id" AND u."holder_type" = 'CLEARER'
         AND u."status" = 'OPEN' AND u."cancelled_at" IS NULL), 0)::text AS open_sum,
      ((SELECT count(*)::int FROM "clearer_settlements" t WHERE t."clearer_id" = c."id" AND t."status" = 'SAVED'
          AND t."approval_status" <> 'APPROVED')
       + (SELECT count(*)::int FROM "permit_copies" p WHERE p."clearer_id" = c."id" AND p."approval_status" NOT IN ('APPROVED', 'REJECTED', 'CANCELLED'))) AS waiting
      FROM "clearers" c
     WHERE c."deleted_at" IS NULL AND c."is_active"`;
  let queued = 0;
  for (const r of rows) {
    const opening = Number(r.opening);
    const closing =
      opening + Number(r.st_sum) + Number(r.pc_sum) - Number(r.pay_sum);
    const moved = r.st_count + r.pc_count + r.pay_count > 0;
    if (!moved && Math.abs(closing) < 0.005 && !r.open_count) continue;
    const text = [
      `📊 *ملخص شهر ${label} · ${r.name}*`,
      '',
      `مستحقاتك أول الشهر: ${money(Math.abs(opening))} ج (${side(opening)})`,
      `+ تصفيات معتمدة (${r.st_count}): ${money(Number(r.st_sum))} ج`,
      ...(r.pc_count
        ? [`+ نسخ سماح (${r.pc_count}): ${money(Number(r.pc_sum))} ج`]
        : []),
      `− سداد (${r.pay_count}): ${money(Number(r.pay_sum))} ج`,
      `مستحقاتك آخر الشهر: ${money(Math.abs(closing))} ج (${side(closing)})`,
      '',
      `العهد المفتوحة حالياً (${r.open_count}): ${money(Number(r.open_sum))} ج`,
      ...(r.waiting ? [`تصفيات ما زالت قيد المراجعة: ${r.waiting}`] : []),
      '',
      'إذا وُجد أي اختلاف فتواصل مع الحسابات.',
      '— HAMMER LINE',
    ].join('\n');
    const before = await tx.notification.count({
      where: { dedupeKey: `CLEARER_MONTH:${r.id}:${ym}` },
    });
    await toClearer(
      tx,
      r.id,
      'CLEARER_MONTHLY',
      `CLEARER_MONTH:${r.id}:${ym}`,
      text,
      null,
    );
    if (!before) queued++;
  }
  return queued;
}
