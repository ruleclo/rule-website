import type { Product } from "@/types";
import { isOnSale } from "@/lib/pricing";

/** Most products a home page section will show. */
export const HOME_PICKS_LIMIT = 12;

/** Only products with this badge can be in New Arrivals. */
export const NEW_BADGE = "New";

/** The home page sections the admin picks and orders products for. */
export type HomeCollection = "new" | "bestseller" | "essential" | "sale";

type RankField = "homeRank" | "bestsellerRank" | "essentialRank" | "saleRank";

export const HOME_COLLECTIONS: Record<
  HomeCollection,
  {
    /** Section and admin screen title. */
    title: string;
    eyebrow: string;
    blurb: string;
    /** Database column holding each product's position (null = not in the section). */
    column: "home_rank" | "bestseller_rank" | "essential_rank" | "sale_rank";
    field: RankField;
    /** SQL file that adds the column. */
    sql: string;
    adminPath: string;
    /** Shop page filter (`/shop?tag=…`) for "Shop all". */
    shopTag: string;
    /** Who can be picked, shown on the admin screen. */
    rule: string;
  }
> = {
  new: {
    title: "New Arrivals",
    eyebrow: "Just dropped",
    blurb: "Meet the newest pieces in the Rule collection.",
    column: "home_rank",
    field: "homeRank",
    sql: "supabase/home_picks.sql",
    adminPath: "/admin/new-arrivals",
    shopTag: "new",
    rule: "Only products with the “New” badge can be added.",
  },
  bestseller: {
    title: "Bestsellers",
    eyebrow: "Most loved",
    blurb: "The pieces our customers keep coming back for.",
    column: "bestseller_rank",
    field: "bestsellerRank",
    sql: "supabase/home_collections.sql",
    adminPath: "/admin/bestsellers",
    shopTag: "bestseller",
    rule: "Any published product can be added. Until you pick some, the section shows products with the “Bestseller” badge.",
  },
  essential: {
    title: "Essentials",
    eyebrow: "Everyday basics",
    blurb: "Easy pieces to wear on repeat.",
    column: "essential_rank",
    field: "essentialRank",
    sql: "supabase/home_collections.sql",
    adminPath: "/admin/essentials",
    shopTag: "essential",
    rule: "Any published product can be added. Until you pick some, the section shows products with the “Essential” badge, and stays hidden if there are none.",
  },
  sale: {
    title: "Sale",
    eyebrow: "Limited time",
    blurb: "Rule favourites at a lower price, while they last.",
    column: "sale_rank",
    field: "saleRank",
    sql: "supabase/home_collections.sql",
    adminPath: "/admin/sale",
    shopTag: "sale",
    rule: "Only products on sale can be added: give a product an original price (or a discount %) in its product page first. Until you pick some, the section shows every product on sale, and stays hidden if there are none.",
  },
};

export const HOME_COLLECTION_KEYS = Object.keys(HOME_COLLECTIONS) as HomeCollection[];

/** Badge that puts a product in a section automatically, when nothing has been picked. */
const AUTO_BADGE: Partial<Record<HomeCollection, string>> = { new: NEW_BADGE, bestseller: "Bestseller", essential: "Essential" };

/** Whether a product may be shown in a section (New Arrivals needs the badge, Sale needs a real sale). */
export function canBeIn(product: Pick<Product, "badge" | "price" | "oldPrice">, collection: HomeCollection): boolean {
  if (collection === "new") return product.badge === NEW_BADGE;
  if (collection === "sale") return isOnSale(product);
  return true;
}

/** Whether a product belongs to a section: picked in the admin, or carrying its badge (Sale: on sale). */
export function inCollection(product: Product, collection: HomeCollection): boolean {
  if (collection === "sale") return isOnSale(product);
  const badge = AUTO_BADGE[collection];
  return (badge !== undefined && product.badge === badge) || typeof product[HOME_COLLECTIONS[collection].field] === "number";
}

/**
 * Products for a home page section, in the order arranged in the admin.
 * Falls back to `automatic` when nothing has been arranged.
 */
function picksFor(
  products: Product[],
  collection: HomeCollection,
  automatic: () => Product[],
): { items: Product[]; curated: boolean } {
  const field = HOME_COLLECTIONS[collection].field;
  const picked = products
    .filter((p) => typeof p[field] === "number" && canBeIn(p, collection))
    .sort((a, b) => (a[field] as number) - (b[field] as number))
    .slice(0, HOME_PICKS_LIMIT);
  return picked.length ? { items: picked, curated: true } : { items: automatic(), curated: false };
}

/** New Arrivals: only "New"-tagged products qualify. */
export function homePicks(products: Product[], automatic: () => Product[]): { items: Product[]; curated: boolean } {
  return picksFor(products, "new", automatic);
}

/**
 * Bestsellers / Essentials / Sale. With nothing picked: up to 4 products with
 * the section's badge (Sale: on sale), or none, which hides the section.
 */
export function collectionPicks(products: Product[], collection: Exclude<HomeCollection, "new">) {
  return picksFor(products, collection, () =>
    products.filter((p) => (collection === "sale" ? isOnSale(p) : p.badge === AUTO_BADGE[collection])).slice(0, 4),
  );
}
