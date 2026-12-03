import type { Brand } from "@/types";

// Which shops are live, from NEXT_PUBLIC_LIVE_SHOPS (e.g. "originals"; unset = both).
// With one live shop, its pages sit at the site root ("/shop", "/product/x"),
// the other shop's addresses redirect home, and the two-shop landing page is
// skipped (middleware.ts). The value is read when the site is built, so change it
// in the host's settings and redeploy.

const ALL: Brand[] = ["originals", "decor"];
const wanted = (process.env.NEXT_PUBLIC_LIVE_SHOPS ?? "")
  .split(",")
  .map((s) => s.trim().toLowerCase().replace("living-decor", "decor"))
  .filter(Boolean);
const chosen = ALL.filter((b) => wanted.includes(b));

export const LIVE_SHOPS: Brand[] = chosen.length > 0 ? chosen : ALL;
/** The only live shop, or null when both are live. */
export const SINGLE_SHOP: Brand | null = LIVE_SHOPS.length === 1 ? LIVE_SHOPS[0] : null;

/** The folder each shop's pages are in (app/originals, app/living-decor). */
export const SHOP_FOLDER: Record<Brand, string> = { originals: "/originals", decor: "/living-decor" };

/** What a shop's links start with: "/originals", or "" when it's the only live shop. */
export const SHOP_BASE: Record<Brand, string> = {
  originals: SINGLE_SHOP === "originals" ? "" : SHOP_FOLDER.originals,
  decor: SINGLE_SHOP === "decor" ? "" : SHOP_FOLDER.decor,
};

/** A link inside a shop: shopHref("originals", "/shop") → "/originals/shop", or "/shop" on its own. */
export const shopHref = (brand: Brand, path = "") => SHOP_BASE[brand] + path || "/";
