"use client";
import { SHOP_BASE } from "@/lib/shops";

import { createContext, useContext, useEffect, useState } from "react";
import type { Brand } from "@/types";
import type { CartState } from "./createCartStore";
import { useDecorCart, useOriginalsCart, useDecorWishlist, useOriginalsWishlist } from "./carts";

interface BrandConfig {
  brand: Brand;
  label: string;
  basePath: string;
  useCart: typeof useDecorCart;
  useWishlist: typeof useDecorWishlist;
}

const configs: Record<Brand, BrandConfig> = {
  decor: {
    brand: "decor",
    label: "Living & Decor",
    basePath: SHOP_BASE.decor,
    useCart: useDecorCart,
    useWishlist: useDecorWishlist,
  },
  originals: {
    brand: "originals",
    label: "Originals",
    basePath: SHOP_BASE.originals,
    useCart: useOriginalsCart,
    useWishlist: useOriginalsWishlist,
  },
};

const BrandContext = createContext<BrandConfig | null>(null);

/* ── Cart drawer open/close state ── */
interface CartDrawerCtx {
  open: boolean;
  openDrawer: () => void;
  closeDrawer: () => void;
  toggleDrawer: () => void;
}
const CartDrawerContext = createContext<CartDrawerCtx | null>(null);

export function BrandProvider({
  brand,
  children,
}: {
  brand: Brand;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);

  const drawer: CartDrawerCtx = {
    open,
    openDrawer: () => setOpen(true),
    closeDrawer: () => setOpen(false),
    toggleDrawer: () => setOpen((v) => !v),
  };

  return (
    <BrandContext.Provider value={configs[brand]}>
      <CartDrawerContext.Provider value={drawer}>
        {children}
      </CartDrawerContext.Provider>
    </BrandContext.Provider>
  );
}

export function useBrand(): BrandConfig {
  const ctx = useContext(BrandContext);
  if (!ctx) throw new Error("useBrand must be used within a BrandProvider");
  return ctx;
}

export function useCartDrawer(): CartDrawerCtx {
  const ctx = useContext(CartDrawerContext);
  if (!ctx) throw new Error("useCartDrawer must be used within a BrandProvider");
  return ctx;
}

/** Convenience hook: the current brand's cart store. */
export function useCart(): CartState {
  const { useCart: useBrandCart } = useBrand();
  return useBrandCart();
}

export interface Wishlist {
  /** False until the page has loaded in the browser (the list reads as empty before then). */
  ready: boolean;
  /** Saved product ids, newest first. Empty until the page has loaded in the browser. */
  ids: string[];
  has: (productId: string) => boolean;
  toggle: (productId: string) => void;
  remove: (productId: string) => void;
  count: number;
}

/**
 * The current brand's wishlist (saved in this browser only: there are no
 * accounts, so it doesn't follow the shopper to another device). Reads as
 * empty on the server and the first render, so saved hearts don't cause a
 * hydration mismatch.
 */
export function useWishlist(): Wishlist {
  const { useWishlist: useBrandWishlist } = useBrand();
  const store = useBrandWishlist();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const ids = mounted ? store.ids : [];
  return {
    ids,
    has: (productId) => ids.includes(productId),
    toggle: store.toggle,
    remove: store.remove,
    count: ids.length,
    ready: mounted,
  };
}
