import "server-only";

/**
 * Counts requests per visitor in fixed time windows, in this server's memory.
 * Vercel's firewall rule (owner setup) is the main flood defence; this backs it
 * up on the routes that create data, cost money or check passwords, and it also
 * works in local builds. Each server instance counts separately, so limits are
 * set loosely enough for many customers sharing one mobile-network address.
 */
type Window = { start: number; count: number };

const buckets = new Map<string, Map<string, Window>>();
const MAX_KEYS = 10_000;

export function rateLimit(bucket: string, key: string, limit: number, windowMs: number) {
  let hits = buckets.get(bucket);
  if (!hits) buckets.set(bucket, (hits = new Map()));

  const now = Date.now();
  let window = hits.get(key);
  if (!window || now - window.start >= windowMs) {
    if (hits.size >= MAX_KEYS) prune(hits, now, windowMs);
    window = { start: now, count: 0 };
    hits.set(key, window);
  }
  window.count += 1;
  return {
    ok: window.count <= limit,
    retryAfterSeconds: Math.max(1, Math.ceil((window.start + windowMs - now) / 1000)),
  };
}

function prune(hits: Map<string, Window>, now: number, windowMs: number) {
  for (const [key, window] of hits) if (now - window.start >= windowMs) hits.delete(key);
  // A flood of distinct addresses: start again rather than grow without limit.
  if (hits.size >= MAX_KEYS) hits.clear();
}

/** The visitor's address. Cloudflare sets cf-connecting-ip itself, so a visitor can't fake it. */
export function clientIp(headers: Headers) {
  const ip = headers.get("cf-connecting-ip") || headers.get("x-real-ip") || headers.get("x-forwarded-for")?.split(",")[0];
  return (ip?.trim() || "unknown").slice(0, 64);
}

export function tooManyRequests(retryAfterSeconds: number, error: string) {
  return Response.json(
    { error },
    { status: 429, headers: { "Retry-After": String(retryAfterSeconds) } },
  );
}
