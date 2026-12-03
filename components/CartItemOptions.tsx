"use client";

import { useBrand } from "@/store/BrandProvider";
import { useCatalog } from "@/store/CatalogProvider";
import type { CartItem } from "@/types";

/**
 * A bag line's choices spelled out under its name: "Colour ● Black   Size L"
 * (the dot is the colour's swatch from the catalogue), plus "Qty 2" when given.
 */
export default function CartItemOptions({
  item,
  qty,
  className = "",
}: {
  item: Pick<CartItem, "productId" | "slug" | "size" | "color">;
  qty?: number;
  className?: string;
}) {
  const { brand } = useBrand();
  const { getProducts } = useCatalog();
  if (!item.color && !item.size && qty === undefined) return null;

  const colour = item.color?.trim().toLowerCase();
  const hex = colour
    ? getProducts(brand)
        .find((p) => p.id === item.productId || p.slug === item.slug)
        ?.colors?.find((c) => c.label.trim().toLowerCase() === colour)?.hex
    : undefined;
  const value = "font-semibold text-[var(--color-ink)]";

  return (
    <p className={`flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-[var(--color-ink-muted)] ${className}`}>
      {item.color && (
        <span className="inline-flex items-center gap-1.5">
          Colour
          {hex && (
            <span
              aria-hidden
              className="inline-block h-3 w-3 shrink-0 rounded-full ring-1 ring-inset ring-black/15"
              style={{ backgroundColor: hex }}
            />
          )}
          <span className={value}>{item.color}</span>
        </span>
      )}
      {item.size && (
        <span>
          Size <span className={value}>{item.size}</span>
        </span>
      )}
      {qty !== undefined && (
        <span>
          Qty <span className={value}>{qty}</span>
        </span>
      )}
    </p>
  );
}
