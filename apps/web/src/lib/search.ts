/** Arabic-Indic (٠-٩) and Persian (۰-۹) digits as 0-9: an Arabic keyboard types them. */
export const westernDigits = (text: string) =>
  text.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660)).replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));

/** The Arabic letter forms people type either way: أ إ آ ٱ → ا, ى ی → ي, ة → ه, ک → ك; Arabic digits as 0-9; case ignored. */
export const foldText = (text: string) =>
  westernDigits(text)
    .trim()
    .toLowerCase()
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/[ىی]/g, 'ي')
    .replace(/ک/g, 'ك')
    .replace(/ة/g, 'ه');

/** Whether the text holds what was typed (احمد finds أحمد, شركه finds شركة). */
export const matchesText = (text: string | null | undefined, typed: string) => !typed.trim() || foldText(text ?? '').includes(foldText(typed));

/**
 * Whether any of the texts holds what was typed: the words with the Arabic letter forms
 * folded, or a code with its spaces and dashes left out (HL26 0031 finds HL26-0031).
 */
export const matchesAny = (texts: (string | number | null | undefined)[], typed: string) => {
  const q = foldText(typed);
  if (!q) return true;
  const code = q.replace(/[\s-]/g, '');
  return texts.some((t) => {
    const f = foldText(String(t ?? ''));
    return f.includes(q) || (!!code && f.replace(/[\s-]/g, '').includes(code));
  });
};
