"use client";

import ProductImage from "@/components/ProductImage";
import { useEffect, useRef, useState } from "react";
import { useBrand, useCart } from "@/store/BrandProvider";
import Button from "@/components/Button";
import { CheckoutSkeleton } from "@/components/CartSkeletons";
import { readVisitSource } from "@/lib/attribution";
import { Check, ArrowLeft, ArrowRight, Lock, Truck } from "@/components/icons";
import Link from "@/components/ShopLink";
import { formatNpr, freeDeliveryText, qualifiesForFreeShipping } from "@/lib/currency";
import type { ShopOffers } from "@/lib/events";
import { useBagTotals, useOffers } from "@/store/OffersProvider";
import type { OrderItem } from "@/types/order";
import DeliveryAreaPicker from "@/components/DeliveryAreaPicker";
import CartItemOptions from "@/components/CartItemOptions";
import WishlistSuggestions from "@/components/WishlistSuggestions";
import Confetti from "@/components/Confetti";
import { DELIVERY_TIME, deliveryRegion, type DeliveryQuote, type DeliveryRegion, type ShippingArea } from "@/lib/shipping";

/* ── helpers ── */
const field =
  "w-full px-4 py-3 rounded-xl border border-[var(--color-ink)]/15 bg-white text-base sm:text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink)]/35 outline-none focus:ring-2 focus:ring-[var(--brand)]/50 transition";

function Label({ children }: { children: React.ReactNode }) {
  return (
    <label className="text-xs font-semibold uppercase tracking-wider text-[var(--color-ink)]/70">
      {children}
    </label>
  );
}

/* ── Step indicator ── */
const STEPS = ["Contact", "Delivery", "Review"];

/* Count digits in a phone string (ignores spaces, +, -, etc.) */
const phoneDigits = (v: string) => v.replace(/\D/g, "").length;

