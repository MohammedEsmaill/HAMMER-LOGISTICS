import { z } from 'zod';

/** Same rules as the API, checked before any request is sent. */
export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .min(1, 'أدخل الإيميل')
    // the staff's end with @hammerline.com, a client's portal account is its own: the API checks
    .email('الإيميل غير صحيح'),
  password: z.string().min(1, 'أدخل كلمة السر').max(128, 'كلمة السر طويلة جدًا'),
});

export type LoginForm = z.infer<typeof loginSchema>;
