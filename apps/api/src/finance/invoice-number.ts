/**
 * The tax serial typed on an invoice (SI1001), not the long id the portal gives back:
 * null when there is none.
 */
export const typedSerial = (i: {
  taxSerial?: string | null;
  etaUuid?: string | null;
}) =>
  i.taxSerial &&
  i.taxSerial !== i.etaUuid &&
  !/^[A-Z0-9]{20,}$/.test(i.taxSerial)
    ? i.taxSerial
    : null;

/** The number an invoice shows: its tax serial once it has one, else its own number. */
export const shownInvoiceNo = (i: {
  invoiceNo: string;
  taxSerial?: string | null;
  etaUuid?: string | null;
}) => typedSerial(i) ?? i.invoiceNo;
