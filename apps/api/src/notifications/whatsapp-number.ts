/**
 * An Egyptian mobile as WhatsApp knows it: 01012345678 → 201012345678. Anything else
 * (a landline, a typo) gives null, and the message names the person without a mention.
 * On its own (no imports) so the finance code can use it without pulling the alerts in.
 */
export function whatsappNumber(
  phone: string | null | undefined,
): string | null {
  const digits = (phone ?? '').replace(/\D/g, '');
  const local = digits.startsWith('20')
    ? digits.slice(2)
    : digits.replace(/^0/, '');
  return /^1[0125]\d{8}$/.test(local) ? `20${local}` : null;
}
