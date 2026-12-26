import "server-only";

import { readFile } from "node:fs/promises";
import path from "node:path";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { DELIVERY_AREAS_PATH, findAreaLine, type DeliveryArea } from "@/lib/delivery-areas";

// Reads delivery prices from the Upaya courier (areas: lib/delivery-areas.ts). The key stays on the
// server: this file can't be imported by browser code, and nothing here books
// a parcel. Bookings are made from Rulify.

const PRODUCTION_URL = "https://portal-api.upaya.com.np/api/v1/client";
const PRICE_MS = 6 * 60 * 60 * 1000;
// Some destinations fail on Upaya's side, so a failure is only remembered briefly.
const FAILED_PRICE_MS = 10 * 60 * 1000;
// Upaya allows 100 requests a minute, shared with Rulify.
const MAX_PRICE_CALLS_PER_MINUTE = 40;
const MAX_CACHED_PRICES = 5000;

async function upaya<T>(path: string, init: RequestInit, timeoutMs: number): Promise<T> {
  const key = process.env.UPAYA_API_KEY;
  if (!key) throw new Error("UPAYA_API_KEY is not set");
  const res = await fetch(`${process.env.UPAYA_BASE_URL || PRODUCTION_URL}${path}`, {
    ...init,
    headers: {
      "X-API-Key": key,
      Accept: "application/json",
      "Content-Type": "application/json",
      // Upaya answers 500 without one, and Cloudflare doesn't add it by itself.
      "User-Agent": "rule-website",
    },
    signal: AbortSignal.timeout(timeoutMs),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Upaya ${path} returned ${res.status}`);
  return (await res.json()) as T;
}

export type UpayaArea = DeliveryArea;

let areasFile: Promise<string> | null = null;

/** The saved area list: a static file on Cloudflare, read from public/ in local development. */
async function readAreasFile(): Promise<string> {
  let assets: { fetch(url: string): Promise<Response> } | undefined;
  try {
    assets = (getCloudflareContext().env as { ASSETS?: typeof assets }).ASSETS;
  } catch {
    // Not running on Cloudflare (next dev).
  }
  if (!assets) return readFile(path.join(process.cwd(), "public", DELIVERY_AREAS_PATH), "utf8");
  const res = await assets.fetch(`https://assets.local${DELIVERY_AREAS_PATH}`);
  if (!res.ok) throw new Error(`Delivery area list returned ${res.status}`);
  return res.text();
}

export async function findArea(areaId: number): Promise<UpayaArea | null> {
  areasFile ??= readAreasFile().catch((err) => {
    areasFile = null;
    throw err;
  });
  return findAreaLine(await areasFile, areaId);
}

const priceCache = new Map<string, { at: number; charge: number | null }>();
let priceCalls = { minute: 0, count: 0 };

function mayCallForPrice() {
  const minute = Math.floor(Date.now() / 60_000);
  if (priceCalls.minute !== minute) priceCalls = { minute, count: 0 };
  priceCalls.count += 1;
  return priceCalls.count <= MAX_PRICE_CALLS_PER_MINUTE;
}

/** Upaya's door-to-door charge, or null if it can't give one. Never throws. */
export async function getDeliveryCharge(locationId: number, weightKg: number): Promise<number | null> {
  const key = `${locationId}:${weightKg}`;
  const cached = priceCache.get(key);
  if (cached && Date.now() - cached.at < (cached.charge === null ? FAILED_PRICE_MS : PRICE_MS)) return cached.charge;
  if (!mayCallForPrice()) return cached?.charge ?? null;

  let charge: number | null = null;
  try {
    const { data } = await upaya<{ data: { totalDeliveryCharge?: unknown } }>(
      "/order-rates",
      {
        method: "POST",
        // Upaya's documentation calls the size fields optional, but the request
        // fails without them. A 1 cm box leaves the charge based on weight alone.
        body: JSON.stringify({
          initial_weight: weightKg,
          location_id: locationId,
          service_type_id: 3,
          order_type: "delivery_order",
          length: 1,
          breadth: 1,
          height: 1,
        }),
      },
      8_000,
    );
    const value = data.totalDeliveryCharge;
    if (typeof value === "number" && Number.isFinite(value) && value > 0) charge = value;
  } catch (err) {
    console.warn("[upaya] no delivery price for location", locationId, err instanceof Error ? err.message : err);
  }

  // A price that was good a few hours ago is better than none.
  const result = charge ?? cached?.charge ?? null;
  if (priceCache.size >= MAX_CACHED_PRICES) priceCache.clear();
  priceCache.set(key, { at: Date.now(), charge: result });
  return result;
}
