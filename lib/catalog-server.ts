import { cache } from "react";
import { unstable_cache } from "next/cache";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import type { Brand, Category, Product, ProductMedia } from "@/types";
import { createCatalog, staticCatalogData, type CatalogData } from "@/data/catalog";
import type { StoredSizeChart } from "@/lib/size-chart";
import { normalizeTryOn } from "@/lib/try-on";
import { rulifyMatch, listRulifyProducts, liveStockFor, liveStockOn } from "@/lib/rulify";
import { readShownEvents } from "@/lib/events-record";
import { applyEventPrices, eventsNeedSetup, eventState, normalizeSettings, offersFrom, type ShopEvent } from "@/lib/events";
import { tillDiscounts } from "@/lib/till-discounts";
import {
  CENTER_FOCUS,
  DEFAULT_HERO_IMAGES,
  homeSettingsNeedsUpdate,
  toFocus,
  type HomeHero,
  type HomeSettingsRow,
} from "@/lib/home-hero";

/** Cache tag cleared by the admin whenever products or categories change. */
export const CATALOG_TAG = "catalog";

const BRANDS: Brand[] = ["originals"];

export type ProductRow = {
  id: string;
  brand: Brand;
  slug: string;
  name: string;
  category_slug: string;
  tags: string[];
  price: number | string;
  old_price: number | string | null;
  /** Missing until supabase/home_picks.sql has been run. */
  home_rank?: number | null;
  /** Missing until supabase/home_collections.sql has been run. */
  bestseller_rank?: number | null;
  essential_rank?: number | null;
  sale_rank?: number | null;
  description: string;
  details: string[];
  badge: string | null;
  rating: number | string;
  reviews: number;
  sizes: string[];
  size_chart: StoredSizeChart | null;
  colors: NonNullable<Product["colors"]>;
  media: ProductMedia[];
  hover_url: string | null;
  /** Missing until supabase/try_on.sql has been run. */
  tryon?: unknown;
  status: "draft" | "published" | "archived";
  position: number;
  rulify_product_id: string | null;
  created_at: string;
  updated_at: string;
};

export type CategoryRow = {
  brand: Brand;
  slug: string;
  name: string;
  tagline: string;
  image: string;
  position: number;
  /** Photo position (object-position %). Missing until supabase/category_focus.sql has been run. */
  image_focus_x?: number | null;
  image_focus_y?: number | null;
};

/** Converts a database row into the Product shape the storefront renders. */
export function rowToProduct(row: ProductRow, categoryName?: string): Product {
  const media = Array.isArray(row.media) ? row.media : [];
  const images = media.filter((m) => m.type === "image").map((m) => m.url);
  return {
    rulifyProductId: row.rulify_product_id ?? undefined,
    id: row.id,
    slug: row.slug,
    name: row.name,
    brand: row.brand,
    categorySlug: row.category_slug,
    category: categoryName ?? row.category_slug,
    tags: row.tags?.length ? row.tags : undefined,
    price: Number(row.price),
    oldPrice: row.old_price === null ? undefined : Number(row.old_price),
    image: images[0] ?? "",
    hoverImage: row.hover_url ?? undefined,
    gallery: images,
    media,
    description: row.description,
    details: row.details ?? [],
    badge: row.badge ?? undefined,
    rating: Number(row.rating),
    reviews: row.reviews,
    sizes: row.sizes?.length ? row.sizes : undefined,
    sizeChart: row.size_chart ?? undefined,
    colors: row.colors?.length ? row.colors : undefined,
    homeRank: row.home_rank ?? undefined,
    bestsellerRank: row.bestseller_rank ?? undefined,
    essentialRank: row.essential_rank ?? undefined,
    saleRank: row.sale_rank ?? undefined,
    tryOn: normalizeTryOn(row.tryon) ?? undefined,
  };
}

/** Anonymous client: reads only what RLS lets the public see (published rows). */
function publicClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return null;
  return createSupabaseClient(url, key, { auth: { persistSession: false } });
}

