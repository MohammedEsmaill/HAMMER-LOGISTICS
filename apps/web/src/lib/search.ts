/** The Arabic letter forms people type either way: أ إ آ ٱ → ا, ى → ي, ة → ه; case ignored. */
export const foldText = (text: string) =>
  text
    .trim()
    .toLowerCase()
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه');

/** Whether the text holds what was typed (احمد finds أحمد, شركه finds شركة). */
export const matchesText = (text: string | null | undefined, typed: string) => !typed.trim() || foldText(text ?? '').includes(foldText(typed));
