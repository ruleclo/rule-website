"use client";

import NotFoundView from "@/components/NotFoundView";
import { useBrand } from "@/store/BrandProvider";
import { useCatalog } from "@/store/CatalogProvider";

/** 404 inside a collection (unknown product or category), in its theme. */
export default function BrandNotFound() {
  const { brand, basePath, label } = useBrand();
  const categories = useCatalog().getCategories(brand).slice(0, 6);

  return (
    <NotFoundView
      tone="light"
      className="min-h-[75vh]"
      primary={{ href: basePath || "/", label: `${label} home` }}
      secondary={[{ href: `${basePath}/shop`, label: "Shop all" }]}
      browse={categories.map((c) => ({ href: `${basePath}/${c.slug}`, label: c.name }))}
    />
  );
}
