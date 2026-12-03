"use client";

import { useState } from "react";
import type { Product } from "@/types";
import { useCart, useCartDrawer, useWishlist } from "@/store/BrandProvider";
import { Heart, Check, Minus, Plus } from "@/components/icons";
import { isLowStock, stockLeft } from "@/lib/stock";

export default function DecorProductActions({ product }: { product: Product }) {
  const cart = useCart();
  const { openDrawer } = useCartDrawer();
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const wishlist = useWishlist();
  const wished = wishlist.has(product.id);
  const [bagNote, setBagNote] = useState<string | null>(null);

  // Live stock from Karmify, when it's on for this product (null = not tracked).
  const left = stockLeft(product.stock);
  const soldOut = left === 0;

  const handleAdd = () => {
    if (soldOut) return;
    // Never more in the bag than what's left.
    const inBag = cart.items.filter((i) => i.productId === product.id).reduce((sum, i) => sum + i.qty, 0);
    const fits = left === null ? qty : Math.min(qty, left - inBag);
    if (fits <= 0) {
      setBagNote(left === 1 ? "The last one is already in your bag." : `All ${left} left are already in your bag.`);
      return;
    }
    setBagNote(fits < qty ? `Only ${left} left, so ${fits} went in your bag.` : null);
    cart.add(product, fits);
    setAdded(true);
    openDrawer();
    setTimeout(() => setAdded(false), 1800);
  };

  return (
    <div className="flex flex-col gap-6">

      {/* Quantity */}
      <div className="flex flex-col gap-2">
        <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[var(--color-ink-muted)]">
          Quantity
        </span>
        <div className="flex items-center gap-3">
          <div className="inline-flex items-center border border-[var(--color-ink)]/15 rounded-full overflow-hidden">
            <button
              onClick={() => setQty((v) => Math.max(1, v - 1))}
              aria-label="Decrease quantity"
              className="w-10 h-10 flex items-center justify-center text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] hover:bg-[var(--color-beige)] transition-colors"
            >
              <Minus size={14} />
            </button>
            <span className="w-10 text-center text-sm font-semibold text-[var(--color-ink)]">
              {qty}
            </span>
            <button
              onClick={() => setQty((v) => v + 1)}
              disabled={left !== null && qty >= left}
              aria-label="Increase quantity"
              className="w-10 h-10 flex items-center justify-center text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] hover:bg-[var(--color-beige)] transition-colors disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:bg-transparent"
            >
              <Plus size={14} />
            </button>
          </div>
          {soldOut ? (
            <span className="text-xs font-semibold text-[var(--color-ink)]">Sold out</span>
          ) : isLowStock(left) ? (
            <span className="flex items-center gap-2 text-xs font-semibold text-[var(--color-cherry)]">
              <span aria-hidden className="relative flex h-2 w-2 shrink-0">
                <span className="absolute inline-flex h-full w-full rounded-full bg-[var(--color-cherry)] opacity-60 motion-safe:animate-ping" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-[var(--color-cherry)]" />
              </span>
              Almost sold out · only {left} left
            </span>
          ) : (
            <span className="text-xs text-[var(--color-ink-muted)]">In stock</span>
          )}
        </div>
        {bagNote && <p role="alert" className="text-xs font-medium text-[var(--color-ink)]/70">{bagNote}</p>}
      </div>

      {/* Add to bag */}
      <button
        onClick={handleAdd}
        disabled={soldOut}
        className={`w-full py-4 rounded-full text-sm font-extrabold uppercase tracking-[0.18em] transition-all duration-300 flex items-center justify-center gap-2.5 cursor-pointer ${
          added
            ? "bg-[var(--color-ink)] text-white"
            : soldOut
            ? "bg-[var(--color-ink)]/25 text-white cursor-not-allowed"
            : "bg-[var(--brand)] text-[var(--brand-contrast)] hover:bg-[var(--brand-dark)] active:scale-[0.99]"
        }`}
      >
        {added ? <><Check size={16} /> Added to bag</> : soldOut ? "Sold out" : "Add to bag"}
      </button>

      {/* Wishlist */}
      <button
        onClick={() => wishlist.toggle(product.id)}
        className="flex items-center justify-center gap-2 text-sm text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] transition-colors"
      >
        <Heart size={15} filled={wished} className={wished ? "text-rose-400" : ""} />
        {wished ? "Saved to wishlist" : "Save to wishlist"}
      </button>

      {/* Delivery estimate */}
      <p className="text-xs text-[var(--color-ink-muted)] text-center">
        Order within <span className="font-semibold text-[var(--color-ink)]">2 hours</span> for dispatch today.
      </p>
    </div>
  );
}
