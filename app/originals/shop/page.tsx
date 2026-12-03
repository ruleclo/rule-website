import { getCatalog } from "@/lib/catalog-server";
import { shopPageMeta } from "@/lib/seo";
import OriginalsCategoryView from "@/components/OriginalsCategoryView";

export async function generateMetadata() {
  return shopPageMeta("originals", {
    path: "/shop",
    title: "Shop All",
    description:
      "Browse the full KARMALU Originals collection: hoodies, sweatshirts, jackets, denim, tees and trousers for men and women, delivered across Nepal.",
  });
}

export default async function OriginalsShopPage() {
  const categories = (await getCatalog()).getCategories("originals");
  // Use the first category's image for the hero; defaultFilter="all" starts the grid showing everything
  const heroCategory = categories[0];

  return <OriginalsCategoryView category={heroCategory} defaultFilter="all" />;
}
