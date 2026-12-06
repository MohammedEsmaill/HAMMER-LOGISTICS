import '@fontsource/aref-ruqaa-ink/700.css';
import '@fontsource/aref-ruqaa/700.css';

/** The signatures on the invoices: a name written in Ruqaa with ink (the plain Ruqaa where the ink colours do not show). */
export const SIGNATURE_FONT = "'Aref Ruqaa Ink', 'Aref Ruqaa', serif";
/** A deep blue-black, like a good pen. */
export const SIGNATURE_INK = '#121c3e';

/** Smaller type for a longer name, so it stays inside its box. */
export const signatureSize = (text: string, base = 26) => Math.max(14, Math.min(base, Math.round(base * (14 / Math.max(14, text.length)))));

/**
 * The signature as a PNG (for the Excel file, which cannot carry the font): the name in
 * Ruqaa, slightly slanted, on a transparent background. With `box` (its width / height)
 * the picture takes that shape and the name sits in its middle, at most 80% of its width,
 * so a picture stretched over the whole box keeps the name centred and undistorted.
 */
export async function signatureImage(text: string, box?: number): Promise<{ url: string; width: number; height: number }> {
  const size = 64;
  await document.fonts.load(`700 ${size}px 'Aref Ruqaa Ink'`, text).catch(() => undefined);
  await document.fonts.load(`700 ${size}px 'Aref Ruqaa'`, text).catch(() => undefined);
  const measure = document.createElement('canvas').getContext('2d')!;
  measure.font = `700 ${size}px ${SIGNATURE_FONT}`;
  const textWidth = Math.ceil(measure.measureText(text).width);
  const canvas = document.createElement('canvas');
  // the name's own size, or the box's shape around it: the name no wider than 80% of the
  // box and no taller than about 3/4 of it
  const height = size * 2;
  canvas.height = height;
  canvas.width = box ? Math.round(height * box) : textWidth + 40;
  const scale = box ? Math.min(1, (canvas.width * 0.8) / textWidth) : 1;
  const ctx = canvas.getContext('2d')!;
  ctx.translate(canvas.width / 2, height / 2);
  ctx.rotate((-4 * Math.PI) / 180);
  ctx.font = `700 ${Math.floor(size * scale)}px ${SIGNATURE_FONT}`;
  ctx.fillStyle = SIGNATURE_INK;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.direction = 'rtl';
  ctx.fillText(text, 0, 0);
  return { url: canvas.toDataURL('image/png'), width: canvas.width, height: canvas.height };
}
