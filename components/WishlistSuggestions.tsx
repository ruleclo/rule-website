"use client";

import Link from "@/components/ShopLink";
import { useMemo } from "react";
import ProductImage from "@/components/ProductImage";
import { useBrand, useCart, useWishlist } from "@/store/BrandProvider";
import { useCatalog } from "@/store/CatalogProvider";
import { Heart, Plus } from "@/components/icons";
import { formatNpr } from "@/lib/currency";
import { soldOutOnSite } from "@/lib/stock";
import type { Product } from "@/types";

/** The current brand's saved products, newest first, read from the live catalogue. */
export function useWishlistProducts(): { ready: boolean; products: Product[] } {
  const { brand } = useBrand();
  const { getProducts } = useCatalog();
  const { ids, ready } = useWishlist();
  const all = getProducts(brand);
  const products = useMemo(() => {
    const byId = new Map(all.map((p) => [p.id, p]));
    return ids.map((id) => byId.get(id)).filter((p): p is Product => Boolean(p));
  }, [all, ids]);
  return { ready, products };
}

/**
 * "From your wishlist": saved products that aren't in the bag yet, shown as a
 * nudge in the cart drawer, the cart page and checkout. Products without
 * sizes/colours add straight to the bag; the rest link to their page so the
 * shopper picks a size. Renders nothing when there's nothing to suggest.
 */
export default function WishlistSuggestions({
  max = 3,
  onNavigate,
  className = "",
}: {
  max?: number;
  /** e.g. close the cart drawer when a link is followed. */
  onNavigate?: () => void;
  className?: string;
}) {
  const { basePath } = useBrand();
  const cart = useCart();
  const { products } = useWishlistProducts();

  const inBag = new Set(cart.items.map((i) => i.productId));
  const suggestions = products
    .filter((p) => !inBag.has(p.id) && !soldOutOnSite(p.stock, p.sizes, p.colors))
    .slice(0, max);

  if (suggestions.length === 0) return null;

  return (
    <section aria-label="From your wishlist" className={`flex flex-col gap-3 ${className}`}>
      <div className="flex items-center justify-between gap-3">
        <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-[var(--color-ink)]">
          <Heart size={13} filled className="text-[var(--brand)]" /> From your wishlist
        </h3>
        <Link
          href={`${basePath}/wishlist`}
          onClick={onNavigate}
          className="text-xs font-semibold text-[var(--brand)] hover:underline"
        >
          View all
        </Link>
      </div>
      <ul className="flex flex-col gap-2.5">
        {suggestions.map((p) => {
          const href = `${basePath}/product/${p.slug}`;
          const needsOptions = (p.sizes?.length ?? 0) > 0 || (p.colors?.length ?? 0) > 0;
          return (
            <li key={p.id} className="flex items-center gap-3">
              <Link
                href={href}
                onClick={onNavigate}
                className="relative h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-[var(--color-beige)]"
              >
                <ProductImage preset="thumb" src={p.image} alt={p.name} fill sizes="48px" className="object-cover" />
              </Link>
              <div className="min-w-0 flex-1">
                <Link
                  href={href}
                  onClick={onNavigate}
                  className="block truncate text-sm font-semibold text-[var(--color-ink)] hover:text-[var(--brand)]"
                >
                  {p.name}
                </Link>
                <p className="text-xs text-[var(--color-ink-muted)]">{formatNpr(p.price)}</p>
              </div>
              {needsOptions ? (
                <Link
                  href={href}
                  onClick={onNavigate}
                  className="shrink-0 rounded-full border border-[var(--color-ink)]/15 px-3 py-1.5 text-xs font-semibold text-[var(--color-ink)] transition-colors hover:border-[var(--brand)] hover:text-[var(--brand)]"
                >
                  Choose size
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={() => cart.add(p, 1)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--brand)] px-3 py-1.5 text-xs font-semibold text-[var(--brand-contrast)] transition-colors hover:bg-[var(--brand-dark)]"
                >
                  <Plus size={13} /> Add
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
