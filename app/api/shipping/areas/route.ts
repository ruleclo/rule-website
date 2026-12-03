import { NextResponse } from "next/server";
import { searchAreas, suggestAreas } from "@/lib/upaya";
import { clientIp, rateLimit, tooManyRequests } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

/** `?q=` searches Upaya's delivery areas; `?near=` suggests some from a typed address. */
export async function GET(req: Request) {
  // Typing an area searches as you type, so this allows plenty.
  const limit = rateLimit("shipping-areas", clientIp(req.headers), 120, 60_000);
  if (!limit.ok) return tooManyRequests(limit.retryAfterSeconds, "Too many searches. Please wait a moment.");

  const { searchParams } = new URL(req.url);
  const query = (searchParams.get("q") ?? "").slice(0, 80);
  const near = (searchParams.get("near") ?? "").slice(0, 300);

  try {
    const areas = query.trim() ? await searchAreas(query) : await suggestAreas(near);
    return NextResponse.json({ areas });
  } catch (err) {
    console.warn("[shipping] delivery areas unavailable:", err instanceof Error ? err.message : err);
    return NextResponse.json({ areas: [], unavailable: true });
  }
}
