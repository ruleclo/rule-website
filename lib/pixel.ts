// Meta (Facebook/Instagram) Pixel: tells Ads Manager what ad visitors do on the
// shop. Uses the Karmalu Business pixel below (NEXT_PUBLIC_META_PIXEL_ID overrides it).

type Fbq = ((...args: unknown[]) => void) & { callMethod?: (...a: unknown[]) => void; queue: unknown[][]; loaded: boolean; version: string; push: unknown };
declare global {
  interface Window { fbq?: Fbq; _fbq?: Fbq }
}

/** Karmalu Business → Datasets & pixels. Public by nature (every visitor sees it); an env var can override it. */
export const PIXEL_ID = process.env.NEXT_PUBLIC_META_PIXEL_ID?.trim() || "1152206474068184";

/**
 * Meta doesn't take Nepali rupees as a currency, so values are sent in US
 * dollars at this rate (roughly right is enough to compare ads by return).
 */
const NPR_PER_USD = 137;
export const toUsd = (npr: number) => Math.round((npr / NPR_PER_USD) * 100) / 100;

/**
 * The live shop's address (and its www.). Only visits there are sent: a local
 * dev server, a test build or a Vercel preview link would otherwise report
 * fake visits, checkouts and purchases to Ads Manager, which tunes the ads on them.
 */
const LIVE_HOST = (() => {
  try {
    return new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://karmaluoriginals.com").hostname;
  } catch {
    return "karmaluoriginals.com";
  }
})();
const onLiveSite = () => location.hostname === LIVE_HOST || location.hostname.endsWith(`.${LIVE_HOST}`);

/** Loads the Pixel once (Meta's standard snippet, written out), on the live shop only. */
export function loadPixel() {
  if (!PIXEL_ID || typeof window === "undefined" || window.fbq || !onLiveSite()) return;
  const fbq = function (...args: unknown[]) {
    if (fbq.callMethod) fbq.callMethod(...args);
    else fbq.queue.push(args);
  } as Fbq;
  fbq.push = fbq;
  fbq.loaded = true;
  fbq.version = "2.0";
  fbq.queue = [];
  window.fbq = fbq;
  window._fbq = fbq;
  const script = document.createElement("script");
  script.async = true;
  script.src = "https://connect.facebook.net/en_US/fbevents.js";
  document.head.appendChild(script);
  fbq("init", PIXEL_ID);
}

/** Sends a standard event (PageView, ViewContent, AddToCart, InitiateCheckout, Purchase). */
export function track(event: string, params?: Record<string, unknown>, eventId?: string) {
  if (!PIXEL_ID || typeof window === "undefined" || !window.fbq) return;
  try {
    if (eventId) window.fbq("track", event, params ?? {}, { eventID: eventId });
    else if (params) window.fbq("track", event, params);
    else window.fbq("track", event);
  } catch {
    // Never let tracking break the shop.
  }
}
