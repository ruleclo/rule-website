"use client";

import { useBrand } from "@/store/BrandProvider";
import OriginalsShopCard from "@/components/OriginalsShopCard";
import DecorShopCard from "@/components/DecorShopCard";
import Button from "@/components/Button";
import { Heart } from "@/components/icons";
import { useWishlistProducts } from "@/components/WishlistSuggestions";

/** The wishlist page: saved products as the shop's usual cards (tap the heart to remove one). */
export default function WishlistView() {
  const { brand, basePath, label } = useBrand();
  const { ready, products } = useWishlistProducts();

  return (
    <div className={`${brand === "originals" ? "w-full" : "max-w-6xl mx-auto"} px-4 sm:px-6 py-10 sm:py-12`}>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl sm:text-4xl font-bold text-[var(--color-ink)]">Your wishlist</h1>
          <p className="mt-1 text-sm text-[var(--color-ink-muted)]">Saved on this device and browser.</p>
        </div>
        {ready && products.length > 0 && (
          <span className="text-sm text-[var(--color-ink-muted)]">
            {products.length} item{products.length === 1 ? "" : "s"}
          </span>
        )}
      </div>

      {!ready ? (
        <div className="grid grid-cols-2 gap-x-4 gap-y-8 lg:grid-cols-4" aria-hidden>
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="aspect-[3/4] animate-pulse rounded-xl bg-[var(--color-beige)]" />
          ))}
        </div>
      ) : products.length === 0 ? (
        <div className="flex flex-col items-center gap-5 py-16 text-center">
          <div className="flex h-20 w-20 items-center justify-center rounded-full bg-[var(--brand-soft)] text-[var(--brand)]">
            <Heart size={30} />
          </div>
          <h2 className="text-xl font-bold text-[var(--color-ink)]">Nothing saved yet</h2>
          <p className="max-w-sm text-[var(--color-ink-muted)]">
            Tap the heart on anything from {label} you like, and it will wait for you here.
          </p>
          <Button href={`${basePath}/shop`} size="lg">
            Browse the shop
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-x-4 gap-y-8 lg:grid-cols-4">
          {products.map((p) =>
            brand === "originals" ? (
              <OriginalsShopCard key={p.id} product={p} imageSizes="(min-width: 1024px) 25vw, 50vw" />
            ) : (
              <DecorShopCard key={p.id} product={p} />
            ),
          )}
        </div>
      )}
    </div>
  );
}
