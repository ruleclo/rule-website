/**
 * Optimises a photo in the browser before upload, using only the
 * browser's own canvas (no library, no outside service).
 *
 * Every photo is optimised (longest side 3000 px, high quality), so uploads are
 * quicker and use less Cloudinary storage. If it's still over `maxBytes`, it
 * tries lower quality, then smaller sizes. Photos with see-through parts (PNG)
 * become WebP so the transparency is kept; everything else becomes JPEG.
 * Keeps the original when the new copy wouldn't be any smaller.
 */

/** Longest side kept: the shop never shows more than 2400 px wide, even zoomed in. */
const MAX_SIDE = 3000;
const QUALITIES = [0.88, 0.82, 0.76, 0.7];

function hasTransparency(ctx: CanvasRenderingContext2D, w: number, h: number) {
  // Sample a small copy: enough to spot a cut-out background.
  const step = Math.max(1, Math.floor(Math.max(w, h) / 200));
  const data = ctx.getImageData(0, 0, w, h).data;
  for (let y = 0; y < h; y += step) {
    for (let x = 0; x < w; x += step) if (data[(y * w + x) * 4 + 3] < 250) return true;
  }
  return false;
}

const toBlob = (canvas: HTMLCanvasElement, type: string, quality: number) =>
  new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));

export async function shrinkImage(file: File, maxBytes: number): Promise<File> {
  const fits = file.size <= maxBytes;
  if (file.type === "image/gif" || file.type === "image/svg+xml") {
    // Animated GIFs and drawings would be spoilt by re-encoding: upload as they are when they fit.
    if (fits) return file;
    throw new Error("GIF and SVG files can't be made smaller here. Use a JPG or PNG.");
  }

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    if (fits) return file;
    throw new Error("This browser can't open this photo to make it smaller (HEIC?). Save it as JPG and try again.");
  }

  try {
    let scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    let type = "";
    const base = file.name.replace(/\.[^.]+$/, "");

    for (let round = 0; round < 6; round++) {
      const w = Math.max(1, Math.round(bitmap.width * scale));
      const h = Math.max(1, Math.round(bitmap.height * scale));
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("This browser can't make photos smaller.");
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(bitmap, 0, 0, w, h);
      if (!type) type = file.type === "image/png" && hasTransparency(ctx, w, h) ? "image/webp" : "image/jpeg";

      for (const q of QUALITIES) {
        const blob = await toBlob(canvas, type, q);
        if (blob && blob.size <= maxBytes) {
          // Already small and well compressed: keep the original rather than re-encode it for nothing.
          if (fits && blob.size >= file.size * 0.9) return file;
          return new File([blob], `${base}.${type === "image/webp" ? "webp" : "jpg"}`, { type, lastModified: file.lastModified });
        }
      }
      scale *= 0.8; // Still too big at the lowest quality: go a size down.
    }
    if (fits) return file;
    throw new Error("Couldn't get this photo under the size limit.");
  } finally {
    bitmap.close();
  }
}
