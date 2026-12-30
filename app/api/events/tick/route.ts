import { eventsChanged } from "@/lib/catalog-server";
import { clientIp, rateLimit, tooManyRequests } from "@/lib/rate-limit";
import { syncStorefrontWithEvents } from "@/lib/storefront-refresh";

export const dynamic = "force-dynamic";

/**
 * Run every 5 minutes by the timer in cloudflare/worker.mjs (which hides this
 * address from visitors). Rebuilds the saved shop pages only when an event has
 * started or ended since they were made.
 */
export async function GET(req: Request) {
  const limit = rateLimit("events-tick", clientIp(req.headers), 10, 60_000);
  if (!limit.ok) return tooManyRequests(limit.retryAfterSeconds, "Too many requests.");
  const changed = await eventsChanged();
  await syncStorefrontWithEvents(changed);
  return Response.json({ changed: changed !== null });
}
