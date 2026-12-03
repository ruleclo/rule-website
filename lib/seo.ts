import type { Metadata } from "next";
import type { Brand, Category, Product } from "@/types";
import { shopHref } from "@/lib/shops";
import { formatNpr } from "@/lib/currency";
import { getHomeHero } from "@/lib/catalog-server";
import { soldOutOnSite } from "@/lib/stock";
import { productDiscount } from "@/lib/pricing";
import { DELIVERY_TIME } from "@/lib/shipping";

// Search and share details for shop pages: the page's own address (canonical),
// a preview image for WhatsApp/Facebook/Instagram links, and a full description.

export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://karmaluoriginals.com";
export const SHOP_NAME: Record<Brand, string> = { originals: "KARMALU Originals", decor: "KARMALU Living & Decor" };
export const SHOP_HOME_TITLE: Record<Brand, string> = {
  originals: "KARMALU Originals — Everyday Clothing Brand in Nepal",
  decor: "KARMALU Living & Decor — Home Decor in Nepal",
};
const DESCRIPTION_LIMIT = 160;

/** Joins sentences while they fit in a search result snippet. */
function snippet(sentences: (string | false | null | undefined)[]) {
  let out = "";
  for (const s of sentences) {
    const text = s ? s.trim() : "";
    if (!text) continue;
    const next = out ? `${out} ${text}` : text;
    if (next.length > DESCRIPTION_LIMIT) break;
    out = next;
  }
  return out;
}
const sentence = (text: string) => (/[.!?]$/.test(text.trim()) ? text.trim() : `${text.trim()}.`);
/** Added to a snippet when there's room: the shop's own delivery promise. */
const VALLEY_DELIVERY = `Delivered ${DELIVERY_TIME.inside} in Kathmandu Valley.`;
const list = (items: string[]) => (items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`);

/** Metadata for a shop page: canonical address, share preview and description. */
export async function shopPageMeta(
  brand: Brand,
  {
    path = "",
    title,
    description,
    image,
    noIndex = false,
  }: { path?: string; title?: string; description: string; image?: string; noIndex?: boolean },
): Promise<Metadata> {
  const url = shopHref(brand, path);
  const preview = image || (await getHomeHero(brand)).image;
  const shareTitle = title ? `${title} | ${SHOP_NAME[brand]}` : SHOP_HOME_TITLE[brand];
  return {
    // The shop's home: its full title as is (not run through the site-wide "… | KARMALU").
    title: title ?? { absolute: SHOP_HOME_TITLE[brand] },
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "website",
      siteName: SHOP_NAME[brand],
      locale: "en_US",
      url,
      title: shareTitle,
      description,
      images: preview ? [{ url: preview }] : undefined,
    },
    twitter: { card: preview ? "summary_large_image" : "summary", title: shareTitle, description, images: preview ? [preview] : undefined },
    ...(noIndex ? { robots: { index: false, follow: true } } : {}),
  };
}

/**
 * "Jacket" → "Jackets", "T-shirt" → "T-shirts". Names that are already plural
 * ("Trousers") or don't take one ("Denim", "Outerwear", "Sale") stay as they are.
 */
export function pluralName(name: string) {
  const n = name.trim();
  if (/(s|wear|denim|clothing|sale|new)$/i.test(n)) return n;
  if (/(x|ch|sh)$/i.test(n)) return `${n}es`;
  return `${n}s`;
}

/** A category page's title, written the way people search ("Jackets for Men & Women in Nepal"). */
export function categoryTitle(brand: Brand, category: Pick<Category, "name">) {
  return brand === "originals" ? `${pluralName(category.name)} for Men & Women in Nepal` : category.name;
}

/** A category page's description: what it sells and from what price, its tagline, then how ordering works. */
export function categoryDescription(brand: Brand, category: Pick<Category, "name" | "tagline">, prices: number[] = []) {
  const tagline = category.tagline?.trim() ?? "";
  const from = prices.length > 0 ? `, from ${formatNpr(Math.min(...prices))}` : "";
  return snippet([
    brand === "originals"
      ? `${pluralName(category.name)} for men and women from ${SHOP_NAME[brand]}${from}.`
      : `Shop ${category.name} from ${SHOP_NAME[brand]}${from}.`,
    tagline.length >= 15 && sentence(tagline),
    "Cash on delivery across Nepal.",
    VALLEY_DELIVERY,
  ]);
}

/** A product page's description: its own text, then price, colours, sizes and delivery while there's room. */
export function productDescription(product: Pick<Product, "name" | "description" | "price" | "oldPrice" | "colors" | "sizes" | "brand">) {
  const own = product.description?.replace(/\s+/g, " ").trim() ?? "";
  if (own.length >= 120) return own.length > DESCRIPTION_LIMIT ? `${own.slice(0, DESCRIPTION_LIMIT - 1).replace(/\s+\S*$/, "")}…` : own;
  const colours = (product.colors ?? []).map((c) => c.label).filter(Boolean);
  const was = productDiscount(product) > 0 ? ` (was ${formatNpr(product.oldPrice!)})` : "";
  return snippet([
    own && sentence(own),
    `${product.name} from ${SHOP_NAME[product.brand]}, ${formatNpr(product.price)}${was}.`,
    colours.length > 0 && `In ${list(colours)}.`,
    (product.sizes?.length ?? 0) > 0 && `Sizes ${list(product.sizes!)}.`,
    "Cash on delivery across Nepal.",
    VALLEY_DELIVERY,
  ]);
}

const absolute = (url: string) => new URL(url, SITE_URL).toString();

/** The trail Google can show above a result instead of the bare address (Home › Jacket › …). */
function breadcrumbJsonLd(items: { name: string; url: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, i) => ({ "@type": "ListItem", position: i + 1, name: item.name, item: item.url })),
  };
}

/** What Google reads about a category page: its breadcrumb trail. */
export function categoryJsonLd(brand: Brand, category: Pick<Category, "name" | "slug">) {
  return breadcrumbJsonLd([
    { name: "Home", url: absolute(shopHref(brand)) },
    { name: category.name, url: absolute(shopHref(brand, `/${category.slug}`)) },
  ]);
}

/**
 * What Google reads about a product page: the product (photos, price, stock) and
 * its breadcrumb trail. No ratings: only real customer reviews may go here.
 * A marked-down product also carries its old price, so a result can show the sale.
 */
export function productJsonLd(product: Product, photos: string[]) {
  const url = absolute(shopHref(product.brand, `/product/${product.slug}`));
  const soldOut = soldOutOnSite(product.stock, product.sizes, product.colors);
  const onSale = productDiscount(product) > 0;
  return [
    {
      "@context": "https://schema.org",
      "@type": "Product",
      name: product.name,
      description: productDescription(product),
      sku: product.slug,
      url,
      image: photos.map(absolute),
      category: product.category,
      brand: { "@type": "Brand", name: SHOP_NAME[product.brand] },
      offers: {
        "@type": "Offer",
        url,
        priceCurrency: "NPR",
        price: product.price,
        ...(onSale && {
          priceSpecification: {
            "@type": "UnitPriceSpecification",
            priceType: "https://schema.org/StrikethroughPrice",
            price: product.oldPrice,
            priceCurrency: "NPR",
          },
        }),
        itemCondition: "https://schema.org/NewCondition",
        availability: soldOut ? "https://schema.org/OutOfStock" : "https://schema.org/InStock",
        seller: { "@type": "Organization", name: SHOP_NAME[product.brand] },
      },
    },
    breadcrumbJsonLd([
      { name: "Home", url: absolute(shopHref(product.brand)) },
      ...(product.categorySlug ? [{ name: product.category, url: absolute(shopHref(product.brand, `/${product.categorySlug}`)) }] : []),
      { name: product.name, url },
    ]),
  ];
}

/**
 * Other names people search the brand by. Google matches "Karmalu" on its own
 * to the site through these, and may show one of them as the site's name.
 */
const ALSO_KNOWN_AS: Record<Brand, string[]> = {
  originals: ["Karmalu", "KARMALU", "Karmalu Originals", "Karmalu Nepal"],
  decor: ["Karmalu", "KARMALU", "Karmalu Living & Decor", "Karmalu Decor"],
};

/** The shop's own profiles elsewhere: they tie the brand name to this site (and to a knowledge panel). */
const SOCIAL_PROFILES: Record<Brand, string[]> = {
  originals: [
    "https://www.instagram.com/karmalu_originals/",
    "https://www.tiktok.com/@karmalu.originals",
    "https://www.facebook.com/profile.php?id=61594093221355",
  ],
  decor: [],
};

const SHOP_ABOUT: Record<Brand, string> = {
  originals: "KARMALU Originals is a Nepali clothing brand making everyday wear for men and women: hoodies, sweatshirts, jackets, denim, tees and trousers, delivered across Nepal.",
  decor: "KARMALU Living & Decor brings thoughtful home decor to homes across Nepal.",
};

/**
 * Who runs the shop, for Google (shown on the shop's home page): an online
 * store in Nepal with its logo, other names, social profiles and phone.
 */
export function organizationJsonLd(brand: Brand) {
  const url = new URL(shopHref(brand), SITE_URL).toString();
  const sameAs = SOCIAL_PROFILES[brand];
  return {
    "@context": "https://schema.org",
    "@type": "OnlineStore",
    "@id": `${url}#organization`,
    name: SHOP_NAME[brand],
    alternateName: ALSO_KNOWN_AS[brand],
    url,
    // Square, so it fits Google's logo slots (the wide wordmark gets cropped there).
    logo: new URL("/icons/icon-512.png", SITE_URL).toString(),
    image: new URL("/logos/karmalu%20originals%20logo.png", SITE_URL).toString(),
    description: SHOP_ABOUT[brand],
    ...(sameAs.length > 0 && { sameAs }),
    ...(brand === "originals" && {
      telephone: "+977-9768990584",
      contactPoint: {
        "@type": "ContactPoint",
        telephone: "+977-9768990584",
        contactType: "customer service",
        areaServed: "NP",
        availableLanguage: ["en", "ne"],
      },
    }),
    address: { "@type": "PostalAddress", addressCountry: "NP" },
    areaServed: { "@type": "Country", name: "Nepal" },
  };
}

/**
 * The site itself, for Google's "site name" (the name shown above the result
 * instead of the bare domain). Only read on the home page.
 */
export function websiteJsonLd(brand: Brand) {
  const url = new URL(shopHref(brand), SITE_URL).toString();
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${url}#website`,
    name: SHOP_NAME[brand],
    alternateName: ALSO_KNOWN_AS[brand],
    url,
    inLanguage: "en",
    publisher: { "@id": `${url}#organization` },
  };
}
