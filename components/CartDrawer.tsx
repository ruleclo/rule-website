"use client";

import ProductImage from "@/components/ProductImage";
import Link from "@/components/ShopLink";
import { useEffect, useState } from "react";
import { useBrand, useCart, useCartDrawer } from "@/store/BrandProvider";
import QtyStepper from "@/components/QtyStepper";
import Button from "@/components/Button";
import { Trash, Close } from "@/components/icons";
import { formatNpr, qualifiesForFreeShipping } from "@/lib/currency";
import CartPerks from "@/components/CartPerks";
import { useBagTotals } from "@/store/OffersProvider";
import CartItemOptions from "@/components/CartItemOptions";
import WishlistSuggestions from "@/components/WishlistSuggestions";

export default function CartDrawer() {
  const { basePath, label, brand } = useBrand();
  const { open, closeDrawer } = useCartDrawer();
  const cart = useCart();
  const totals = useBagTotals();
  const freeNow = qualifiesForFreeShipping(totals.subtotal, totals.freeDeliveryMin);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  // Lock body scroll while open
  useEffect(() => {
    if (open) {
      const prev = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      return () => {
        document.body.style.overflow = prev;
      };
    }
  }, [open]);

  // Close on Escape
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && closeDrawer();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, closeDrawer]);

  const items = mounted ? cart.items : [];
  const subtotal = mounted ? totals.subtotal : 0;

  return (
    <>
      {/* Overlay */}
      <div
        onClick={closeDrawer}
        aria-hidden
        className={`fixed inset-0 z-[60] bg-[var(--color-ink)]/40 backdrop-blur-sm transition-opacity duration-300 ${
          open ? "opacity-100" : "opacity-0 pointer-events-none"
        }`}
      />

      {/* Panel */}
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Shopping cart"
        className={`fixed top-0 right-0 z-[70] h-full w-full max-w-md bg-[var(--page-bg)] shadow-2xl flex flex-col transition-transform duration-300 ease-out ${
          open ? "translate-x-0" : "translate-x-full"
        }`}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 h-16 border-b border-[var(--color-ink)]/8 shrink-0">
          <div className="flex items-baseline gap-2">
            <h2 className="font-bold text-[var(--color-ink)]">Your Cart</h2>
            <span className="text-sm text-[var(--color-ink-muted)]">
              ({mounted ? cart.count() : 0})
            </span>
          </div>
          <button
            onClick={closeDrawer}
            aria-label="Close cart"
            className="w-9 h-9 flex items-center justify-center rounded-full text-[var(--color-ink)] hover:bg-[var(--brand-soft)] transition"
          >
            <Close size={20} />
          </button>
        </div>

        {/* Body */}
        {items.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center gap-4 px-6 text-center">
            <div className="w-16 h-16 rounded-full bg-[var(--brand-soft)] flex items-center justify-center text-2xl">
              🛍️
            </div>
            <p className="font-semibold text-[var(--color-ink)]">Your cart is empty</p>
            <p className="text-sm text-[var(--color-ink-muted)] max-w-[24ch]">
              Nothing here yet from {label}.
            </p>
            <Button onClick={closeDrawer} href={basePath || "/"}>
              Start shopping
            </Button>
            <WishlistSuggestions onNavigate={closeDrawer} className="mt-6 w-full text-left" />
          </div>
        ) : (
          <>
            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-6">
            <ul className="divide-y divide-[var(--color-ink)]/8">
              {items.map((item) => (
                <li key={item.id} className="flex gap-3 py-4">
                  <Link
                    href={`${basePath}/product/${item.slug}`}
                    onClick={closeDrawer}
                    className="relative w-20 h-20 rounded-xl overflow-hidden bg-[var(--color-beige)] shrink-0"
                  >
                    <ProductImage preset="thumb" src={item.image} alt={item.name} fill sizes="80px" className="object-cover" />
                  </Link>

                  <div className="flex flex-1 flex-col min-w-0 gap-1">
                    <Link
                      href={`${basePath}/product/${item.slug}`}
                      onClick={closeDrawer}
                      className="text-sm font-semibold leading-snug text-[var(--color-ink)] hover:text-[var(--brand)] transition break-words"
                    >
                      {item.name}
                    </Link>
                    <CartItemOptions item={item} />
                    <p className="text-xs text-[var(--color-ink-muted)]">
                      {formatNpr(item.price)}
                      {item.oldPrice && item.oldPrice > item.price && (
                        <span className="ml-1 line-through">{formatNpr(item.oldPrice)}</span>
                      )}
                    </p>
                    <div className="mt-auto flex items-center justify-between">
                      <QtyStepper value={item.qty} onChange={(q) => cart.setQty(item.id, q)} />
                      <button
                        onClick={() => cart.remove(item.id)}
                        aria-label="Remove item"
                        className="text-[var(--color-ink-muted)] hover:text-[var(--brand)] transition p-1"
                      >
                        <Trash size={16} />
                      </button>
                    </div>
                  </div>

                  <span className="text-sm font-bold text-[var(--color-ink)] shrink-0">
                    {formatNpr(item.price * item.qty)}
                  </span>
                </li>
              ))}
            </ul>
            <WishlistSuggestions
              onNavigate={closeDrawer}
              className="border-t border-[var(--color-ink)]/8 py-5"
            />
            </div>

            {/* Footer */}
            <div className="border-t border-[var(--color-ink)]/8 px-6 py-5 flex flex-col gap-3 shrink-0">
              <CartPerks />
              <div className="flex justify-between text-sm">
                <span className="text-[var(--color-ink-muted)]">Delivery</span>
                <span className="text-right text-xs font-semibold text-[var(--color-ink-muted)]">
                  {freeNow ? "Free" : brand === "originals" ? "Calculated at checkout" : "Confirmed by phone"}
                </span>
              </div>
              <div className="flex justify-between text-base font-bold border-t border-[var(--color-ink)]/8 pt-3">
                <span>Products subtotal</span>
                <span>{formatNpr(subtotal)}</span>
              </div>
              <p className="text-xs leading-5 text-[var(--color-ink-muted)]">
                {freeNow
                  ? "Delivery is free for this order."
                  : brand === "originals"
                  ? "Delivery is calculated from your area at checkout."
                  : "Delivery charges are confirmed before your request is accepted."}
              </p>

              <Button href={`${basePath}/checkout`} size="lg" fullWidth onClick={closeDrawer}>
                Order request
              </Button>
              <Link
                href={`${basePath}/cart`}
                onClick={closeDrawer}
                className="text-center text-sm text-[var(--color-ink-muted)] hover:text-[var(--brand)] transition"
              >
                View full cart
              </Link>
            </div>
          </>
        )}
      </div>
    </>
  );
}
