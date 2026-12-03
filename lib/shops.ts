import type { Brand } from "@/types";

// Rule has one shop. Its pages live in app/originals but are served from the
// site root ("/shop", "/product/x"); old "/originals/..." links redirect to the
// short address (middleware.ts).

export const LIVE_SHOPS: Brand[] = ["originals"];
/** The only shop. */
export const SINGLE_SHOP: Brand = "originals";

/** The folder the shop's pages are in. */
export const SHOP_FOLDER: Record<Brand, string> = { originals: "/originals" };

/** What the shop's links start with: "" because it sits at the site root. */
export const SHOP_BASE: Record<Brand, string> = { originals: "" };

/** A link inside the shop: shopHref("originals", "/shop") → "/shop". */
export const shopHref = (brand: Brand, path = "") => SHOP_BASE[brand] + path || "/";
