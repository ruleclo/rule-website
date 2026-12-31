/**
 * Image resizing without Vercel's Image Optimization (a small monthly allowance
 * on the free plan). Cloudinary and Unsplash resize on their own servers from
 * URL parameters; files in /public are served as they are.
 */
export default function imageLoader({ src, width, quality }: { src: string; width: number; quality?: number }) {
  const q = quality ?? 80;
  if (src.includes("res.cloudinary.com") && src.includes("/upload/")) {
    // Drop the 2400px cap from cloudinarySource(); this sets the size itself.
    const plain = src.replace("/upload/c_limit,w_2400,q_auto:good/", "/upload/");
    return plain.replace("/upload/", `/upload/f_auto,q_${q},c_limit,w_${width}/`);
  }
  if (src.includes("images.unsplash.com")) {
    const url = new URL(src);
    url.searchParams.set("w", String(width));
    url.searchParams.set("q", String(q));
    url.searchParams.set("auto", "format");
    return url.toString();
  }
  return `${src}${src.includes("?") ? "&" : "?"}w=${width}`;
}

const RESIZED = /\/upload\/f_auto,q_\d+,c_limit,w_\d+\//;

/** Undoes the resizing above for a Cloudinary photo; null for anything else. */
export function originalImage(src: string): string | null {
  return src.includes("res.cloudinary.com") && RESIZED.test(src) ? src.replace(RESIZED, "/upload/") : null;
}
