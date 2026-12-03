import type { ProductStock } from "@/types";

// Live stock from Karmify, shared by the product page, cards and checkout.

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/**
 * How many can be sold for a size/colour: `null` when stock isn't tracked (always
 * available). Leave size or colour out to count across all of them.
 */
export function stockLeft(stock: ProductStock | undefined, size?: string | null, color?: string | null): number | null {
  if (!stock) return null;
  if (stock.variants.length === 0) return stock.total;
  return stock.variants
    .filter(v => (!size || !v.size || same(v.size, size)) && (!color || !v.color || same(v.color, color)))
    .reduce((sum, v) => sum + v.quantity, 0);
}

/** True only when stock is tracked and nothing at all is left. */
export const isSoldOut = (stock: ProductStock | undefined) => stockLeft(stock) === 0;

/** "Almost sold out · only N left" shows at or below this (below 5). */
export const LOW_STOCK = 4;

/** Some left, but few enough to tell the shopper it's about to sell out. */
export const isLowStock = (left: number | null | undefined): left is number =>
  left != null && left > 0 && left <= LOW_STOCK;

/**
 * Sold out for everything the website offers: none of its sizes × colours has
 * stock (Karmify rows under other names don't count). Not tracked = available.
 */
export function soldOutOnSite(
  stock: ProductStock | undefined,
  sizes?: string[],
  colors?: { label: string }[],
): boolean {
  if (!stock) return false;
  if (stock.variants.length === 0) return stock.total <= 0;
  const sizeList: (string | null)[] = sizes?.length ? sizes : [null];
  const colorList: (string | null)[] = colors?.length ? colors.map((c) => c.label) : [null];
  return sizeList.every((size) => colorList.every((color) => (stockLeft(stock, size, color) ?? 1) <= 0));
}
