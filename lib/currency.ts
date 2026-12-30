/**
 * Currency formatting for RULE (Nepal — Nepalese Rupees).
 *
 * All catalog prices are stored as plain NPR numbers. Render them through
 * `formatNpr` so the whole site shows a single, consistent currency:
 *   1250  -> "NPR 1,250"
 *   100   -> "NPR 100"
 *   5000  -> "NPR 5,000"
 */
export function formatNpr(amount: number): string {
  const rounded = Math.round(amount);
  return `NPR ${rounded.toLocaleString("en-IN")}`;
}

/** Order subtotal that unlocks free shipping (NPR). */
export const FREE_SHIPPING_THRESHOLD = 5000;

/** How much more the customer must spend to earn free shipping (>= 0). */
export function amountToFreeShipping(subtotal: number, threshold = FREE_SHIPPING_THRESHOLD): number {
  return Math.max(0, threshold - subtotal);
}

/** Whether the given subtotal qualifies for free shipping. An event can lower `threshold` (lib/events.ts). */
export function qualifiesForFreeShipping(subtotal: number, threshold = FREE_SHIPPING_THRESHOLD): boolean {
  return subtotal >= threshold;
}

/** "Free delivery on orders over NPR 5,000", or on every order during an event. */
export function freeDeliveryText(threshold: number): string {
  return threshold > 0 ? `Free delivery on orders over ${formatNpr(threshold)}` : "Free delivery on every order";
}
