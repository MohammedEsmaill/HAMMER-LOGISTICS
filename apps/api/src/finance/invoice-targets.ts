import {
  BillingSystem,
  Currency,
  Direction,
  InvoiceType,
  Prisma,
} from '@prisma/client';

/**
 * Where a client statement line is billed. Each factory has a billing system; it decides
 * which invoices the shipment gets, and the invoice each line goes on by default (the
 * client accountant may move a line to another invoice of the same system).
 */

/** What a line is, for its default invoice. */
export type LineKind =
  /** a receipt with its number (or a transfer, a visa receipt, a permit copy) */
  | 'RECEIPT'
  /** a customs offer, or a clearer's line without a receipt number */
  | 'NO_RECEIPT'
  /** a transport line without a receipt number (the container weight …) */
  | 'TRANSPORT_NO_RECEIPT'
  /** the transport suppliers' بياتات */
  | 'DEMURRAGE';

/** The invoices of each system, in the order they are shown. */
export const SYSTEM_INVOICES: Record<BillingSystem, InvoiceType[]> = {
  NON_TAX: ['STATEMENT', 'PRICE_STATEMENT'],
  TAX: ['STATEMENT', 'CLEARANCE', 'TRUCKING', 'PRICE_STATEMENT'],
  TAX_SPECIAL: ['STATEMENT', 'CLEARANCE', 'TRUCKING'],
};

export const BILLING_SYSTEM_LABEL: Record<BillingSystem, string> = {
  NON_TAX: 'غير ضريبي',
  TAX: 'ضريبي',
  TAX_SPECIAL: 'ضريبي خاص',
};

export const INVOICE_LABEL: Record<InvoiceType, string> = {
  STATEMENT: 'STATEMENT',
  CLEARANCE: 'CLEARANCE',
  TRUCKING: 'TRUCKING',
  PRICE_STATEMENT: 'بيان سعر',
  EXTRA: 'فاتورة إضافية',
};

/** The invoices a line of this currency may go on (the others are in EGP only). */
export function targetsFor(
  system: BillingSystem,
  currency: Currency,
): InvoiceType[] {
  return currency === 'EGP' ? SYSTEM_INVOICES[system] : ['STATEMENT'];
}

export function defaultTarget(
  system: BillingSystem,
  currency: Currency,
  kind: LineKind,
): InvoiceType {
  if (currency !== 'EGP' || kind === 'RECEIPT') return 'STATEMENT';
  if (system !== 'TAX_SPECIAL') return 'PRICE_STATEMENT';
  return kind === 'NO_RECEIPT' ? 'CLEARANCE' : 'TRUCKING';
}

/** The invoice chosen for the line when the system still has it, else its default. */
export function resolveTarget(
  system: BillingSystem,
  currency: Currency,
  kind: LineKind,
  chosen: InvoiceType | null | undefined,
): InvoiceType {
  return chosen && targetsFor(system, currency).includes(chosen)
    ? chosen
    : defaultTarget(system, currency, kind);
}

/** Our own price lines (CLEARANCE, TRUCKING): their own invoice, or the بيان سعر without VAT. */
export function pricingTarget(
  system: BillingSystem,
  of: 'CLEARANCE' | 'TRUCKING',
): InvoiceType {
  return system === 'NON_TAX' ? 'PRICE_STATEMENT' : of;
}

const CLEARANCE_VAT = new Prisma.Decimal(10);
const TRUCKING_VAT = new Prisma.Decimal(14);

/**
 * The tax of an invoice: 10% CLEARANCE (the table tax), 14% TRUCKING (VAT), none on the
 * others, and none at all on an export shipment's (even for a factory billed with tax).
 */
export function vatRateOf(
  type: InvoiceType,
  direction: Direction,
): Prisma.Decimal {
  if (direction === 'EXPORT') return new Prisma.Decimal(0);
  return type === 'CLEARANCE'
    ? CLEARANCE_VAT
    : type === 'TRUCKING'
      ? TRUCKING_VAT
      : new Prisma.Decimal(0);
}
