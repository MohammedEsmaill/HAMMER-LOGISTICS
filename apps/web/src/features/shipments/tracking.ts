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

const squash = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, '');

/** The line to track a container on: its owner code first, else the shipment's line. */
export function lineFor(containerNo: string | null, shipmentCarrier: { name: string; trackingUrl?: string | null } | null, carriers: LookupRow[]) {
  const owner = containerNo ? OWNER_CODES[squash(containerNo).slice(0, 4)] : undefined;
  if (owner) {
    const found = carriers.find((c) => squash(c.name) === squash(owner));
    if (found) return { name: found.name, url: found.trackingUrl ?? null };
    return { name: owner, url: null };
  }
  return shipmentCarrier ? { name: shipmentCarrier.name, url: shipmentCarrier.trackingUrl ?? null } : null;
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
