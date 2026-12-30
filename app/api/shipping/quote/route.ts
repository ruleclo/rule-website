import { NextResponse } from "next/server";
import { quoteDelivery, totalCart } from "@/lib/delivery";
import { getCheckoutPricing } from "@/lib/catalog-server";
import type { DeliveryQuote } from "@/lib/shipping";
import { clientIp, rateLimit, tooManyRequests } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

/** The delivery charge for a cart and area, priced from the catalogue on the server. */
export async function POST(req: Request) {
  const limit = rateLimit("shipping-quote", clientIp(req.headers), 60, 60_000);
  if (!limit.ok) return tooManyRequests(limit.retryAfterSeconds, "Too many requests. Please wait a moment.");

  const body = (await req.json().catch(() => null)) as { brand?: unknown; areaId?: unknown; items?: unknown } | null;
  const brand = body?.brand;
  if (brand !== "originals") {
    return NextResponse.json({ error: "Invalid brand." }, { status: 422 });
  }

  const pricing = await getCheckoutPricing(brand);
  const cart = totalCart(brand, body?.items, pricing);
  if (!cart) return NextResponse.json({ error: "Invalid cart." }, { status: 422 });

  const { status, charge } = await quoteDelivery({
    brand,
    ...cart,
    areaId: body?.areaId,
    freeDeliveryMin: pricing.offers.freeDeliveryMin,
  });
  return NextResponse.json({ status, charge } satisfies DeliveryQuote);
}
