"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { useCart } from "@/store/BrandProvider";
import { priceBag, type ShopOffers } from "@/lib/events";

type OffersApi = {
  offers: ShopOffers;
  /** Checkout's newer offers, when the saved page was behind (prices_changed). */
  updateOffers: (next: Pick<ShopOffers, "deals" | "freeDeliveryMin">) => void;
};

const OffersContext = createContext<OffersApi | null>(null);

/** The live event offers for client components (worked out on the server, lib/events.ts). */
export function OffersProvider({ offers: fromPage, children }: { offers: ShopOffers; children: React.ReactNode }) {
  const pageKey = JSON.stringify(fromPage);
  const [newer, setNewer] = useState<{ pageKey: string; offers: ShopOffers } | null>(null);
  // Checkout's copy counts until the page itself brings different offers.
  const offers = newer?.pageKey === pageKey ? newer.offers : fromPage;

  // Pages are saved copies, up to a few minutes behind: take the popup and top bar
  // away the second their event ends, also for someone already on the page.
  const [now, setNow] = useState(0);
  const { screen, bar } = offers;
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const check = () => {
      const time = Date.now();
      setNow(time);
      const next = Math.min(...[screen, bar].flatMap((x) => (x && Date.parse(x.endsAt) > time ? [Date.parse(x.endsAt)] : [])));
      // Browsers can't wait longer than about 24 days in one go.
      if (Number.isFinite(next)) timer = setTimeout(check, Math.min(next - time + 50, 86_400_000));
    };
    check();
    return () => clearTimeout(timer);
  }, [screen, bar]);

  const value = useMemo<OffersApi>(() => {
    const running = <T extends { endsAt: string }>(x: T | null) => (x && Date.parse(x.endsAt) > now ? x : null);
    return {
      offers: { ...offers, screen: running(offers.screen), bar: running(offers.bar) },
      updateOffers: (next) => setNewer({ pageKey, offers: { ...offers, ...next } }),
    };
  }, [offers, pageKey, now]);
  return <OffersContext.Provider value={value}>{children}</OffersContext.Provider>;
}

export function useOffers(): OffersApi {
  const ctx = useContext(OffersContext);
  if (!ctx) throw new Error("useOffers must be used inside <OffersProvider>");
  return ctx;
}

/** The bag's totals with quantity deals: the same sums checkout does on the server. */
export function useBagTotals() {
  const cart = useCart();
  const { offers } = useOffers();
  const priced = priceBag(
    cart.items.map((i) => ({ productId: i.productId, price: i.price, qty: i.qty })),
    offers.deals,
  );
  return { ...priced, savings: cart.savings() + priced.dealSavings, freeDeliveryMin: offers.freeDeliveryMin };
}
