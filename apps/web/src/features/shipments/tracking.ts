import type { LookupRow } from '../lookups/api';

/**
 * The line that owns a container, from its owner code (the first four letters). A
 * forwarder's shipment is still tracked on the line that carries the box.
 */
const OWNER_CODES: Record<string, string> = {
  MSCU: 'MSC', MEDU: 'MSC', MSDU: 'MSC', MSMU: 'MSC',
  MAEU: 'MAERSK', MSKU: 'MAERSK', MRKU: 'MAERSK', MRSU: 'MAERSK', SUDU: 'MAERSK', MSWU: 'MAERSK',
  CMAU: 'CMA CGM', CGMU: 'CMA CGM', ECMU: 'CMA CGM', APHU: 'CMA CGM', APZU: 'CMA CGM',
  HLCU: 'HAPAG-LLOYD', HLXU: 'HAPAG-LLOYD', HLBU: 'HAPAG-LLOYD', UACU: 'HAPAG-LLOYD',
  COSU: 'COSCO', CBHU: 'COSCO', CSNU: 'COSCO', CCLU: 'COSCO',
  OOLU: 'OOCL', OOCU: 'OOCL',
  EGHU: 'EVERGREEN', EISU: 'EVERGREEN', EMCU: 'EVERGREEN', EGSU: 'EVERGREEN',
  ONEU: 'ONE', NYKU: 'ONE', MOLU: 'ONE', KKFU: 'ONE',
  WHLU: 'WAN HAI', WHSU: 'WAN HAI',
  YMLU: 'YANG MING', YMMU: 'YANG MING',
  PCIU: 'PIL',
  ARKU: 'ARKAS',
  TRKU: 'TURKON',
  MKLU: 'MEDKON',
  ZIMU: 'ZIM',
  HDMU: 'HMM',
};

/** Leasing companies' boxes: no line to guess from the number. */
const LESSOR_CODES = new Set([
  'TGHU', 'TCLU', 'TCNU', 'TEMU', 'TGBU', 'TTNU', 'TRHU', 'TRLU', 'TRIU', 'SEGU', 'GESU', 'CAIU', 'CRSU',
  'FCIU', 'FSCU', 'BMOU', 'DFSU', 'IPXU', 'INKU', 'UETU', 'XINU', 'CXDU', 'GLDU', 'TLLU', 'BSIU', 'FBIU',
]);

const squash = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, '');

/** Who owns a box, by its owner code: a line's name, «lessor», or nothing known. */
export function ownerOf(containerNo: string | null): { line: string } | { lessor: true } | null {
  if (!containerNo) return null;
  const code = squash(containerNo).slice(0, 4);
  if (LESSOR_CODES.has(code)) return { lessor: true };
  const line = OWNER_CODES[code];
  return line ? { line } : null;
}

type Line = { id: number; name: string; trackingUrl?: string | null; isForwarder?: boolean };

/**
 * The line a shipment is tracked on: the carrying line named for a forwarder's bill,
 * else the bill's own line, unless that is a forwarder. The boxes' owner codes never
 * decide it: lines share boxes, and leasing companies own many.
 */
export function trackingLine(shipment: { carrier: Line | null; trackingCarrier?: Line | null }) {
  if (shipment.trackingCarrier) return shipment.trackingCarrier;
  if (shipment.carrier && !shipment.carrier.isForwarder) return shipment.carrier;
  return null;
}

/** A forwarder's shipment with no carrying line named yet: the line its boxes belong to, to confirm. */
export function suggestedLine(containerNos: (string | null)[], carriers: LookupRow[]) {
  const owners = new Set(
    containerNos.map((n) => ownerOf(n)).flatMap((o) => (o && 'line' in o ? [o.line] : [])),
  );
  if (owners.size !== 1) return null;
  const [name] = owners;
  return carriers.find((c) => squash(c.name) === squash(name!) && !c.isForwarder) ?? null;
}

/** The tracking page with the number in it; a page without {no} opens as it is. */
export const trackingLink = (template: string, no: string) => template.replace(/\{no\}/g, encodeURIComponent(squash(no)));

/** «تأخّر 3 أيام» / «تقدّم يوماً»: the last change of the ETA, in days. */
export function etaShift(eta: string | null, previous: string | null | undefined) {
  if (!eta || !previous) return null;
  const days = Math.round((Date.parse(eta.slice(0, 10)) - Date.parse(previous.slice(0, 10))) / 86_400_000);
  if (!days) return null;
  const n = Math.abs(days);
  const unit = n === 1 ? 'يوماً' : n === 2 ? 'يومين' : n <= 10 ? `${n} أيام` : `${n} يوم`;
  return { late: days > 0, days: n, text: `${days > 0 ? 'تأخّر' : 'تقدّم'} ${unit}` };
}
