import { SHOP_BASE } from "@/lib/shops";
import type { Metadata } from "next";
import { getCatalog } from "@/lib/catalog-server";
import CategoryView from "@/components/CategoryView";

export const metadata: Metadata = {
  title: "Shop All",
  description: "Browse the full KARMALU Living & Decor collection — rugs, cushions, vases, wall art, lamps and more.",
};

export default async function DecorShopPage() {
  const categories = (await getCatalog()).getCategories("decor");
  // Use the first category's image for the hero; defaultFilter="all" starts the grid showing everything
  const heroCategory = categories[0];

  return (
    <CategoryView
      brand="decor"
      basePath={SHOP_BASE.decor}
      category={heroCategory}
      defaultFilter="all"
    />
  );
}
