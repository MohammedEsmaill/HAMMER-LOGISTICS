import { isValidContainerNumber } from '../container-number';
import { CreateShipmentDto } from '../dto/create-shipment.dto';
import { ShipmentTypeRules } from './shipment-type';

const FIELD_LABELS: Partial<Record<keyof CreateShipmentDto, string>> = {
  customsRegime: 'نوع الشحنة (نهائي / سماح مؤقت)',
  carrierId: 'الخط الملاحي / شركة الطيران',
  loadingPortId: 'ميناء الشحن',
  dischargePortId: 'ميناء الوصول',
  freeZoneId: 'المنفذ الجمركي للمنطقة الحرة',
  referenceNumber: 'الرقم التعريفي',
  hblNumber: 'HB/L',
  mblNumber: 'MB/L',
  voyageNo: 'رقم الرحلة',
  bookingNo: 'رقم الحجز',
  loadType: 'FCL / LCL',
  containers: 'الحاويات',
  totalWeight: 'الوزن الكلي',
  packagesCount: 'عدد الطرود',
};

/**
 * Checks which fields the shipment type needs and which it does not use.
 * Pure: only looks at the request. Returns Arabic messages, empty when valid.
 */
export function checkFields(
  rules: ShipmentTypeRules,
  dto: CreateShipmentDto,
): string[] {
  const errors: string[] = [];
  const need = (field: keyof CreateShipmentDto, needed: boolean) => {
    const present = dto[field] !== undefined;
    if (needed && !present) {
      errors.push(`${FIELD_LABELS[field]} مطلوب في ${rules.label}`);
    }
    if (!needed && present) {
      errors.push(`${FIELD_LABELS[field]} غير مستخدم في ${rules.label}`);
    }
  };

  need('customsRegime', rules.customsRegime);
  need('carrierId', rules.carrierKind !== null);
  need('loadingPortId', rules.route !== null);
  need('dischargePortId', rules.route !== null);
  need('freeZoneId', rules.freeZone);
  need('referenceNumber', rules.reference !== null);
  // an export's packages (and an air export's weight) come before its delivery to the port
  if (rules.direction !== 'EXPORT') need('packagesCount', true);
  // voyage and booking numbers are optional; only where the type has them
  if (!rules.voyageAndBooking) {
    need('voyageNo', false);
    need('bookingNo', false);
  }
  if (rules.masterBill === 'required') need('mblNumber', true);
  if (rules.masterBill === 'none') {
    need('mblNumber', false);
    need('hblNumber', false);
  }
  // extra bills: none where the type has no bills; never one number twice
  const extras = (dto.extraBills ?? []).map((b) => b.number);
  if (extras.length && rules.masterBill === 'none')
    errors.push(`البوالص الإضافية غير مستخدمة في ${rules.label}`);
  // (HB/L and MB/L may be the same number: one bill straight from the line)
  const all = [
    ...new Set([dto.hblNumber, dto.mblNumber].filter(Boolean)),
    ...extras,
  ];
  if (new Set(all).size !== all.length)
    errors.push('رقم بوليصة مكرر على نفس الشحنة');
  if (dto.hblNumber && !dto.mblNumber && rules.masterBill !== 'none') {
    errors.push('إذا وُجد HB/L فيجب أن يوجد MB/L');
  }

  if (rules.containers) {
    need('loadType', true);
    errors.push(...checkContainers(dto, !!rules.containersLater));
  } else {
    need('loadType', false);
    need('containers', false);
    if (rules.direction !== 'EXPORT') need('totalWeight', true);
  }
  return errors;
}

/**
 * later: a sea export, whose containers come later: none yet, or without their numbers
 * and weights (they are completed before «تم تسليم الحاويات للميناء»).
 */
function checkContainers(dto: CreateShipmentDto, later: boolean): string[] {
  const containers = dto.containers ?? [];
  if (containers.length === 0)
    return later ? [] : ['أضف حاوية واحدة على الأقل'];
  const errors: string[] = [];
  if (!later && containers.some((c) => c.weight === undefined))
    errors.push('وزن الحاوية مطلوب');

  if (dto.loadType === 'LCL') {
    if (containers.length !== 1) errors.push('شحنة LCL لها حاوية واحدة فقط');
    if (containers.some((c) => c.type !== 'LCL')) {
      errors.push('يجب أن يكون نوع الحاوية في LCL هو LCL');
    }
  }
  if (dto.loadType === 'FCL') {
    if (containers.some((c) => c.type === 'LCL')) {
      errors.push('يجب أن يكون نوع الحاوية في FCL هو 20HQ أو 40HQ');
    }
    if (!later && containers.some((c) => !c.containerNo)) {
      errors.push('رقم الحاوية مطلوب في FCL');
    }
  }
  containers.forEach((c, i) => {
    if (c.containerNo && !isValidContainerNumber(c.containerNo)) {
      errors.push(`رقم الحاوية ${i + 1} (${c.containerNo}) غير صحيح`);
    }
  });
  const numbers = containers.map((c) => c.containerNo).filter(Boolean);
  if (new Set(numbers).size !== numbers.length) {
    errors.push('يوجد رقم حاوية متكرر في الشحنة نفسها');
  }
  return errors;
}
