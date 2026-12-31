import type { Product } from "@/types";
import { discountPercent, priceAfterDiscount } from "@/lib/pricing";
import { applyEventPrices, eventPrice, type ShopEvent } from "@/lib/events";

/** One product that is cheaper on the website right now, as Rulify's till gets it. */
export type TillDiscount = {
  rulifyProductId: string | null;
  slug: string;
  name: string;
  /** Whole % off, or null when the saving isn't a whole % (then use fullPrice - price). */
  percent: number | null;
  fullPrice: number;
  price: number;
  /** When the event behind this price ends; null for a sale price set on the product itself. */
  endsAt: string | null;
};

type TillProduct = Pick<Product, "id" | "rulifyProductId" | "slug" | "name" | "price" | "oldPrice" | "categorySlug" | "tags">;

/**
 * Today's website discounts for Rulify's till, so the counter charges what the
 * website does. Quantity deals aren't included: they depend on the whole bag.
 */
export function tillDiscounts(products: TillProduct[], events: Pick<ShopEvent, "settings" | "ends_at">[]): TillDiscount[] {
  return applyEventPrices(products, events).flatMap((p, i) => {
    if (!p.oldPrice || p.oldPrice <= p.price) return [];
    const normal = products[i];
    // Events that give this price: it lasts until the last of them ends.
    const ends = p.price < normal.price ? events.filter((e) => eventPrice(e.settings, normal) === p.price).map((e) => e.ends_at) : [];
    const percent = discountPercent(p.price, p.oldPrice);
    return [
      {
        rulifyProductId: p.rulifyProductId ?? null,
        slug: p.slug,
        name: p.name,
        percent: priceAfterDiscount(p.oldPrice, percent) === p.price ? percent : null,
        fullPrice: p.oldPrice,
        price: p.price,
        endsAt: ends.length ? ends.reduce((a, b) => (Date.parse(a) > Date.parse(b) ? a : b)) : null,
      },
    ];
  });
}
