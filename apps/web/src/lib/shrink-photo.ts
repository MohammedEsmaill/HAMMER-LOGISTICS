/** A photo's long side at most: an A4 page at 200 dots per inch (the same as the server). */
const MAX_SIDE = 2339;
/** JPEG quality: no difference to see on a paper document (the same as the server). */
const QUALITY = 0.8;

const isPhoto = (f: File) => /^image\/(jpeg|png)$/.test(f.type) || /\.(jpe?g|png)$/i.test(f.name);

/**
 * A phone's photo made print-sized before it is sent: the same size and quality the
 * server keeps, so a 3 MB photo leaves this computer as well under 1 MB. A PDF, or a
 * photo this saves nothing on (or cannot read), is sent as it is.
 */
export async function shrinkPhoto(file: File): Promise<File> {
  if (!isPhoto(file) || typeof createImageBitmap !== 'function') return file;
  try {
    // turned as the camera held it
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const w = Math.max(1, Math.round(bitmap.width * scale));
    const h = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;
    // a PNG's clear parts on white, as on paper
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(bitmap, 0, 0, w, h);
    bitmap.close();
    const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, 'image/jpeg', QUALITY));
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.(jpe?g|png)$/i, '') + '.jpg', { type: 'image/jpeg' });
  } catch {
    return file;
  }
}

/** Runs the jobs, at most `limit` at a time, each as soon as a place frees. */
export async function inParallel<T>(items: T[], limit: number, run: (item: T) => Promise<void>) {
  let next = 0;
  const lane = async () => {
    while (next < items.length) await run(items[next++]);
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, lane));
}