function StepBar({ current }: { current: number }) {
  return (
    <ol className="flex items-center gap-2" aria-label="Checkout steps">
      {STEPS.map((s, i) => (
        <li key={s} className="flex items-center gap-2" aria-current={i === current ? "step" : undefined}>
          <span
            className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold transition-colors ${
              i < current
                ? "bg-[var(--brand)] text-white"
                : i === current
                  ? "bg-[var(--brand)] text-white ring-4 ring-[var(--brand)]/20"
                  : "bg-[var(--color-ink)]/10 text-[var(--color-ink)]/40"
            }`}
          >
            {i < current ? <Check size={12} /> : i + 1}
          </span>
          {/* On phones only the current step is named, so the bar stays on one line. */}
          <span
            className={`text-[11px] font-semibold uppercase tracking-wider ${
              i === current ? "text-[var(--brand)]" : "hidden text-[var(--color-ink)]/35 sm:inline"
            } ${i < current ? "sm:text-[var(--brand)]" : ""}`}
          >
            {s}
          </span>
          {i < STEPS.length - 1 && (
            <span aria-hidden className={`h-px w-4 sm:w-8 ${i < current ? "bg-[var(--brand)]" : "bg-[var(--color-ink)]/15"}`} />
          )}
        </li>
      ))}
    </ol>
  );
}

/* Without Upaya pricing: the team calls to confirm delivery. */
const SHIPPING_METHODS = [
  {
    id: "confirm-by-phone",
    label: "Delivery confirmed by phone",
    detail: "We'll call you to confirm coverage, timing and any delivery charge.",
    price: 0,
  },
] as const;
type ShippingId = (typeof SHIPPING_METHODS)[number]["id"];

/* Where the delivery charge stands right now. "confirm": no price, the team calls about it. */
type DeliveryState =
  | { kind: "none" }
  | { kind: "calculating" }
  | { kind: "priced"; charge: number }
  | { kind: "free" }
  | { kind: "confirm" };

/* Cash on delivery and how long delivery takes, highlighting the customer's own area when known. */
function DeliveryPromise({ region, className = "" }: { region: DeliveryRegion; className?: string }) {
  const rows = [
    { key: "inside" as const, place: "Inside Kathmandu Valley", time: DELIVERY_TIME.inside },
    { key: "outside" as const, place: "Outside the valley", time: DELIVERY_TIME.outside },
  ];
  return (
    <ul className={`flex flex-col gap-1.5 ${className}`}>
      {rows.map((row) => {
        const yours = region === row.key;
        return (
          <li
            key={row.key}
            className={`flex items-center justify-between gap-3 rounded-xl px-3 py-2 text-sm ${
              yours ? "bg-[var(--brand)]/10 ring-1 ring-[var(--brand)]/30" : "bg-[var(--color-ink)]/[0.04]"
            }`}
          >
            <span className="min-w-0 text-[var(--color-ink)]">
              <span className="flex items-center gap-2">
                <Truck size={15} className={`shrink-0 ${yours ? "text-[var(--brand)]" : "text-[var(--color-ink-muted)]"}`} />
                {row.place}
              </span>
              {yours && (
                <span className="ml-[23px] mt-1 inline-block rounded-full bg-[var(--brand)] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                  Your area
                </span>
              )}
            </span>
            <span className={`shrink-0 whitespace-nowrap text-right font-semibold ${yours ? "text-[var(--brand)]" : "text-[var(--color-ink-muted)]"}`}>{row.time}</span>
          </li>
        );
      })}
    </ul>
  );
}

/* The same promise in one line, for the review step. */
function deliveryLine(region: DeliveryRegion) {
  if (region === "inside") return `Arrives ${DELIVERY_TIME.inside} (inside Kathmandu Valley)`;
  if (region === "outside") return `Arrives in ${DELIVERY_TIME.outside} (outside the valley)`;
  return `Inside Kathmandu Valley ${DELIVERY_TIME.inside} · outside the valley ${DELIVERY_TIME.outside}`;
}

/* ── Order summary: items and totals ── */
function SummaryBody({ subtotal, delivery }: { subtotal: number; delivery: DeliveryState }) {
  const cart = useCart();
  const { applied, dealSavings, freeDeliveryMin } = useBagTotals();
  const known = delivery.kind === "priced" || delivery.kind === "free";
  const total = subtotal + (delivery.kind === "priced" ? delivery.charge : 0);
  return (
    <>
      <ul className="flex max-h-48 flex-col gap-2.5 overflow-y-auto pr-1">
        {cart.items.map((item) => (
          <li key={item.id} className="flex items-center gap-3">
            <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-lg bg-[var(--color-beige)]">
              <ProductImage preset="thumb" src={item.image} alt={item.name} fill sizes="44px" className="object-cover" />
              <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-[var(--brand)] text-[9px] font-extrabold text-white">
                {item.qty}
              </span>
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-[var(--color-ink)]">{item.name}</p>
              <CartItemOptions item={item} />
            </div>
            <span className="shrink-0 text-sm font-bold text-[var(--color-ink)]">{formatNpr(item.price * item.qty)}</span>
          </li>
        ))}
      </ul>

      <div className="flex flex-col gap-1.5 border-t border-[var(--color-ink)]/8 pt-3 text-sm">
        {applied && dealSavings > 0 && (
          <div className="flex justify-between gap-4 font-semibold text-emerald-700">
            <span>
              Buy {applied.minQty}, save {applied.percent}%
            </span>
            <span>−{formatNpr(dealSavings)}</span>
          </div>
        )}
        <div className="flex justify-between gap-4">
          <span className="text-[var(--color-ink-muted)]">Delivery</span>
          {delivery.kind === "priced" ? (
            <span className="text-right font-semibold text-[var(--color-ink)]">{formatNpr(delivery.charge)}</span>
          ) : delivery.kind === "free" || qualifiesForFreeShipping(subtotal, freeDeliveryMin) ? (
            <span className="text-right font-semibold text-emerald-700">Free</span>
          ) : (
            <span className="text-right font-semibold text-[var(--color-ink-muted)]">
              {delivery.kind === "calculating" ? "Calculating…" : delivery.kind === "none" ? "Next step" : "Confirmed by phone"}
            </span>
          )}
        </div>
        <div className="flex justify-between border-t border-[var(--color-ink)]/8 pt-2 text-base font-extrabold">
          <span>{known ? "Total" : "Products"}</span>
          <span className="text-[var(--brand)]">{formatNpr(total)}</span>
        </div>
      </div>

      <p className="flex items-center gap-2 rounded-xl bg-[var(--brand)]/5 px-3 py-2 text-xs font-semibold text-[var(--color-ink)]">
        <Truck size={14} className="shrink-0 text-[var(--brand)]" />
        {delivery.kind === "confirm" ? "Cash on delivery · we'll call to confirm the delivery charge" : "Cash on delivery: pay when it arrives"}
      </p>
    </>
  );
}

/* Desktop: a sticky card beside the form. */
function OrderSummary({ subtotal, delivery }: { subtotal: number; delivery: DeliveryState }) {
  return (
    <aside className="sticky top-24 hidden flex-col gap-4 rounded-2xl border border-[var(--color-ink)]/8 bg-white p-5 shadow-sm lg:flex">
      <h2 className="text-base font-bold text-[var(--color-ink)]">Order summary</h2>
      <SummaryBody subtotal={subtotal} delivery={delivery} />
      <WishlistSuggestions max={2} className="border-t border-[var(--color-ink)]/8 pt-4" />
    </aside>
  );
}

/* Phones: one line at the top with the total; tap to see the items. */
function OrderSummaryBar({ subtotal, delivery }: { subtotal: number; delivery: DeliveryState }) {
  const cart = useCart();
  const count = cart.items.reduce((n, item) => n + item.qty, 0);
  const total = subtotal + (delivery.kind === "priced" ? delivery.charge : 0);
  return (
    <details className="group rounded-2xl border border-[var(--color-ink)]/8 bg-white lg:hidden">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm [&::-webkit-details-marker]:hidden">
        <span className="font-semibold text-[var(--color-ink)]">
          Order summary <span className="font-normal text-[var(--color-ink-muted)]">· {count} item{count === 1 ? "" : "s"}</span>
        </span>
        <span className="flex items-center gap-2 font-extrabold text-[var(--brand)]">
          {formatNpr(total)}
          <span aria-hidden className="text-xs text-[var(--color-ink-muted)] transition-transform group-open:rotate-180">▾</span>
        </span>
      </summary>
      <div className="flex flex-col gap-3 border-t border-[var(--color-ink)]/8 px-4 pb-4 pt-3">
        <SummaryBody subtotal={subtotal} delivery={delivery} />
        <WishlistSuggestions max={2} className="border-t border-[var(--color-ink)]/8 pt-3" />
      </div>
    </details>
  );
}

/* ── Order placed: a celebration card with the order, the cash-on-delivery amount and delivery times ── */
const CONFETTI_COLORS = ["#3d3d3d", "#8a8a8a", "#d4d4d4", "#9a9a9a", "#2b2b2b", "#2a2a2a"];

function OrderPlaced({
  basePath,
  firstName,
  phone,
  orderNumber,
  items,
  subtotal,
  delivery,
  region,
}: {
  basePath: string;
  firstName: string;
  phone: string;
  orderNumber: string;
  items: ReturnType<typeof useCart>["items"];
  subtotal: number;
  delivery: DeliveryQuote;
  region: DeliveryRegion;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    window.scrollTo({ top: 0 });
    heading.current?.focus();
  }, []);

  const priced = delivery.status !== "unavailable";
  const cod = subtotal + delivery.charge;

  return (
    <div className="relative overflow-hidden bg-[var(--color-cream)] px-4 py-5 sm:py-10">
      <Confetti colors={CONFETTI_COLORS} />
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-80 bg-gradient-to-b from-[var(--brand)]/15 to-transparent" />

      <section
        aria-labelledby="order-placed-title"
        className="animate-pop-in relative mx-auto w-full max-w-lg rounded-[1.75rem] border border-[var(--color-ink)]/8 bg-white p-5 shadow-[0_40px_90px_-40px_rgba(17,17,17,0.45)] sm:p-7 md:max-w-4xl"
      >
        {/* Tick, thanks and order number */}
        <div className="flex flex-col items-center text-center md:flex-row md:gap-5 md:text-left">
          <div className="relative flex h-14 w-14 shrink-0 items-center justify-center">
            <span aria-hidden className="animate-ping-slow absolute inset-0 rounded-full bg-[var(--brand)]/25" />
            <span className="relative flex h-14 w-14 items-center justify-center rounded-full bg-[var(--brand)] text-white shadow-lg shadow-[var(--brand)]/30">
              <Check size={28} />
            </span>
          </div>
          <div className="mt-3 md:mt-0">
            <p className="text-[11px] font-bold uppercase tracking-[0.3em] text-[var(--brand)]">Order placed</p>
            <h1
              id="order-placed-title"
              ref={heading}
              tabIndex={-1}
              className="mt-1 text-2xl font-extrabold text-[var(--color-ink)] outline-none sm:text-3xl"
            >
              {firstName ? `Thank you, ${firstName}!` : "Thank you!"} 🎉
            </h1>
            <p className="mt-1 text-sm text-[var(--color-ink-muted)]">
              Your order has been placed. Order number{" "}
              <span className="font-mono font-bold tracking-wider text-[var(--color-ink)]">{orderNumber}</span>
            </p>
          </div>
        </div>

        <div className="mt-5 grid gap-4 md:grid-cols-2 md:gap-6">
          {/* What was ordered */}
          <div className="flex flex-col gap-3">
            <ul className="flex max-h-44 flex-col divide-y divide-[var(--color-ink)]/6 overflow-y-auto rounded-2xl border border-[var(--color-ink)]/8 px-3 md:max-h-60">
              {items.map((item) => (
                <li key={item.id} className="flex items-center gap-3 py-2.5">
                  <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-lg bg-[var(--color-beige)]">
                    <ProductImage preset="thumb" src={item.image} alt={item.name} fill sizes="44px" className="object-cover" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-[var(--color-ink)]">{item.name}</p>
                    <CartItemOptions item={item} qty={item.qty} />
                  </div>
                  <span className="shrink-0 text-sm font-bold">{formatNpr(item.price * item.qty)}</span>
                </li>
              ))}
            </ul>
            <div className="flex flex-col gap-1 px-1 text-sm">
              <div className="flex justify-between">
                <span className="text-[var(--color-ink-muted)]">Products</span>
                <span className="font-semibold">{formatNpr(subtotal)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--color-ink-muted)]">Delivery</span>
                <span className="font-semibold">
                  {delivery.status === "free" ? <span className="text-emerald-700">Free</span> : priced ? formatNpr(delivery.charge) : "We'll call to confirm"}
                </span>
              </div>
            </div>
          </div>

          {/* Amount, timing and what next */}
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-3 rounded-2xl bg-[var(--brand)] px-4 py-3.5 text-white">
              <span>
                <span className="block text-[11px] font-bold uppercase tracking-[0.2em] text-white/75">Cash on delivery</span>
                <span className="block text-xs text-white/80">Pay when your order arrives</span>
              </span>
              <span className="shrink-0 whitespace-nowrap text-right text-xl font-extrabold sm:text-2xl">
                {formatNpr(cod)}
                {!priced && <span className="block text-[11px] font-semibold text-white/80">+ delivery charge</span>}
              </span>
            </div>
            <DeliveryPromise region={region} />
            <p className="text-center text-xs leading-5 text-[var(--color-ink-muted)] md:text-left">
              {priced
                ? <>We&apos;ll call <span className="font-semibold text-[var(--color-ink)]">{phone}</span> if anything needs checking.</>
                : <>We&apos;ll call <span className="font-semibold text-[var(--color-ink)]">{phone}</span> to confirm your delivery charge.</>}
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <Button href={`${basePath}/shop`} fullWidth>
                Shop more
              </Button>
              <Button href={basePath || "/"} variant="outline" fullWidth>
                Back to home
              </Button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

/* ══════════════════════════════════════════
   Main CheckoutView
══════════════════════════════════════════ */
export default function CheckoutView() {
  const { basePath, brand } = useBrand();
  const cart = useCart();
  const totals = useBagTotals();
  const { updateOffers } = useOffers();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  /* steps: 0 = Contact, 1 = Delivery, 2 = Review, 3 = Order placed */
  const [step, setStep] = useState(0);

  /* form state */
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [address, setAddress] = useState("");
  const [shippingMethod, setShippingMethod] = useState<ShippingId>("confirm-by-phone");
  const [phone, setPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [showNotes, setShowNotes] = useState(false);
  const [orderNumber, setOrderNumber] = useState("");
  const [placedItems, setPlacedItems] = useState<ReturnType<typeof useCart>["items"]>([]);
  const [placedTotal, setPlacedTotal] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");

  /* Originals delivery, priced by Upaya for the chosen area */
  const isUpayaDelivery = brand === "originals";
  const [area, setArea] = useState<ShippingArea | null>(null);
  const [skipArea, setSkipArea] = useState(false);
  const [quote, setQuote] = useState<DeliveryQuote | null>(null);
  const [placedDelivery, setPlacedDelivery] = useState<DeliveryQuote>({ status: "unavailable", charge: 0 });
  const [placedRegion, setPlacedRegion] = useState<DeliveryRegion>("unknown");
  const cartItems = cart.items;

  useEffect(() => {
    // An empty bag has nothing to price (it empties right after an order is placed).
    if (!isUpayaDelivery || !area || cartItems.length === 0) return;
    let current = true;
    setQuote(null);
    fetch("/api/shipping/quote", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        brand: "originals",
        areaId: area.areaId,
        items: cartItems.map((item) => ({ productSlug: item.slug, quantity: item.qty })),
      }),
    })
      .then((res) => (res.ok ? (res.json() as Promise<DeliveryQuote>) : Promise.reject(new Error(String(res.status)))))
      .then((next) => {
        if (current) setQuote(next);
      })
      .catch(() => {
        if (current) setQuote({ status: "unavailable", charge: 0 });
      });
    return () => {
      current = false;
    };
  }, [isUpayaDelivery, area, cartItems]);

  if (!mounted) return <CheckoutSkeleton />;

  const fullName = `${firstName.trim()} ${lastName.trim()}`.trim();
  const items = cart.items;

  const subtotal = totals.subtotal;
  const freeNow = qualifiesForFreeShipping(subtotal, totals.freeDeliveryMin);
  const selectedMethod = SHIPPING_METHODS.find((m) => m.id === shippingMethod)!;
  const delivery: DeliveryState =
    !isUpayaDelivery || skipArea
      ? { kind: isUpayaDelivery && freeNow ? "free" : "confirm" }
      : !area
        ? { kind: "none" }
        : !quote
          ? { kind: "calculating" }
          : quote.status === "priced"
            ? { kind: "priced", charge: quote.charge }
            : quote.status === "free"
              ? { kind: "free" }
              : { kind: "confirm" };
  const shippingCost = delivery.kind === "priced" ? delivery.charge : selectedMethod.price;

  /* empty cart guard */
  if (items.length === 0 && step < 3) {
    return (
      <div className="min-h-screen max-w-xl mx-auto px-6 py-24 text-center flex flex-col items-center gap-5">
        <div className="w-20 h-20 rounded-full bg-[var(--brand-soft)] flex items-center justify-center text-3xl">🛍️</div>
        <h1 className="text-3xl font-bold text-[var(--color-ink)]">Nothing to check out</h1>
        <p className="text-[var(--color-ink-muted)]">Add some items to your cart first.</p>
        <Button href={basePath || "/"} size="lg">Continue shopping</Button>
      </div>
    );
  }

  /* order confirmed */
  if (step === 3) {
    return (
      <OrderPlaced
        basePath={basePath}
        firstName={firstName.trim()}
        phone={phone.trim()}
        orderNumber={orderNumber}
        items={placedItems}
        subtotal={placedTotal}
        delivery={placedDelivery}
        region={placedRegion}
      />
    );
  }

  const handleContactNext = (e: React.FormEvent) => {
    e.preventDefault();
    if (!firstName.trim() || !lastName.trim() || phoneDigits(phone) < 10 || phoneDigits(phone) > 15) {
      setSubmitError("Please enter your first name, last name and a valid phone number.");
      return;
    }
    setSubmitError("");
    setStep(1);
  };

  const handleShippingNext = (e: React.FormEvent) => {
    e.preventDefault();
    if (!address.trim()) {
      setSubmitError("Please enter your full address.");
      return;
    }
    if (delivery.kind === "calculating") return;
    if (delivery.kind === "none") {
      setSubmitError("Choose your hub location, or tell us you can't find it.");
      return;
    }
    setSubmitError("");
    cart.setShippingMethod({ id: selectedMethod.id, cost: shippingCost });
    setStep(2);
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    // Client-side guard for required fields (server validates again).
    if (
      !firstName.trim() ||
      !lastName.trim() ||
      phoneDigits(phone) < 10 ||
      phoneDigits(phone) > 15 ||
      !address.trim() ||
      items.length === 0
    ) {
      setSubmitError("Please complete your contact and delivery details.");
      setStep(0);
      return;
    }

    setSubmitError("");
    setSubmitting(true);

    try {
      // Saved on the server, which prices it and passes it to Rulify.
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          brand,
          customerName: fullName,
          whatsappNumber: phone.trim(),
          address: {
            street: address.trim(),
            country: "Nepal",
          },
          notes: notes.trim() || undefined,
          items: items.map((i) => ({
            productSlug: i.slug,
            name: i.name,
            quantity: i.qty,
            price: i.price,
            size: i.size,
            color: i.color,
          })),
          deliveryMethod: selectedMethod.label,
          paymentMethod: "Cash on delivery",
          areaId: isUpayaDelivery && !skipArea ? area?.areaId : undefined,
          // Where they came from (an ad, Instagram…), so Rulify can show what the ad sold.
          source: readVisitSource() ?? undefined,
          // What they were shown, so a changed price is confirmed before ordering.
          expected: { subtotal, delivery: delivery.kind === "free" ? "free" : delivery.kind === "priced" ? delivery.charge : null },
        }),
      });

      if (!res.ok) {
        // Sold out, too many orders or too large: the server's words say what to do.
        const problem = (await res.json().catch(() => null)) as {
          error?: unknown;
          code?: unknown;
          prices?: { slug: string; price: number; oldPrice?: number }[];
          offers?: Pick<ShopOffers, "deals" | "freeDeliveryMin">;
        } | null;
        if (problem?.code === "prices_changed" && problem.prices && problem.offers) {
          // New prices and offers; changing the bag also asks for a new delivery price.
          updateOffers(problem.offers);
          cart.setPrices(problem.prices);
        }
        if ([409, 413, 429].includes(res.status) && typeof problem?.error === "string") {
          setSubmitError(problem.error);
          return;
        }
        throw new Error(`Save failed (${res.status})`);
      }
      const { order, delivery: savedDelivery } = (await res.json()) as {
        order: { orderId: string; items: OrderItem[]; subtotal: number };
        delivery: DeliveryQuote;
      };

      setOrderNumber(order.orderId);
      setPlacedItems(
        items.map((item) => {
          const saved = order.items.find(
            (line) =>
              line.productSlug === item.slug &&
              line.size === item.size &&
              line.color === item.color,
          );
          return saved
            ? { ...item, name: saved.name, price: saved.price, qty: saved.quantity }
            : item;
        }),
      );
      setPlacedTotal(order.subtotal);
      setPlacedDelivery(savedDelivery);
      setPlacedRegion(isUpayaDelivery && !skipArea ? deliveryRegion(area?.hub) : "unknown");
      setStep(3);
      cart.clear();
    } catch (err) {
      console.error(err);
      // Stay on review with the cart intact, so the customer can try again.
      setSubmitError("We couldn't place your order. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const errorBox = submitError && (
    <div role="alert" className="rounded-xl border border-red-300 bg-red-50 px-4 py-2.5 text-sm font-medium text-red-700">
      {submitError}
    </div>
  );
  // The main button stays on screen on phones (sticks to the bottom while the step scrolls).
  const primaryButton =
    "sticky bottom-3 z-20 flex w-full items-center justify-center gap-2 rounded-2xl bg-[var(--brand)] py-3.5 text-sm font-extrabold uppercase tracking-widest text-white shadow-lg shadow-[var(--brand)]/25 transition-all hover:bg-[var(--brand-dark)] active:scale-[0.99] disabled:pointer-events-none disabled:opacity-60 lg:static lg:shadow-none";
  const backButton = "text-sm font-semibold text-[var(--color-ink-muted)] transition-colors hover:text-[var(--brand)]";
  const card = "flex flex-col gap-3.5 rounded-2xl border border-[var(--color-ink)]/8 bg-white p-4 sm:p-5";
  const region = isUpayaDelivery && area && !skipArea ? deliveryRegion(area.hub) : "unknown";

  return (
    <div className="min-h-screen bg-[var(--color-cream)]">
      <div className="mx-auto max-w-6xl px-4 py-4 sm:px-6 lg:py-7">
        {/* One slim row: back, title and steps */}
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <div className="flex items-center gap-3">
            <Link
              href={`${basePath}/cart`}
              aria-label="Back to your bag"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--color-ink)]/12 bg-white text-[var(--color-ink-muted)] transition-colors hover:text-[var(--brand)]"
            >
              <ArrowLeft size={16} />
            </Link>
            <h1 className="text-xl font-extrabold text-[var(--color-ink)] sm:text-2xl">Checkout</h1>
          </div>
          <StepBar current={step} />
        </div>

        <div className="mt-4 grid grid-cols-1 items-start gap-4 lg:mt-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-8">
          {/* ── Left: form area ── */}
          <div className="flex flex-col gap-4">
            <OrderSummaryBar subtotal={subtotal} delivery={delivery} />

            {/* ── STEP 0: Contact ── */}
            {step === 0 && (
              <form onSubmit={handleContactNext} className="flex flex-col gap-4">
                <div className={card}>
                  <h2 className="font-bold text-[var(--color-ink)]">Contact information</h2>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="flex flex-col gap-1">
                      <Label>First name *</Label>
                      <input
                        required
                        autoComplete="given-name"
                        value={firstName}
                        onChange={(e) => setFirstName(e.target.value)}
                        maxLength={45}
                        placeholder="Sita"
                        className={field}
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <Label>Last name *</Label>
                      <input
                        required
                        autoComplete="family-name"
                        value={lastName}
                        onChange={(e) => setLastName(e.target.value)}
                        maxLength={45}
                        placeholder="Shrestha"
                        className={field}
                      />
                    </div>
                  </div>
                  <div className="flex flex-col gap-1">
                    <Label>Phone number *</Label>
                    <input
                      type="tel"
                      inputMode="numeric"
                      required
                      autoComplete="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      maxLength={20}
                      placeholder="98XXXXXXXX"
                      className={field}
                    />
                    {(phoneDigits(phone) < 10 || phoneDigits(phone) > 15) && phone.length > 0 && (
                      <p className="mt-0.5 text-xs text-[var(--brand)]">
                        Enter a phone number with 10–15 digits, including the country code if needed.
                      </p>
                    )}
                  </div>
                </div>
                {errorBox}
                <button type="submit" className={primaryButton}>
                  Continue to delivery <ArrowRight size={17} />
                </button>
              </form>
            )}

            {/* ── STEP 1: Delivery details ── */}
            {step === 1 && (
              <form onSubmit={handleShippingNext} className="flex flex-col gap-4">
                <div className={card}>
                  <div className="flex items-center justify-between gap-3">
                    <h2 className="font-bold text-[var(--color-ink)]">Delivery details</h2>
                    <p className="min-w-0 truncate text-xs text-[var(--color-ink-muted)]">
                      {fullName} · {phone}{" "}
                      <button type="button" onClick={() => setStep(0)} className="font-semibold text-[var(--brand)] hover:underline">
                        Edit
                      </button>
                    </p>
                  </div>

                  <div className="flex flex-col gap-1">
                    <Label>Full address *</Label>
                    <textarea
                      required
                      rows={2}
                      autoComplete="street-address"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      maxLength={400}
                      placeholder="House number, street, area, city and a nearby landmark"
                      className={field + " resize-y"}
                    />
                  </div>

                  {isUpayaDelivery ? (
                    <div className="flex flex-col gap-2">
                      <Label>Hub location *</Label>
                      {skipArea ? (
                        <div className="rounded-xl bg-[var(--color-beige)]/60 px-4 py-3 text-sm text-[var(--color-ink-muted)]">
                          <p>{freeNow ? "Delivery is free. We'll call you to confirm where you are." : "We'll call you to confirm your delivery charge."}</p>
                          <button
                            type="button"
                            onClick={() => setSkipArea(false)}
                            className="mt-1 text-xs font-semibold text-[var(--brand)] hover:underline"
                          >
                            Choose a location instead
                          </button>
                        </div>
                      ) : (
                        <>
                          <DeliveryAreaPicker
                            near={address}
                            value={area}
                            onChange={(next) => {
                              setArea(next);
                              setQuote(null);
                              setSubmitError("");
                            }}
                          />
                          {area ? (
                            <p aria-live="polite" className="text-sm text-[var(--color-ink-muted)]">
                              {delivery.kind === "calculating" && "Calculating your delivery charge…"}
                              {delivery.kind === "priced" && (
                                <>
                                  Delivery by Upaya:{" "}
                                  <span className="font-bold text-[var(--color-ink)]">{formatNpr(delivery.charge)}</span>
                                </>
                              )}
                              {delivery.kind === "free" && (
                                <span className="font-bold text-emerald-700">Free delivery on this order</span>
                              )}
                              {delivery.kind === "confirm" &&
                                "We couldn't get a price for this location. We'll call you to confirm it."}
                            </p>
                          ) : (
                            <p className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--color-ink-muted)]">
                              <span>The nearest location sets your delivery charge.</span>
                              <button
                                type="button"
                                onClick={() => {
                                  setSkipArea(true);
                                  setSubmitError("");
                                }}
                                className="font-semibold text-[var(--brand)] hover:underline"
                              >
                                I can&apos;t find my location
                              </button>
                            </p>
                          )}
                        </>
                      )}
                      {delivery.kind !== "free" && !freeNow && (
                        <p className="text-xs text-[var(--color-ink-muted)]">
                          {freeDeliveryText(totals.freeDeliveryMin)}.
                        </p>
                      )}
                    </div>
                  ) : (
                    <div className="flex flex-col gap-2">
                      {SHIPPING_METHODS.map((m) => {
                        const active = shippingMethod === m.id;
                        return (
                          <button
                            key={m.id}
                            type="button"
                            aria-pressed={active}
                            onClick={() => setShippingMethod(m.id)}
                            className={`flex items-center gap-4 rounded-xl border-2 p-3.5 text-left transition-all ${
                              active ? "border-[var(--brand)] bg-[var(--brand)]/5" : "border-[var(--color-ink)]/10 hover:border-[var(--brand)]/40"
                            }`}
                          >
                            <div className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition-colors ${active ? "border-[var(--brand)]" : "border-[var(--color-ink)]/20"}`}>
                              {active && <div className="h-2.5 w-2.5 rounded-full bg-[var(--brand)]" />}
                            </div>
                            <div className="flex-1">
                              <p className="text-sm font-semibold text-[var(--color-ink)]">{m.label}</p>
                              <p className="text-xs text-[var(--color-ink-muted)]">{m.detail}</p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Cash on delivery is the only way to pay: shown chosen, and it can't be changed. */}
                <div className={card}>
                  <h2 className="font-bold text-[var(--color-ink)]">Payment method</h2>
                  <div role="radiogroup" aria-label="Payment method">
                    <div
                      role="radio"
                      aria-checked="true"
                      aria-disabled="true"
                      className="flex items-center gap-4 rounded-xl border-2 border-[var(--brand)] bg-[var(--brand)]/5 p-3.5"
                    >
                      <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 border-[var(--brand)]">
                        <div className="h-2.5 w-2.5 rounded-full bg-[var(--brand)]" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-[var(--color-ink)]">Cash on delivery</p>
                        <p className="text-xs text-[var(--color-ink-muted)]">Pay when your order arrives</p>
                      </div>
                      <Lock size={15} className="shrink-0 text-[var(--color-ink-muted)]" />
                    </div>
                  </div>
                </div>

                {errorBox}
                <button type="submit" disabled={delivery.kind === "calculating"} className={primaryButton}>
                  Continue to review <ArrowRight size={17} />
                </button>
                <button type="button" onClick={() => setStep(0)} className={backButton}>
                  ← Back
                </button>
              </form>
            )}

            {/* ── STEP 2: Review & place the order ── */}
            {step === 2 && (
              <form onSubmit={handlePlaceOrder} className="flex flex-col gap-4">
                <div className={card}>
                  <div className="flex items-center justify-between text-xs text-[var(--color-ink-muted)]">
                    <span className="font-semibold uppercase tracking-wider">Deliver to</span>
                    <button type="button" onClick={() => setStep(1)} className="font-semibold text-[var(--brand)] hover:underline">
                      Edit
                    </button>
                  </div>
                  <div className="text-sm leading-6">
                    <p className="font-semibold text-[var(--color-ink)]">
                      {fullName} <span className="font-normal text-[var(--color-ink-muted)]">· {phone}</span>
                    </p>
                    <p className="whitespace-pre-line break-words text-[var(--color-ink-muted)]">{address}</p>
                    <p className="text-[var(--color-ink-muted)]">
                      {isUpayaDelivery && area && !skipArea
                        ? `Upaya to ${area.title}${delivery.kind === "priced" ? ` · ${formatNpr(delivery.charge)}` : delivery.kind === "free" ? " · Free" : ""}`
                        : selectedMethod.label}
                    </p>
                  </div>

                  <div className="flex flex-col gap-1.5 border-t border-[var(--color-ink)]/8 pt-3 text-sm">
                    <p className="text-[var(--color-ink)]">
                      <span className="font-semibold">Cash on delivery</span>
                      <span className="text-[var(--color-ink-muted)]">
                        {delivery.kind === "confirm" ? " · we'll call to confirm the delivery charge" : " · pay when your order arrives"}
                      </span>
                    </p>
                    <p className="flex items-center gap-2 text-[var(--color-ink-muted)]">
                      <Truck size={15} className="shrink-0 text-[var(--brand)]" />
                      {deliveryLine(region)}
                    </p>
                  </div>

                  {notes || showNotes ? (
                    <div className="flex flex-col gap-1">
                      <Label>Order note (optional)</Label>
                      <textarea
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        maxLength={1000}
                        rows={2}
                        autoFocus={!notes}
                        placeholder="Delivery instructions, gift message…"
                        className={field + " resize-none"}
                      />
                    </div>
                  ) : (
                    <button type="button" onClick={() => setShowNotes(true)} className="self-start text-xs font-semibold text-[var(--brand)] hover:underline">
                      + Add a note
                    </button>
                  )}
                </div>

                {errorBox}
                <button type="submit" disabled={submitting || delivery.kind === "calculating"} className={primaryButton}>
                  {submitting
                    ? "Placing your order…"
                    : `Place order — ${formatNpr(subtotal + shippingCost)}${delivery.kind === "confirm" ? " + delivery" : ""}`}
                </button>
                <button type="button" onClick={() => setStep(1)} className={backButton}>
                  ← Back
                </button>
              </form>
            )}
          </div>

          {/* ── Right: order summary (desktop) ── */}
          <OrderSummary subtotal={subtotal} delivery={delivery} />
        </div>
      </div>
    </div>
  );
}
