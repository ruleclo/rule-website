import "server-only";

import type { Order } from "@/types/order";

const RETRY_WAITS_MS = [0, 2_000, 5_000];

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Hands a saved order to Karmify, where it appears with the Website tag.
 * Repeating is safe because Karmify ignores an order id it already has. Never
 * throws: the customer's order is already saved, and Karmify's Sync Website
 * button picks up anything that couldn't be delivered here.
 */
export async function sendOrderToKarmify(order: Order) {
  const url = process.env.KARMIFY_ORDERS_URL;
  const secret = process.env.KARMIFY_WEBSITE_SECRET;
  if (!url || !secret) return;

  const body = JSON.stringify({
    order_id: order.orderId,
    brand: order.brand,
    customer_name: order.customerName,
    whatsapp_number: order.whatsappNumber,
    email: order.email ?? null,
    address: order.address,
    notes: order.notes ?? null,
    items: order.items,
    subtotal: order.subtotal,
    delivery_charge: order.deliveryCharge,
    total: order.total,
    delivery_method: order.deliveryMethod ?? null,
    payment_method: order.paymentMethod ?? null,
    status: order.status,
    created_at: order.createdAt,
  });

  for (const wait of RETRY_WAITS_MS) {
    if (wait) await sleep(wait);
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${secret}` },
        body,
        signal: AbortSignal.timeout(10_000),
        cache: "no-store",
      });
      if (res.ok) return;
      if (res.status < 500) {
        console.error("[karmify] order rejected", order.orderId, res.status);
        return;
      }
    } catch {
      // Unreachable or timed out: try again below.
    }
  }
  console.error("[karmify] could not deliver order", order.orderId);
}

type ProductForKarmify = {
  karmifyProductId: string | null;
  slug: string;
  name: string;
  price: number;
  image: string | null;
  sizes: string[];
  colors: string[];
  /** Which shop the product belongs to, so Karmify files it under the right one. */
  shop: "originals" | "decor";
};

/**
 * Keeps Karmify's product in step with the admin: same name, price and photo,
 * created there (stock 0) if missing. Returns Karmify's product id, or null if
 * Karmify couldn't be reached. Never throws: the website save already happened.
 */
export async function syncProductToKarmify(product: ProductForKarmify): Promise<string | null> {
  const ordersUrl = process.env.KARMIFY_ORDERS_URL;
  const secret = process.env.KARMIFY_WEBSITE_SECRET;
  if (!ordersUrl || !secret) return null;
  try {
    const res = await fetch(new URL("/api/website-products", ordersUrl), {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${secret}` },
      body: JSON.stringify({
        karmify_product_id: product.karmifyProductId,
        slug: product.slug,
        name: product.name,
        price: product.price,
        image: product.image,
        sizes: product.sizes,
        colors: product.colors,
        shop: product.shop,
      }),
      signal: AbortSignal.timeout(8_000),
      cache: "no-store",
    });
    if (!res.ok) {
      console.error("[karmify] product not synced", product.slug, res.status);
      return null;
    }
    const data = (await res.json()) as { id?: string };
    return data.id ?? null;
  } catch {
    console.error("[karmify] product not synced (unreachable)", product.slug);
    return null;
  }
}

export type KarmifyProduct = {
  id: string;
  name: string;
  sku: string;
  price: number;
  image: string | null;
  category: string;
  /** Total in stock, and per size/colour for clothing. */
  stock: number;
  variants: { size: string; color: string; quantity: number }[];
};

/**
 * Which products show Karmify's live stock (KARMIFY_LIVE_STOCK): "true" = all of
 * them; a comma-separated list of URL names (e.g. "pu-leather-jacket") = only
 * those, to try it before every product's stock is entered; "false"/unset = none.
 */
function liveStockSetting(): "all" | Set<string> | null {
  const raw = (process.env.KARMIFY_LIVE_STOCK ?? "").trim().toLowerCase();
  if (!raw || raw === "false") return null;
  if (raw === "true") return "all";
  const slugs = raw.split(",").map((s) => s.trim()).filter(Boolean);
  return slugs.length > 0 ? new Set(slugs) : null;
}

/** Live stock is on for at least one product. */
export const liveStockOn = () => liveStockSetting() !== null;

/** Live stock is on for this product (by its URL name). */
export function liveStockFor(slug: string) {
  const setting = liveStockSetting();
  return setting === "all" || (setting?.has(slug.toLowerCase()) ?? false);
}

/**
 * Karmify's active products, or why they couldn't be read (shown in the admin and
 * logged). Pages use a copy up to 30 s old; checkout passes `fresh` for right now.
 */
export async function fetchKarmifyProducts({ fresh = false }: { fresh?: boolean } = {}): Promise<
  { products: KarmifyProduct[]; problem?: undefined } | { products: null; problem: string }
> {
  const ordersUrl = process.env.KARMIFY_ORDERS_URL;
  const secret = process.env.KARMIFY_WEBSITE_SECRET;
  if (!ordersUrl || !secret) return { products: null, problem: "KARMIFY_ORDERS_URL or KARMIFY_WEBSITE_SECRET isn't set on this deployment" };
  let problem: string;
  try {
    const res = await fetch(new URL("/api/website-products", ordersUrl), {
      headers: { Authorization: `Bearer ${secret}` },
      // Karmify can take a few seconds when it has been idle.
      signal: AbortSignal.timeout(10_000),
      ...(fresh ? { cache: "no-store" as const } : { next: { revalidate: 30, tags: ["karmify-stock"] } }),
    });
    if (res.ok) return { products: ((await res.json()) as { products: KarmifyProduct[] }).products };
    problem =
      res.status === 401
        ? "Karmify refused the secret (401): KARMIFY_WEBSITE_SECRET must equal Karmify's WEBSITE_ORDERS_SECRET"
        : `Karmify answered ${res.status}`;
  } catch (error) {
    problem = error instanceof Error && error.name === "TimeoutError" ? "Karmify didn't answer within 10 seconds" : `Karmify couldn't be reached (${error instanceof Error ? error.message : "network error"})`;
  }
  console.error("[karmify] product list unavailable:", problem);
  return { products: null, problem };
}

/** Karmify's active products, or null if they can't be read right now. */
export async function listKarmifyProducts(options: { fresh?: boolean } = {}): Promise<KarmifyProduct[] | null> {
  return (await fetchKarmifyProducts(options)).products;
}

/** Letters and digits only, lower-cased, for comparing names across the two apps. */
export const nameKey = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");

/** The Karmify product a website product is linked to (by stored id, else SKU = URL name). */
export function karmifyMatch(list: KarmifyProduct[], product: { karmifyProductId?: string; slug: string }) {
  return (
    (product.karmifyProductId ? list.find((k) => k.id === product.karmifyProductId) : undefined) ??
    list.find((k) => k.sku.toLowerCase() === product.slug.toLowerCase())
  );
}
