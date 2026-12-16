import { BadRequestException, ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService, Tx } from '../prisma/prisma.service';

/** A receipt number as it is compared: no spaces, upper case (r-55 21 = R-5521). */
export const receiptKey = (no: string | null | undefined) =>
  (no ?? '').replace(/\s+/g, '').toUpperCase();

/** A receipt number on another shipment, not yet confirmed: the form asks, then sends `confirmReceiptElsewhere`. */
export const RECEIPT_ELSEWHERE = 'RECEIPT_ELSEWHERE';

/**
 * A receipt number is used once on a shipment: on a settlement line (cash), a card
 * payment, a permit copy or a transport supplier's invoice. On another shipment it is
 * allowed once confirmed (`scope`), refused without a scope. `except` leaves out the rows
 * being rewritten (a settlement's own lines, the card payment being edited).
 */
export async function assertReceiptsFree(
  db: Tx | PrismaService,
  numbers: (string | null | undefined)[],
  except: {
    settlementId?: number;
    custodyId?: number;
    cardPaymentIds?: number[];
    permitCopyId?: number;
    transportClaimId?: number;
  } = {},
  /** the shipment it is recorded on, and whether a use on another one was confirmed */
  scope?: { shipmentId: number; confirmed?: boolean },
) {
  const keys = numbers.map(receiptKey).filter(Boolean);
  const seen = new Set<string>();
  for (const k of keys) {
    if (seen.has(k))
      throw new BadRequestException(`رقم الإيصال ${k} متكرر في نفس الطلب`);
    seen.add(k);
  }
  if (!keys.length) return;
  const card = except.cardPaymentIds?.length ? except.cardPaymentIds : [0];
  const copy = except.permitCopyId ?? 0;
  const claim = except.transportClaimId ?? 0;
  const hits = await db.$queryRaw<
    { no: string; file_no: string; what: string; shipment_id: number }[]
  >`
    SELECT x.no, x.file_no, x.what, x.shipment_id FROM (
      SELECT upper(regexp_replace(i."receipt_no", '\\s', '', 'g')) AS no, s."file_no", s."id" AS shipment_id,
             COALESCE('تصفية ' || cl."full_name", 'عهدة ' || c."custody_no") AS what
        FROM "custody_items" i
        LEFT JOIN "custodies" c ON c."id" = i."custody_id"
        LEFT JOIN "clearer_settlements" t ON t."id" = i."settlement_id"
        LEFT JOIN "clearers" cl ON cl."id" = t."clearer_id"
        JOIN "shipments" s ON s."id" = COALESCE(t."shipment_id", c."shipment_id")
       WHERE i."receipt_no" IS NOT NULL
         -- the document being saved is left out of the search (and only it)
         AND (${except.settlementId ?? null}::int IS NULL OR i."settlement_id" IS DISTINCT FROM ${except.settlementId ?? null}::int)
         AND (${except.custodyId ?? null}::int IS NULL OR i."custody_id" IS DISTINCT FROM ${except.custodyId ?? null}::int)
      UNION ALL
      SELECT upper(regexp_replace(p."reference", '\\s', '', 'g')), s."file_no", s."id",
             CASE WHEN a."name" LIKE 'فيزا%' THEN a."name" ELSE 'فيزا ' || a."name" END
        FROM "card_payments" p
        JOIN "shipments" s ON s."id" = p."shipment_id"
        JOIN "money_accounts" a ON a."id" = p."account_id"
       WHERE p."reference" IS NOT NULL AND p."id" NOT IN (${Prisma.join(card)})
         -- a receipt taken off its settlement or cancelled frees its number
         AND p."voided_at" IS NULL AND p."approval_status" <> 'CANCELLED'
      UNION ALL
      SELECT upper(regexp_replace(n."reference", '\\s', '', 'g')), s."file_no", s."id", 'نسخة سماح ' || cl."full_name"
        FROM "permit_copies" n
        JOIN "shipments" s ON s."id" = n."shipment_id"
        JOIN "clearers" cl ON cl."id" = n."clearer_id"
       WHERE n."reference" IS NOT NULL AND n."id" <> ${copy}
      UNION ALL
      SELECT upper(regexp_replace(ci."receipt_no", '\\s', '', 'g')), s."file_no", s."id", 'نقل ' || sp."name"
        FROM "transport_claim_items" ci
        JOIN "transport_claims" tc ON tc."id" = ci."claim_id"
        JOIN "shipments" s ON s."id" = tc."shipment_id"
        JOIN "transport_suppliers" sp ON sp."id" = tc."supplier_id"
       WHERE ci."receipt_no" IS NOT NULL AND ci."claim_id" <> ${claim}
    ) x WHERE x.no IN (${Prisma.join(keys)}) LIMIT 5`;
  if (!hits.length) return;
  const same = scope && hits.find((h) => h.shipment_id === scope.shipmentId);
  const hit = same ?? hits[0];
  if (!scope || same)
    throw new BadRequestException(
      `رقم الإيصال ${hit.no} مسجّل من قبل على ${same ? 'نفس الشحنة' : 'شحنة'} ${hit.file_no} (${hit.what})`,
    );
  if (!scope.confirmed)
    throw new ConflictException({
      code: RECEIPT_ELSEWHERE,
      message: `رقم الإيصال ${hit.no} مسجّل على شحنة أخرى ${hit.file_no} (${hit.what}). تأكد أنه إيصال مختلف ثم أكّد التسجيل`,
    });
}

/** Whether the original receipt is with the accountant, and when and by whom it came later. */
export interface ReceiptHeld {
  receiptHeld: boolean;
  receiptHeldAt: Date | null;
  receiptHeldById: number | null;
}

const HELD: ReceiptHeld = {
  receiptHeld: true,
  receiptHeldAt: null,
  receiptHeldById: null,
};

/**
 * The receipt's state after a save: `wanted` is the form's «الإيصال الأصلي معي» (left
 * out: as it was). A receipt that was awaited and is now held records who took it. A
 * line with no receipt number has nothing to wait for, unless it is said to be awaited:
 * its number is then written when the original comes.
 */
export function receiptHeld(
  wanted: boolean | undefined,
  before: ReceiptHeld | null | undefined,
  actorId: number,
  hasNumber = true,
): ReceiptHeld {
  if (!hasNumber && wanted !== false && !(before && !before.receiptHeld))
    return HELD;
  const was = before
    ? {
        receiptHeld: before.receiptHeld,
        receiptHeldAt: before.receiptHeldAt,
        receiptHeldById: before.receiptHeldById,
      }
    : HELD;
  if (wanted === undefined || wanted === was.receiptHeld) return was;
  return wanted
    ? { receiptHeld: true, receiptHeldAt: new Date(), receiptHeldById: actorId }
    : { receiptHeld: false, receiptHeldAt: null, receiptHeldById: null };
}

/** Lines rewritten on a save keep their receipt's state, matched by its number. */
export function heldByNumber(
  lines: ({ receiptNo: string | null } & ReceiptHeld)[],
) {
  return new Map(
    lines
      .filter((l) => l.receiptNo)
      .map((l) => [receiptKey(l.receiptNo), l] as const),
  );
}