// Failures throw instead of returning the built-in catalogue, so unstable_cache
// never stores them (getCatalogData falls back per request and the next request
// retries). Otherwise one bad read, e.g. a deploy before the Supabase settings
// were added, kept showing demo products for the whole cache period.
async function fetchCatalogData(): Promise<CatalogData> {
  const supabase = publicClient();
  if (!supabase) throw new Error("NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY are not set");

  const [productsRes, categoriesRes] = await Promise.all([
    supabase
      .from("catalog_products")
      .select("*")
      .eq("status", "published")
      .order("position")
      .order("created_at"),
    supabase.from("catalog_categories").select("*").order("position"),
  ]);

  if (productsRes.error || categoriesRes.error) {
    throw new Error(productsRes.error?.message ?? categoriesRes.error?.message);
  }

  const productRows = (productsRes.data ?? []) as ProductRow[];
  // Not imported yet — keep showing the built-in catalogue.
  if (productRows.length === 0) return staticCatalogData;

  const categoryRows = (categoriesRes.data ?? []) as CategoryRow[];
  const data = {} as CatalogData;
  for (const brand of BRANDS) {
    const dbCategories: Category[] = categoryRows
      .filter((c) => c.brand === brand)
      .map(({ slug, name, tagline, image, image_focus_x, image_focus_y }) => ({
        slug,
        name,
        tagline,
        image,
        focus: { x: toFocus(image_focus_x), y: toFocus(image_focus_y) },
      }));
    const categories = dbCategories.length ? dbCategories : staticCatalogData[brand].categories;
    const names = new Map(categories.map((c) => [c.slug, c.name]));
    data[brand] = {
      categories,
      products: productRows
        .filter((p) => p.brand === brand)
        .map((p) => rowToProduct(p, names.get(p.category_slug))),
    };
  }
  return data;
}

const cachedCatalogData = unstable_cache(fetchCatalogData, ["catalog-data"], {
  tags: [CATALOG_TAG],
  revalidate: 86400, // Daily is enough: saving in the admin refreshes it at once (CATALOG_TAG).
});

/** The storefront catalogue (published products only), cached and shared per request. */
export const getCatalogData = cache(async (): Promise<CatalogData> => {
  try {
    return await cachedCatalogData();
  } catch (error) {
    console.warn("[catalog] Falling back to built-in product data:", error);
    return staticCatalogData;
  }
});

/**
 * Adds Rulify's stock to each product when live stock is on. If Rulify can't
 * be reached, products show as available (the shop keeps selling).
 */
async function withLiveStock(data: CatalogData): Promise<CatalogData> {
  if (!liveStockOn()) return data;
  const list = await listRulifyProducts();
  if (!list) return data;
  const out = {} as CatalogData;
  for (const brand of BRANDS) {
    out[brand] = {
      ...data[brand],
      products: data[brand].products.map((p) => {
        const k = liveStockFor(p.slug) ? rulifyMatch(list, p) : undefined;
        return k ? { ...p, stock: { total: k.stock, variants: k.variants } } : p;
      }),
    };
  }
  return out;
}

/* ── Events (admin → Events) ──────────────────────────────────────── */

/** Events live right now, the newest start first. Throws if they can't be read, so a failure is never cached. */
async function fetchLiveEvents(): Promise<ShopEvent[]> {
  const supabase = publicClient();
  if (!supabase) throw new Error("Supabase settings are not set");
  const now = new Date().toISOString();
  const { data, error } = await supabase
    .from("shop_events")
    .select("id, brand, name, status, starts_at, ends_at, settings, updated_at")
    .eq("status", "published")
    .lte("starts_at", now)
    .gt("ends_at", now)
    .order("starts_at", { ascending: false })
    .order("id");
  if (error) {
    if (eventsNeedSetup(error)) return []; // supabase/events.sql not run yet
    throw new Error(error.message);
  }
  return (data ?? []).map((row) => ({ ...row, settings: normalizeSettings(row.settings) }) as ShopEvent);
}

// Cleared by refreshStorefront(), which the timer calls when an event starts or ends.
const cachedLiveEvents = unstable_cache(fetchLiveEvents, ["live-events"], { tags: [CATALOG_TAG], revalidate: false });

/** The events the saved shop pages were made with, leaving out any that ended since. */
const getLiveEvents = cache(async (): Promise<ShopEvent[]> => {
  try {
    // A build can start with saved data from the build before it, with events that ended since.
    const building = process.env.NEXT_PHASE === "phase-production-build";
    return (await (building ? fetchLiveEvents() : cachedLiveEvents())).filter((e) => eventState(e) === "live");
  } catch (error) {
    console.warn("[events] Showing the shop without events:", error);
    return [];
  }
});

const eventsKey = (events: ShopEvent[]) => events.map((e) => `${e.id}@${e.updated_at}`).join() || "none";

