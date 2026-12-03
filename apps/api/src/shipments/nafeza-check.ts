import { Direction, Shipment, ShipmentStage } from '@prisma/client';
import { shipmentKind } from './stages';
import { CustomsField, SHIPMENT_TYPES } from './types/shipment-type';

export const FIELD_LABELS: Record<CustomsField, string> = {
  certificateNo: 'رقم الشهادة',
  certificateDate: 'تاريخ الشهادة',
  declarantId: 'مقدم البيان',
  deliveryOrderDate: 'تاريخ سحب الإذن',
  arrivalDate: 'تاريخ الوصول',
  storageFreeDays: 'أيام سماح الحراسة',
  demurrageFreeDays: 'أيام سماح الغرامة',
  form46Date: 'تاريخ 46',
  storageYardId: 'ساحة التخزين',
  deliveredToPortDate: 'تاريخ تسليم الحاويات للميناء',
  examinationDate: 'تاريخ الكشف',
  inspectionDate: 'تاريخ المعاينة',
  approvalDate: 'تاريخ الاعتماد',
  paymentDate: 'تاريخ السداد',
  releaseDate: 'تاريخ الصرف',
  releaseReceivedDate: 'تاريخ استلام الإفراج',
  shippedDate: 'تاريخ الشحن',
};

/** The last stage the team records, and the date that stands for it. */
export const LAST_STAGE: Record<Direction, { stage: ShipmentStage; field: CustomsField }> = {
  IMPORT: { stage: 'CLEARED', field: 'releaseDate' },
  EXPORT: { stage: 'SHIPPED', field: 'shippedDate' },
};

/**
 * What the Nafeza tab still lacks before the last stage (تم الصرف / تم الشحن): every
 * field of the shipment type but that stage's own date; the inspection date not when
 * the shipment has no inspection.
 */
export function missingNafeza(s: Shipment): string[] {
  const last = LAST_STAGE[s.direction];
  return SHIPMENT_TYPES[shipmentKind(s.direction, s.mode)].customsFields
    .filter((f) => f !== last.field && !(f === 'inspectionDate' && s.noInspection))
    .filter((f) => {
      const v = s[f] as unknown;
      return v === null || v === undefined || (typeof v === 'string' && !v.trim());
    })
    .map((f) => FIELD_LABELS[f]);
}
