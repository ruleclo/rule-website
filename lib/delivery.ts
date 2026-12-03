import "server-only";

import type { Brand } from "@/types";
import { getCatalog } from "@/lib/catalog-server";
import { qualifiesForFreeShipping } from "@/lib/currency";
import { PIECE_WEIGHT_KG, type DeliveryQuote } from "@/lib/shipping";
import { findArea, getDeliveryCharge, type UpayaArea } from "@/lib/upaya";

export type ResolvedDelivery = DeliveryQuote & { area: UpayaArea | null };

/** The chargeable weight for a parcel, in the half-kilo steps prices are cached by. */
const parcelWeight = (pieces: number) => Math.max(0.5, Math.ceil(pieces * PIECE_WEIGHT_KG * 2) / 2);

/**
 * What delivery costs for this order. Only Originals is priced by Upaya, and any
 * failure falls back to confirming the charge on WhatsApp, so a courier problem
 * never stops a customer from ordering.
 */
export async function quoteDelivery({
  brand,
  subtotal,
  pieces,
  areaId,
}: {
  brand: Brand;
  subtotal: number;
  pieces: number;
  areaId: unknown;
}): Promise<ResolvedDelivery> {
  if (brand !== "originals") return { status: "unavailable", charge: 0, area: null };

  let area: UpayaArea | null = null;
  try {
    area = typeof areaId === "number" && Number.isInteger(areaId) ? await findArea(areaId) : null;
  } catch (err) {
    console.warn("[delivery] delivery areas unavailable:", err instanceof Error ? err.message : err);
  }

  if (qualifiesForFreeShipping(subtotal)) return { status: "free", charge: 0, area };
  if (!area) return { status: "unavailable", charge: 0, area: null };

  const charge = await getDeliveryCharge(area.locationId, parcelWeight(pieces));
  return charge === null ? { status: "unavailable", charge: 0, area } : { status: "priced", charge, area };
}

/** Totals a cart at catalogue prices, or null if any line isn't valid. */
export async function totalCart(brand: Brand, items: unknown) {
  if (!Array.isArray(items) || items.length === 0 || items.length > 100) return null;
  const catalog = await getCatalog();
  let subtotal = 0;
  let pieces = 0;
  for (const line of items as { productSlug?: unknown; quantity?: unknown }[]) {
    const product = typeof line?.productSlug === "string" ? catalog.getProduct(brand, line.productSlug) : undefined;
    const quantity = line?.quantity;
    if (!product || typeof quantity !== "number" || !Number.isInteger(quantity) || quantity < 1 || quantity > 99) return null;
    subtotal += product.price * quantity;
    pieces += quantity;
  }
  return { subtotal, pieces };
}