/**
 * When an event started, ended or changed since the shop pages were last refreshed:
 * the new events to record (see syncStorefrontWithEvents). Null when nothing changed.
 */
export async function eventsChanged(fresh?: ShopEvent[]): Promise<string | null> {
  try {
    const now = eventsKey(fresh ?? (await fetchLiveEvents()));
    // Nothing recorded (just after a deploy) counts as changed: the pages came from the build.
    return now === (await readShownEvents()) ? null : now;
  } catch (error) {
    console.warn("[events] Couldn't check for changes:", error);
    return null;
  }
}

function withEvents(data: CatalogData, events: ShopEvent[]): CatalogData {
  const out = {} as CatalogData;
  for (const brand of BRANDS) {
    out[brand] = { ...data[brand], products: applyEventPrices(data[brand].products, events.filter((e) => e.brand === brand)) };
  }
  return out;
}

/** The live offers for shop pages: quantity deals, free delivery, screens and top bar. */
export const getOffers = cache(async (brand: Brand) =>
  offersFrom((await getLiveEvents()).filter((e) => e.brand === brand), (await getCatalogData())[brand].products),
);

/**
 * Prices for checkout, with events read from the database this second, so an
 * order never uses an offer that has ended or misses one that just began.
 * `changed`: the saved shop pages are behind; pass it to syncStorefrontWithEvents().
 */
export async function getCheckoutPricing(brand: Brand) {
  let events: ShopEvent[];
  let changed: string | null = null;
  try {
    events = await fetchLiveEvents();
    changed = await eventsChanged(events);
  } catch (error) {
    console.warn("[events] Using saved events for checkout:", error);
    events = await getLiveEvents();
  }
  const data = await getCatalogData();
  return {
    catalog: createCatalog(await withLiveStock(withEvents(data, events))),
    offers: offersFrom(events.filter((e) => e.brand === brand), data[brand].products),
    changed,
  };
}

/**
 * Today's discounts for Rulify's till, with events read this second. Throws when
 * prices can't be read: the till must never be given the built-in demo catalogue.
 */
export async function getTillDiscounts() {
  const [data, events] = await Promise.all([cachedCatalogData(), fetchLiveEvents()]);
  return BRANDS.flatMap((brand) => tillDiscounts(data[brand].products, events.filter((e) => e.brand === brand)));
}

/** The catalogue at event prices, with live stock attached (when on), shared per request. */
export const getCatalogDataWithStock = cache(async () => withLiveStock(withEvents(await getCatalogData(), await getLiveEvents())));

export const getCatalog = cache(async () => createCatalog(await getCatalogDataWithStock()));

/* ── Home page hero photos (admin → Home hero) ─────────────────────── */

const builtInHero = (brand: Brand): HomeHero => ({ image: DEFAULT_HERO_IMAGES[brand], focus: CENTER_FOCUS });

async function fetchHomeHeroes(): Promise<Record<Brand, HomeHero>> {
  const heroes = { originals: builtInHero("originals") };
  const supabase = publicClient();
  // Thrown, not returned, so a failed read isn't cached (see fetchCatalogData).
  if (!supabase) throw new Error("Supabase settings are not set");

  // `*` so a missing hero_focus column (older home_settings.sql) still returns the photo.
  const { data, error } = await supabase.from("home_settings").select("*");
  if (error) {
    // Missing table = home_settings.sql not run yet; quietly keep the built-in photos.
    if (homeSettingsNeedsUpdate(error)) return heroes;
    throw new Error(error.message);
  }
  for (const row of (data ?? []) as HomeSettingsRow[]) {
    if (!BRANDS.includes(row.brand)) continue;
    heroes[row.brand] = {
      image: row.hero_image || DEFAULT_HERO_IMAGES[row.brand],
      focus: { x: toFocus(row.hero_focus_x), y: toFocus(row.hero_focus_y) },
    };
  }
  return heroes;
}

const cachedHomeHeroes = unstable_cache(fetchHomeHeroes, ["home-heroes"], {
  tags: [CATALOG_TAG],
  revalidate: 86400, // Daily is enough: saving in the admin refreshes it at once (CATALOG_TAG).
});

/** A shop's home page hero photo and its position, as set in the admin (else the built-in photo, centred). */
export async function getHomeHero(brand: Brand): Promise<HomeHero> {
  try {
    return (await cachedHomeHeroes())[brand];
  } catch (error) {
    console.warn("[home] Using built-in hero photos:", error);
    return builtInHero(brand);
  }
}
