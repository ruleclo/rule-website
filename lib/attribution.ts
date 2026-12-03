// Where a visitor came from (an ad, Instagram, Google…), remembered in the
// browser for 30 days and sent with their order, so Karmify can show which
// orders an ad brought in. The latest non-direct visit wins: someone who comes
// back by typing the address keeps the source that brought them first.

export type VisitSource = {
  source: string;
  medium?: string;
  campaign?: string;
  content?: string;
  /** The page they landed on, e.g. "/product/dual-tone-hoodie". */
  landing?: string;
  /** When they arrived (ISO date). */
  at?: string;
};

const KEY = "karmalu-visit-source";
const MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;
const clip = (v: string | null | undefined, n = 80) => (v ?? "").trim().slice(0, n) || undefined;

/** Well-known sites by the start of their host name. */
function fromReferrer(host: string): { source: string; medium: string } {
  if (/(^|\.)instagram\.com$/.test(host)) return { source: "instagram", medium: "social" };
  if (/(^|\.)(facebook|fb)\.com$/.test(host) || host === "fb.me") return { source: "facebook", medium: "social" };
  if (/(^|\.)tiktok\.com$/.test(host)) return { source: "tiktok", medium: "social" };
  if (/(^|\.)google\./.test(host)) return { source: "google", medium: "search" };
  if (/(^|\.)bing\.com$/.test(host)) return { source: "bing", medium: "search" };
  return { source: host.replace(/^www\./, ""), medium: "referral" };
}

/** Reads this page view's source (UTM tags, an ad click id, or the referring site) and remembers it. */
export function captureVisitSource() {
  try {
    const params = new URLSearchParams(window.location.search);
    let found: VisitSource | null = null;
    const utmSource = clip(params.get("utm_source"));
    if (utmSource) {
      found = {
        source: utmSource.toLowerCase(),
        medium: clip(params.get("utm_medium"))?.toLowerCase(),
        campaign: clip(params.get("utm_campaign")),
        content: clip(params.get("utm_content")),
      };
    } else {
      const ref = document.referrer ? new URL(document.referrer) : null;
      const external = ref && ref.hostname !== window.location.hostname ? ref.hostname : null;
      if (params.get("fbclid")) {
        // A click from Facebook or Instagram (ads and posts both add this).
        found = external ? fromReferrer(external) : { source: "facebook", medium: "social" };
      } else if (external) {
        found = fromReferrer(external);
      }
    }
    if (!found) return; // Direct visit: keep what brought them before.
    found.landing = clip(window.location.pathname, 120);
    found.at = new Date().toISOString();
    localStorage.setItem(KEY, JSON.stringify(found));
  } catch {
    // Storage blocked (private mode): nothing to remember.
  }
}

/** The remembered source, or null when none or older than 30 days. */
export function readVisitSource(): VisitSource | null {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "null") as VisitSource | null;
    if (!saved?.source) return null;
    if (saved.at && Date.now() - new Date(saved.at).getTime() > MAX_AGE_MS) return null;
    return saved;
  } catch {
    return null;
  }
}
