import type { Metadata } from "next";
import { requireAdmin } from "@/lib/admin-auth";
import { emptyProduct, loadCategoryOptions } from "@/lib/admin-data";
import { slugify, type AdminProductInput } from "@/lib/admin-types";
import { listRulifyProducts } from "@/lib/rulify";
import ProductForm from "@/components/admin/ProductForm";

export const metadata: Metadata = { title: "New product" };

export default async function NewProductPage({ searchParams }: { searchParams: Promise<{ rulify?: string }> }) {
  const { supabase } = await requireAdmin();
  const { rulify } = await searchParams;
  const [categories, rulifyProducts] = await Promise.all([
    loadCategoryOptions(supabase),
    rulify ? listRulifyProducts() : Promise.resolve(null),
  ]);

  // Started from a Rulify suggestion: take its name and price, and link the two.
  const source = rulifyProducts?.find((p) => p.id === rulify);
  const initial: AdminProductInput = source
    ? { ...emptyProduct, name: source.name, slug: slugify(source.name), price: source.price, rulifyProductId: source.id }
    : emptyProduct;

  return <ProductForm initial={initial} categories={categories} />;
}
