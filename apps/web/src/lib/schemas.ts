import { z } from 'zod';

/** Client-side copies of the API's rules, so mistakes are caught before any request. */

export const companyEmail = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, 'أدخل الإيميل')
  .email('الإيميل غير صحيح')
  .refine((v) => v.endsWith('@hammerline.com'), 'يجب أن ينتهي الإيميل بـ @hammerline.com');

export const strongPassword = z
  .string()
  .min(8, 'كلمة السر 8 أحرف على الأقل')
  .max(128, 'كلمة السر طويلة جدًا')
  .refine((v) => /[A-Za-z]/.test(v) && /[0-9]/.test(v), 'يجب أن تحتوي على حروف وأرقام');

export const nationalId = z
  .string()
  .trim()
  .regex(/^[0-9]{14}$/, 'يجب أن يتكون الرقم القومي من 14 رقماً');

export const egyptMobile = z
  .string()
  .trim()
  .regex(/^01[0125][0-9]{8}$/, 'رقم هاتف محمول مصري من 11 رقماً يبدأ بـ 010 أو 011 أو 012 أو 015');

export const taxNumber = z
  .string()
  .trim()
  .regex(/^[0-9]{9}$/, 'يجب أن يتكون الرقم الضريبي من 9 أرقام');

const emptyToUndefined = (v: unknown) => (v === '' || v === null ? undefined : v);

/** A required money amount typed in a number field (an empty field is an error, not 0). */
export const money = z.preprocess(
  emptyToUndefined,
  z.coerce
    .number({ required_error: 'أدخل المبلغ', invalid_type_error: 'أدخل رقماً' })
    .min(0, 'لا يمكن أن يكون سالباً')
    .refine((v) => Math.abs(v * 100 - Math.round(v * 100)) < 1e-6, 'رقمان عشريان كحد أقصى'),
);

export const requiredId = z.coerce
  .number({ invalid_type_error: 'اختر من القائمة' })
  .int()
  .min(1, 'اختر من القائمة');

export const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `${max} حرفاً كحد أقصى`)
    .optional()
    .transform((v) => (v ? v : undefined));
