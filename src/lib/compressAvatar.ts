/**
 * Turns any picked photo into a small square WebP for the profile picture:
 * centre-cropped, 256 × 256 px, quality lowered step by step until it is under ~40 KB
 * (a typical face photo ends up 10–25 KB). Browsers that cannot encode WebP from a
 * canvas (Safari) fall back to a WebAssembly encoder that is only downloaded then.
 */
const SIZE = 256;
const TARGET_BYTES = 40 * 1024;
const QUALITIES = [0.72, 0.6, 0.5, 0.4, 0.3];

async function loadBitmap(file: Blob): Promise<ImageBitmap | HTMLImageElement> {
  try {
    return await createImageBitmap(file, { imageOrientation: 'from-image' } as ImageBitmapOptions);
  } catch {
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.decoding = 'async';
      img.src = url;
      await img.decode();
      return img;
    } finally {
      URL.revokeObjectURL(url);
    }
  }
}

const canvasBlob = (canvas: HTMLCanvasElement, q: number) =>
  new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', q));

export async function compressAvatar(file: File): Promise<Blob> {
  if (!file.type.startsWith('image/')) throw new Error('not-image');
  const src = await loadBitmap(file);
  const w = 'naturalWidth' in src ? src.naturalWidth : src.width;
  const h = 'naturalHeight' in src ? src.naturalHeight : src.height;
  if (!w || !h) throw new Error('bad-image');
  const side = Math.min(w, h);
  const out = Math.min(SIZE, side);
  const canvas = document.createElement('canvas');
  canvas.width = out;
  canvas.height = out;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('no-canvas');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(src as CanvasImageSource, (w - side) / 2, (h - side) / 2, side, side, 0, 0, out, out);
  if ('close' in src) src.close();

  // Native encoder first.
  const probe = await canvasBlob(canvas, QUALITIES[0]);
  if (probe && probe.type === 'image/webp') {
    let best = probe;
    for (const q of QUALITIES.slice(1)) {
      if (best.size <= TARGET_BYTES) break;
      const b = await canvasBlob(canvas, q);
      if (b && b.type === 'image/webp' && b.size < best.size) best = b;
    }
    return best;
  }

  // Fallback: WebAssembly WebP encoder (lazy-loaded).
  const { encode } = await import('@jsquash/webp');
  const data = ctx.getImageData(0, 0, out, out);
  let best: ArrayBuffer | null = null;
  for (const q of QUALITIES) {
    const buf = await encode(data, { quality: Math.round(q * 100) });
    if (!best || buf.byteLength < best.byteLength) best = buf;
    if (buf.byteLength <= TARGET_BYTES) break;
  }
  return new Blob([best!], { type: 'image/webp' });
}
