/**
 * Shared `next/image` presets so every product/banner image across the
 * site requests consistent breakpoints, quality and caching behavior.
 */

export const IMAGE_QUALITY = {
  card: 85,
  detail: 90,
  banner: 85,
} as const;

/** Product/category card in a grid — roughly 300px mobile, 500px tablet, 700px desktop. */
export const CARD_SIZES =
  "(max-width: 768px) 50vw, (max-width: 1200px) 33vw, 25vw";

/** Full-bleed hero / collection banner — always viewport width. */
export const BANNER_SIZES = "100vw";

/** Product detail main image — roughly half the viewport on large screens, full width below. */
export const DETAIL_SIZES =
  "(max-width: 768px) 100vw, (max-width: 1280px) 55vw, 640px";

/** Small thumbnail rail (product gallery, cart line items). */
export const THUMB_SIZES = "72px";

/** Originals product stage photo — ~45vw beside the info columns on desktop, full width below. */
export const ORIGINALS_STAGE_SIZES = "(min-width: 1024px) 45vw, 100vw";

/**
 * Cloudinary keeps the full camera files (often 8 MB+), and the image
 * optimizer downloads the source again for every new size it makes. Point it
 * at a CDN-cached copy capped at 2400px instead: the final images are the same,
 * but first-time loads are ~5x faster. Only plain `…/image/upload/v123/…`
 * URLs are rewritten; anything else is returned unchanged.
 */
const CLOUDINARY_UPLOAD = /^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(v\d+\/)/;

export function cloudinarySource(src: string): string {
  return src.replace(CLOUDINARY_UPLOAD, "$1c_limit,w_2400,q_auto:good/$2");
}
