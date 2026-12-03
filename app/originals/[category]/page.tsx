import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getCatalog } from "@/lib/catalog-server";
import OriginalsCategoryView from "@/components/OriginalsCategoryView";
import { categoryDescription, categoryJsonLd, categoryTitle, shopPageMeta } from "@/lib/seo";

export async function generateStaticParams() {
  return (await getCatalog()).getCategories("originals").map((c) => ({ category: c.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ category: string }>;
}): Promise<Metadata> {
  const { category: slug } = await params;
  const catalog = await getCatalog();
  const category = catalog.getCategory("originals", slug);
  if (!category) return { title: "Not found" };
  const prices = catalog.getProductsByCategory("originals", category.slug).map((p) => p.price);
  return shopPageMeta("originals", {
    path: `/${category.slug}`,
    title: categoryTitle("originals", category),
    description: categoryDescription("originals", category, prices),
    image: category.image,
  });
}

export default async function OriginalsCategoryPage({
  params,
}: {
  params: Promise<{ category: string }>;
}) {
  const { category: slug } = await params;
  const category = (await getCatalog()).getCategory("originals", slug);
  if (!category) notFound();

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(categoryJsonLd("originals", category)).replace(/</g, "\\u003c") }}
      />
      <OriginalsCategoryView category={category} />
    </>
  );
}
