// Delivery rules shared by the checkout and the server.

/** Delivery methods as recorded on an order. */
export const UPAYA_DELIVERY_METHOD = "Upaya door-to-door delivery";
/** No price from Upaya for the area (or none chosen): the team calls to confirm the charge. */
export const PHONE_CONFIRM_DELIVERY_METHOD = "Delivery charge confirmed by phone";

/** Products have no weight in the catalogue yet, so each piece is estimated at this. */
export const PIECE_WEIGHT_KG = 0.5;

export type ShippingArea = { areaId: number; title: string; hub: string | null };

export type DeliveryQuote = {
  /** "unavailable" means the team calls the customer to confirm the charge. */
  status: "priced" | "free" | "unavailable";
  charge: number;
};

/** How long delivery takes, as the shop promises it. */
export const DELIVERY_TIME = {
  inside: "within 24 hours",
  outside: "2–3 days at most",
} as const;

export type DeliveryRegion = "inside" | "outside" | "unknown";

/**
 * Inside or outside the Kathmandu Valley, from the Upaya hub of the chosen area.
 * Upaya serves the valley from "Kathmandu Hub" and "Gongabu HUB" (Kirtipur is
 * Gongabu). Pharping sits on the valley's edge with its own hub, so it, like
 * odd hubs such as the airport, isn't labelled either way.
 */
export function deliveryRegion(hub: string | null | undefined): DeliveryRegion {
  const name = (hub ?? "").trim().toLowerCase();
  if (!name) return "unknown";
  if (/^(kathmandu|gongabu)\b/.test(name)) return "inside";
  if (/pharping|airport|claim/.test(name)) return "unknown";
  return "outside";
}
