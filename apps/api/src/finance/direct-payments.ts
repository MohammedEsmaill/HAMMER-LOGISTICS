import { CustodyHolder } from '@prisma/client';

/** رسوم مدفوعة النافذة الموحدة: the customs duties paid on the single window. */
export const DUTY_LABEL = 'رسوم مدفوعة النافذة الموحدة';

/** Paid straight onto the shipment and closed when recorded: no settlement. */
export const isDirect = (holderType: CustodyHolder | string) =>
  holderType === 'BANK_TRANSFER' ||
  holderType === 'WAY_OUT' ||
  holderType === 'CUSTOMS_DUTY';

/** What a direct payment is called on screens, messages and its statement line. */
export const directLabel = (holderType: CustodyHolder | string) =>
  holderType === 'WAY_OUT'
    ? 'معاملة دولاري'
    : holderType === 'CUSTOMS_DUTY'
      ? DUTY_LABEL
      : 'تحويل لخط ملاحي';

/** The message when a direct payment's receipt number is left out. */
export const receiptMissing = (holderType: CustodyHolder | string) =>
  holderType === 'WAY_OUT'
    ? 'اكتب رقم الإيصال'
    : holderType === 'CUSTOMS_DUTY'
      ? 'اكتب رقم سداد النافذة'
      : 'اكتب رقم إيصال فاتورة التوكيل';
