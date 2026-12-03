import "server-only";

import type { ShippingArea } from "@/lib/shipping";

// Reads delivery areas and prices from the Upaya courier. The key stays on the
// server: this file can't be imported by browser code, and nothing here books
// a parcel. Bookings are made from Rulify.

const PRODUCTION_URL = "https://portal-api.upaya.com.np/api/v1/client";
const AREAS_MS = 24 * 60 * 60 * 1000;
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
    headers: { "X-API-Key": key, Accept: "application/json", "Content-Type": "application/json" },
    signal: AbortSignal.timeout(timeoutMs),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Upaya ${path} returned ${res.status}`);
  return (await res.json()) as T;
}

type RawLocation = {
  id: number;
  hubName?: string;
  hub?: string;
  areas?: { id: number; name: string; searchTitle?: string }[];
};

export type UpayaArea = ShippingArea & { locationId: number };
type IndexedArea = UpayaArea & { words: Set<string> };
type AreaIndex = { at: number; areas: IndexedArea[]; byId: Map<number, IndexedArea> };

let areaIndex: AreaIndex | null = null;
let areaLoad: Promise<AreaIndex> | null = null;

const wordsIn = (text: string) => text.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((word) => word.length >= 2);

async function fetchAreaIndex(): Promise<AreaIndex> {
  const { data } = await upaya<{ data: RawLocation[] }>("/locations", { method: "GET" }, 30_000);
  const areas = data.flatMap((location) =>
    (location.areas ?? []).map((area) => {
      const title = area.searchTitle || area.name;
      const hub = location.hubName ?? location.hub ?? null;
      return { areaId: area.id, locationId: location.id, title, hub, words: new Set(wordsIn(`${title} ${hub ?? ""}`)) };
    }),
  );
  return { at: Date.now(), areas, byId: new Map(areas.map((area) => [area.areaId, area])) };
}

/** About 2 MB from Upaya, so it's held here and only matches go to the browser. */
function loadAreaIndex(): Promise<AreaIndex> {
  if (areaIndex && Date.now() - areaIndex.at < AREAS_MS) return Promise.resolve(areaIndex);
  // One retry: the first download on a fresh server sometimes fails.
  areaLoad ??= fetchAreaIndex()
    .catch(() => fetchAreaIndex())
    .then((index) => {
      areaIndex = index;
      return index;
    })
    .catch((err) => {
      if (areaIndex) return areaIndex; // Yesterday's list beats no list.
      throw err;
    })
    .finally(() => {
      areaLoad = null;
    });
  return areaLoad;
}

const toPublic = ({ areaId, title, hub }: IndexedArea): ShippingArea => ({ areaId, title, hub });

export async function searchAreas(query: string, limit = 12): Promise<ShippingArea[]> {
  const typed = wordsIn(query);
  if (typed.length === 0) return [];
  const { areas } = await loadAreaIndex();
  return areas
    .filter((area) => typed.every((word) => [...area.words].some((own) => own.startsWith(word))))
    .sort((a, b) => a.title.length - b.title.length)
    .slice(0, limit)
    .map(toPublic);
}

/** Areas named in a typed address, with rarer place names counting for more. */
export async function suggestAreas(address: string, limit = 6): Promise<ShippingArea[]> {
  const words = [...new Set(wordsIn(address).filter((word) => word.length >= 4))];
  if (words.length === 0) return [];
  const { areas } = await loadAreaIndex();
  const weight = new Map(words.map((word) => [word, 1 / Math.max(1, areas.filter((area) => area.words.has(word)).length)]));
  return areas
    .map((area) => ({ area, score: words.reduce((sum, word) => sum + (area.words.has(word) ? (weight.get(word) ?? 0) : 0), 0) }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || a.area.title.length - b.area.title.length)
    .slice(0, limit)
    .map((entry) => toPublic(entry.area));
}

export async function findArea(areaId: number): Promise<UpayaArea | null> {
  const { byId } = await loadAreaIndex();
  const area = byId.get(areaId);
  if (!area) return null;
  const { locationId, title, hub } = area;
  return { areaId, locationId, title, hub };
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
