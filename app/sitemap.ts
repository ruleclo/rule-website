import type { MetadataRoute } from "next";
import { getCatalog } from "@/lib/catalog-server";
import { LIVE_SHOPS, SHOP_BASE, SINGLE_SHOP } from "@/lib/shops";

const BASE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://karmaluoriginals.com";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const catalog = await getCatalog();

  const pages: MetadataRoute.Sitemap = [
    { url: BASE_URL, lastModified: now, changeFrequency: "weekly", priority: 1 },
  ];

  // Only live shops; a lone shop's pages are at the root (its home is BASE_URL above).
  for (const brand of LIVE_SHOPS) {
    const base = `${BASE_URL}${SHOP_BASE[brand]}`;
    if (!SINGLE_SHOP) pages.push({ url: base, lastModified: now, changeFrequency: "weekly", priority: 0.9 });
    pages.push(
      { url: `${base}/shop`, lastModified: now, changeFrequency: "daily", priority: 0.8 },
      { url: `${base}/about`, lastModified: now, changeFrequency: "monthly", priority: 0.5 },
      { url: `${base}/faq`, lastModified: now, changeFrequency: "monthly", priority: 0.4 },
      { url: `${base}/contact`, lastModified: now, changeFrequency: "monthly", priority: 0.4 },
      ...catalog.getCategories(brand).map(({ slug }) => ({
        url: `${base}/${slug}`,
        lastModified: now,
        changeFrequency: "weekly" as const,
        priority: 0.8,
      })),
      ...catalog.getProducts(brand).map((p) => ({
        url: `${base}/product/${p.slug}`,
        lastModified: now,
        changeFrequency: "weekly" as const,
        priority: 0.7,
        images: p.image && p.image.startsWith("http") ? [p.image] : p.image ? [`${BASE_URL}${p.image}`] : undefined,
      })),
    );
  }

  return pages;
}
