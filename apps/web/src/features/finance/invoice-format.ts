import type { Invoice, PrintHeader } from './account-api';

/** Who took a step on the invoice: their name, the name they sign with (in Ruqaa), and when. */
export interface Signer {
  name: string;
  signature: string;
  at: string | null;
}

export type PrintableInvoice = Invoice & {
  shipment: PrintHeader;
  /** The three boxes at the foot: issued (client accountant), reviewed (general auditor), approved (accounts manager). */
  signers?: { issued: Signer | null; reviewed: Signer | null; approved: Signer | null };
};

export const printDate = (iso: string | null | undefined) =>
  iso ? new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC' }).format(new Date(iso)) : '';

export const plain = (v: string | number) => {
  const n = Number(v);
  return Number.isInteger(n) ? String(n) : n.toFixed(2);
};

export const amount = (v: string | number) =>
  new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(v));

/** "40K x 1 | 20K x 0 | LCL x 0", as on the office's invoices. */
export const containersText = (c: PrintHeader['containers']) => [`40K x ${c.HQ40}`, `20K x ${c.HQ20}`, `LCL x ${c.LCL}`];

/** A CLEARANCE line total as the office prints it: with its VAT. */
export const lineWithVat = (inv: Invoice, total: string) =>
  Number(total) + Math.round(Number(total) * Number(inv.vatRate)) / 100;

export function stampOf(inv: Invoice): { text: string; color: string } {
  if (inv.voidedAt) return { text: 'VOID', color: '#b91c1c' };
  if (inv.approvalStatus === 'APPROVED') return { text: 'APPROVED', color: '#15803d' };
  return { text: 'DRAFT', color: '#9ca3af' };
}


/**
 * Who ships and who receives, as the bill of lading has it: on an import the foreign
 * party ships to the factory; on an export the factory ships to it.
 */
export function partiesOf(s: { direction: 'IMPORT' | 'EXPORT'; consignee: string; factory: { name: string } }) {
  return s.direction === 'IMPORT' ? { shipper: s.consignee, consignee: s.factory.name } : { shipper: s.factory.name, consignee: s.consignee };
}

/** The heading of a printed invoice: INVOICE, or the STATEMENT with its number; the بيان سعر has none. */
export const invoiceTitle = (inv: Invoice) => (inv.type === 'PRICE_STATEMENT' ? '' : inv.type === 'STATEMENT' ? `STATEMENT ${inv.invoiceNo}` : 'INVOICE');
