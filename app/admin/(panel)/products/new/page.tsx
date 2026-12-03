import type { Metadata } from "next";
import { requireAdmin } from "@/lib/admin-auth";
import { emptyProduct, loadCategoryOptions } from "@/lib/admin-data";
import { slugify, type AdminProductInput } from "@/lib/admin-types";
import { listKarmifyProducts } from "@/lib/karmify";
import ProductForm from "@/components/admin/ProductForm";

export const metadata: Metadata = { title: "New product" };

export default async function NewProductPage({ searchParams }: { searchParams: Promise<{ karmify?: string }> }) {
  const { supabase } = await requireAdmin();
  const { karmify } = await searchParams;
  const [categories, karmifyProducts] = await Promise.all([
    loadCategoryOptions(supabase),
    karmify ? listKarmifyProducts() : Promise.resolve(null),
  ]);

  // Started from a Karmify suggestion: take its name and price, and link the two.
  const source = karmifyProducts?.find((p) => p.id === karmify);
  const initial: AdminProductInput = source
    ? { ...emptyProduct, name: source.name, slug: slugify(source.name), price: source.price, karmifyProductId: source.id }
    : emptyProduct;

  return <ProductForm initial={initial} categories={categories} />;
}
