import { staticCatalogData } from "@/data/catalog";
import type { AdminProductInput } from "@/lib/admin-types";
import { emptySizeChart, normalizeSizeChart, syncRows } from "@/lib/size-chart";
import { normalizeTryOn } from "@/lib/try-on";
import { rowToProduct, type CategoryRow, type ProductRow } from "@/lib/catalog-server";
import { eventsNeedSetup, eventState, normalizeSettings, type ShopEvent } from "@/lib/events";
import type { Brand } from "@/types";

export type CategoryOption = { brand: Brand; slug: string; name: string };

type AdminSupabase = Awaited<ReturnType<typeof import("@/lib/admin-auth").adminClient>>;

/** Categories from the database, or the built-in ones before the first import. */
export async function loadCategoryOptions(supabase: AdminSupabase): Promise<CategoryOption[]> {
  const { data } = await supabase.from("catalog_categories").select("*").order("position");
  const rows = (data ?? []) as CategoryRow[];
  if (rows.length) return rows.map(({ brand, slug, name }) => ({ brand, slug, name }));
  return (["originals"] as Brand[]).flatMap((brand) =>
    staticCatalogData[brand].categories.map(({ slug, name }) => ({ brand, slug, name })),
  );
}

/** Every event, newest start first. `needsSetup`: supabase/events.sql hasn't been run yet. */
export async function loadEvents(supabase: AdminSupabase) {
  const { data, error } = await supabase.from("shop_events").select("*").order("starts_at", { ascending: false });
  const events = (data ?? []).map((row) => ({ ...row, settings: normalizeSettings(row.settings) }) as ShopEvent);
  const needsSetup = eventsNeedSetup(error);
  return {
    events,
    live: events.filter((e) => eventState(e) === "live"),
    needsSetup,
    error: error && !needsSetup ? error.message : null,
  };
}

/** Live and scheduled events, for the editor's overlap warning. */
export const otherEvents = (events: ShopEvent[]) =>
  events
    .filter((e) => ["live", "scheduled"].includes(eventState(e)))
    .map((e) => ({ id: e.id, name: e.name, startsAt: e.starts_at, endsAt: e.ends_at }));

/** A product as the event editor lists it. */
export type EventProduct = {
  id: string;
  name: string;
  image: string;
  price: number;
  oldPrice?: number;
  categorySlug: string;
  category: string;
  tags?: string[];
  published: boolean;
};

export async function loadEventProducts(supabase: AdminSupabase): Promise<EventProduct[]> {
  const [products, categories] = await Promise.all([
    supabase.from("catalog_products").select("*").neq("status", "archived").order("position").order("created_at"),
    loadCategoryOptions(supabase),
  ]);
  const names = new Map(categories.map((c) => [c.slug, c.name]));
  return ((products.data ?? []) as ProductRow[]).map((row) => {
    const p = rowToProduct(row, names.get(row.category_slug));
    return {
      id: p.id,
      name: p.name,
      image: p.image,
      price: p.price,
      oldPrice: p.oldPrice,
      categorySlug: p.categorySlug,
      category: p.category,
      tags: p.tags,
      published: row.status === "published",
    };
  });
}

export function rowToInput(row: ProductRow): AdminProductInput {
  return {
    id: row.id,
    brand: row.brand,
    name: row.name,
    slug: row.slug,
    categorySlug: row.category_slug,
    extraCategories: (row.tags ?? []).filter((t) => t !== row.category_slug),
    price: Number(row.price),
    oldPrice: row.old_price === null ? null : Number(row.old_price),
    description: row.description,
    details: row.details ?? [],
    badge: row.badge,
    sizes: row.sizes ?? [],
    sizeChart: syncRows(normalizeSizeChart(row.size_chart) ?? emptySizeChart(), row.sizes ?? []),
    colors: row.colors ?? [],
    media: row.media ?? [],
    hoverUrl: row.hover_url,
    // "tryon" is absent from the row until supabase/try_on.sql has been run.
    ...("tryon" in row ? { tryOn: normalizeTryOn(row.tryon) } : {}),
    status: row.status,
  };
}

export const emptyProduct: AdminProductInput = {
  brand: "originals",
  name: "",
  slug: "",
  categorySlug: "",
  extraCategories: [],
  price: 0,
  oldPrice: null,
  description: "",
  details: [],
  badge: null,
  sizes: [],
  sizeChart: emptySizeChart(),
  colors: [],
  media: [],
  hoverUrl: null,
  status: "draft",
};
