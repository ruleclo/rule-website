import type { Brand, Product } from "@/types";
import { priceAfterDiscount } from "@/lib/pricing";
import { FREE_SHIPPING_THRESHOLD } from "@/lib/currency";

/**
 * Shop events ("Christmas Offer"), set up in admin → Events. This file holds
 * the rules, shared by the shop, checkout and admin. An event never changes a
 * product's stored price: its discount is worked out on top each time.
 */

export type EventScope = { kind: "all" | "categories" | "products"; categories: string[]; products: string[] };

export interface EventSettings {
  /** Which products the discount and the quantity deal cover. */
  scope: EventScope;
  /** `overrides`: a product's own amount (same unit), only when products are picked one by one. */
  discount: { on: boolean; unit: "percent" | "amount"; value: number; overrides: Record<string, number> };
  /** "Buy 3, save 10%": counts pieces of the event's products, mixed or the same. */
  deal: { on: boolean; minQty: number; percent: number };
  /** 0 = every order. */
  freeDelivery: { on: boolean; minSubtotal: number };
  look: {
    /** Welcome popup: the admin's own picture, or the built-in card made from the fields below. */
    design: "upload" | "built";
    /** The uploaded card, shown whole. */
    card: { url: string; width: number; height: number } | null;
    /** Adds the button under the uploaded card (its picture often has one already). */
    cardButton: boolean;
    image: string | null;
    /** Handwritten line at the top, e.g. "Happy New Year". */
    greeting: string;
    /** Very large text, e.g. "2027" or "20% OFF". */
    big: string;
    heading: string;
    text: string;
    button: string;
    href: string;
    background: string;
    color: string;
    /** Frame, greeting and big text (gold by default). */
    accent: string;
    /** String of lights along the top. */
    lights: boolean;
    effect: "none" | "snow" | "confetti";
    countdown: boolean;
  };
  /** Big screen on the home page. */
  welcome: { on: boolean };
  /** Small corner popup on other shop pages. */
  popup: { on: boolean; text: string };
  /** Replaces the thin strip above the menu. */
  bar: { on: boolean; text: string };
}

export type ShopEvent = {
  id: string;
  brand: Brand;
  name: string;
  status: "draft" | "published";
  starts_at: string;
  ends_at: string;
  settings: EventSettings;
  updated_at: string;
};

export type EventState = "draft" | "scheduled" | "live" | "ended";

export function eventState(e: Pick<ShopEvent, "status" | "starts_at" | "ends_at">, now = Date.now()): EventState {
  if (e.status !== "published") return "draft";
  if (now >= Date.parse(e.ends_at)) return "ended";
  return now >= Date.parse(e.starts_at) ? "live" : "scheduled";
}

/* ── Reading saved settings ───────────────────────────────────────── */

const HEX = /^#[0-9a-f]{6}$/i;

export const DEFAULT_SETTINGS: EventSettings = {
  scope: { kind: "all", categories: [], products: [] },
  discount: { on: false, unit: "percent", value: 10, overrides: {} },
  deal: { on: false, minQty: 3, percent: 10 },
  freeDelivery: { on: false, minSubtotal: 0 },
  look: {
    design: "upload",
    card: null,
    cardButton: false,
    image: null,
    greeting: "",
    big: "",
    heading: "",
    text: "",
    button: "Shop now",
    href: "/shop",
    background: "#111111",
    color: "#FFFFFF",
    accent: "#F2C661",
    lights: false,
    effect: "none",
    countdown: false,
  },
  welcome: { on: true },
  popup: { on: true, text: "" },
  bar: { on: false, text: "" },
};

const obj = (v: unknown) => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const str = (v: unknown, max: number, fallback = "") => (typeof v === "string" ? v.trim().slice(0, max) : fallback);
const num = (v: unknown, fallback: number) => (typeof v === "number" && Number.isFinite(v) ? v : fallback);
const list = (v: unknown) => (Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === "string" && x.length <= 120))] : []);
const oneOf = <T extends string>(v: unknown, options: readonly T[], fallback: T) => (options.includes(v as T) ? (v as T) : fallback);

/** A page of this shop only ("/shop"), so a button can't be pointed at another site. */
const shopPath = (v: unknown) => {
  const path = str(v, 200);
  return /^\/(?![/\\])[^\s\\]*$/.test(path) ? path : "/shop";
};

/** Settings in the expected shape, whatever is stored or sent. */
export function normalizeSettings(raw: unknown): EventSettings {
  const d = DEFAULT_SETTINGS;
  const r = obj(raw);
  const [scope, discount, deal, free, look, welcome, popup, bar] = (
    ["scope", "discount", "deal", "freeDelivery", "look", "welcome", "popup", "bar"] as const
  ).map((k) => obj(r[k]));
  const photo = (v: unknown) => (/^(https:\/\/|\/images\/)/.test(str(v, 500)) ? str(v, 500) : null);
  const card = obj(look.card);
  const cardUrl = photo(card.url);
  const side = (v: unknown, fallback: number) => (num(v, 0) > 0 ? num(v, 0) : fallback);
  const products = list(scope.products);
  return {
    scope: { kind: oneOf(scope.kind, ["all", "categories", "products"], "all"), categories: list(scope.categories), products },
    discount: {
      on: discount.on === true,
      unit: oneOf(discount.unit, ["percent", "amount"], "percent"),
      value: num(discount.value, 0),
      overrides: Object.fromEntries(
        Object.entries(obj(discount.overrides)).filter(
          (e): e is [string, number] => products.includes(e[0]) && typeof e[1] === "number" && Number.isFinite(e[1]),
        ),
      ),
    },
    deal: { on: deal.on === true, minQty: num(deal.minQty, 0), percent: num(deal.percent, 0) },
    freeDelivery: { on: free.on === true, minSubtotal: num(free.minSubtotal, 0) },
    look: {
      design: oneOf(look.design, ["upload", "built"], "upload"),
      card: cardUrl ? { url: cardUrl, width: side(card.width, 1080), height: side(card.height, 1500) } : null,
      cardButton: look.cardButton === true,
      image: photo(look.image),
      greeting: str(look.greeting, 32),
      big: str(look.big, 12),
      heading: str(look.heading, 80),
      text: str(look.text, 240),
      button: str(look.button, 30) || d.look.button,
      href: shopPath(look.href),
      background: HEX.test(String(look.background)) ? String(look.background) : d.look.background,
      color: HEX.test(String(look.color)) ? String(look.color) : d.look.color,
      accent: HEX.test(String(look.accent)) ? String(look.accent) : d.look.accent,
      lights: look.lights === true,
      effect: oneOf(look.effect, ["none", "snow", "confetti"], "none"),
      countdown: look.countdown === true,
    },
    welcome: { on: welcome.on === true },
    popup: { on: popup.on === true, text: str(popup.text, 120) },
    bar: { on: bar.on === true, text: str(bar.text, 90) },
  };
}

/** What's wrong with an event's settings, in words for the admin, or null. */
export function settingsProblem(s: EventSettings): string | null {
  const sells = s.discount.on || s.deal.on;
  if (!sells && !s.freeDelivery.on && !s.welcome.on && !s.popup.on && !s.bar.on)
    return "Turn on at least one part of the event: a discount, free delivery, or something customers see.";
  if (sells && s.scope.kind === "categories" && s.scope.categories.length === 0) return "Choose at least one category.";
  if (sells && s.scope.kind === "products" && s.scope.products.length === 0) return "Choose at least one product.";
  if (s.discount.on) {
    const values = [s.discount.value, ...(s.scope.kind === "products" ? Object.values(s.discount.overrides) : [])];
    if (s.discount.unit === "percent" && values.some((v) => v < 1 || v > 95)) return "Discounts must be between 1% and 95%.";
    if (s.discount.unit === "amount" && values.some((v) => v < 1 || v > 1_000_000)) return "Enter a discount of at least Rs 1.";
  }
  if (s.deal.on) {
    if (!Number.isInteger(s.deal.minQty) || s.deal.minQty < 2 || s.deal.minQty > 50) return "The quantity deal needs between 2 and 50 pieces.";
    if (s.deal.percent < 1 || s.deal.percent > 95) return "The quantity deal must save between 1% and 95%.";
  }
  if (s.freeDelivery.on && (s.freeDelivery.minSubtotal < 0 || s.freeDelivery.minSubtotal > 1_000_000))
    return "Enter a valid order amount for free delivery.";
  if (s.welcome.on && s.look.design === "upload" && !s.look.card) return "Upload the picture for the welcome popup, or choose “Design it here”.";
  if ((s.welcome.on || s.popup.on) && !s.look.heading) return "Add the offer name customers see.";
  if (s.bar.on && !s.bar.text) return "Add the text for the top bar.";
  return null;
}

/* ── Discounts ────────────────────────────────────────────────────── */

type Priced = Pick<Product, "id" | "price" | "oldPrice" | "categorySlug" | "tags">;

export function inScope(scope: EventScope, p: Pick<Product, "id" | "categorySlug" | "tags">): boolean {
  if (scope.kind === "all") return true;
  if (scope.kind === "products") return scope.products.includes(p.id);
  return scope.categories.includes(p.categorySlug) || (p.tags ?? []).some((t) => scope.categories.includes(t));
}

/** Full price: the crossed-out one when the product is already on sale. */
const fullPrice = (p: Pick<Product, "price" | "oldPrice">) => (p.oldPrice && p.oldPrice > p.price ? p.oldPrice : p.price);

/**
 * What an event makes a product cost, or null when it changes nothing. Taken off
 * the full price, so it never stacks on a sale; the lower price always wins.
 */
export function eventPrice(s: EventSettings, p: Priced): number | null {
  if (!s.discount.on || !inScope(s.scope, p)) return null;
  const value = (s.scope.kind === "products" ? s.discount.overrides[p.id] : undefined) ?? s.discount.value;
  const full = fullPrice(p);
  const price = s.discount.unit === "percent" ? priceAfterDiscount(full, value) : Math.round(full - value);
  return price >= 1 && price < p.price ? price : null;
}

/** Products at their event prices (the lowest, when events overlap). */
export function applyEventPrices<T extends Priced>(products: T[], events: Pick<ShopEvent, "settings">[]): T[] {
  const discounts = events.filter((e) => e.settings.discount.on);
  if (discounts.length === 0) return products;
  return products.map((p) => {
    const prices = discounts.map((e) => eventPrice(e.settings, p)).filter((n) => n !== null);
    return prices.length ? { ...p, price: Math.min(...prices), oldPrice: fullPrice(p) } : p;
  });
}

/* ── What the browser gets ────────────────────────────────────────── */

export type Deal = { minQty: number; percent: number; /** null = every product */ productIds: string[] | null };

/** The live offers a shop page needs, worked out on the server. */
export interface ShopOffers {
  deals: Deal[];
  /** Order amount that gets free delivery (0 = every order). */
  freeDeliveryMin: number;
  /** The event shown on the welcome screen and popup. */
  screen: { id: string; startsAt: string; endsAt: string; look: EventSettings["look"]; welcome: boolean; popup: boolean; popupText: string } | null;
  bar: { text: string; href: string; background: string; color: string; endsAt: string } | null;
}

export const NO_OFFERS: ShopOffers = { deals: [], freeDeliveryMin: FREE_SHIPPING_THRESHOLD, screen: null, bar: null };

/** `events`: live ones, the newest start first (it's the one shown when several overlap). */
export function offersFrom(events: ShopEvent[], products: Pick<Product, "id" | "categorySlug" | "tags">[]): ShopOffers {
  const shown = events.find((e) => e.settings.welcome.on || e.settings.popup.on);
  const bar = events.find((e) => e.settings.bar.on);
  return {
    deals: events
      .filter((e) => e.settings.deal.on)
      .map(({ settings: s }) => ({
        minQty: s.deal.minQty,
        percent: s.deal.percent,
        productIds: s.scope.kind === "all" ? null : products.filter((p) => inScope(s.scope, p)).map((p) => p.id),
      })),
    freeDeliveryMin: Math.min(
      FREE_SHIPPING_THRESHOLD,
      ...events.filter((e) => e.settings.freeDelivery.on).map((e) => e.settings.freeDelivery.minSubtotal),
    ),
    screen: shown
      ? {
          id: shown.id,
          startsAt: shown.starts_at,
          endsAt: shown.ends_at,
          look: shown.settings.look,
          welcome: shown.settings.welcome.on,
          popup: shown.settings.popup.on,
          popupText: shown.settings.popup.text,
        }
      : null,
    bar: bar
      ? {
          text: bar.settings.bar.text,
          href: bar.settings.look.href,
          background: bar.settings.look.background,
          color: bar.settings.look.color,
          endsAt: bar.ends_at,
        }
      : null,
  };
}

/* ── Quantity deals ───────────────────────────────────────────────── */

export type BagLine = { productId: string; price: number; qty: number };

/**
 * A bag's prices with quantity deals. The saving goes into each piece's price, so
 * an order's lines always add up to its total (Rulify reads the lines). Used by
 * the bag in the browser and by checkout on the server, so they always agree.
 */
export function priceBag(lines: BagLine[], deals: Deal[]) {
  const covers = (d: Deal, line: BagLine) => d.productIds === null || d.productIds.includes(line.productId);
  const counted = deals.map((deal) => ({
    deal,
    pieces: lines.reduce((n, line) => n + (covers(deal, line) ? line.qty : 0), 0),
  }));
  const reached = counted.filter((c) => c.pieces >= c.deal.minQty).map((c) => c.deal);

  let applied: Deal | null = null;
  const unitPrices = lines.map((line) => {
    let price = line.price;
    for (const deal of reached) {
      if (!covers(deal, line)) continue;
      const cheaper = priceAfterDiscount(line.price, deal.percent);
      if (cheaper >= 1 && cheaper < price) {
        price = cheaper;
        if (!applied || deal.percent > applied.percent) applied = deal;
      }
    }
    return price;
  });

  const before = lines.reduce((sum, line) => sum + line.price * line.qty, 0);
  const subtotal = lines.reduce((sum, line, i) => sum + unitPrices[i] * line.qty, 0);
  // The closest better deal, for "Add 1 more to save 10%".
  const next = counted
    .filter((c) => c.pieces > 0 && c.pieces < c.deal.minQty && c.deal.percent > ((applied as Deal | null)?.percent ?? 0))
    .map((c) => ({ deal: c.deal, need: c.deal.minQty - c.pieces }))
    .sort((a, b) => a.need - b.need || b.deal.percent - a.deal.percent)[0];

  return { unitPrices, subtotal, dealSavings: before - subtotal, applied: applied as Deal | null, next: next ?? null };
}

/* ── Dates (typed and shown in Nepal time) ────────────────────────── */

const NEPAL_OFFSET_MS = (5 * 60 + 45) * 60_000;

/** ISO time → "2026-12-25T10:00" for a date field, in Nepal time. */
export const toNepalInput = (iso: string) => new Date(Date.parse(iso) + NEPAL_OFFSET_MS).toISOString().slice(0, 16);

/** A date field's value, typed in Nepal time → ISO time, or null if it isn't a date. */
export function fromNepalInput(value: string): string | null {
  const ms = /^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(value) ? Date.parse(`${value}:00+05:45`) : NaN;
  return Number.isFinite(ms) ? new Date(ms).toISOString() : null;
}

export const formatNepalTime = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", {
    timeZone: "Asia/Kathmandu",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });

/* ── Admin helpers ────────────────────────────────────────────────── */

/** True when Supabase says the table isn't there: supabase/events.sql hasn't been run. */
export function eventsNeedSetup(error: { code?: string; message?: string } | null) {
  if (!error) return false;
  return ["42P01", "PGRST205"].includes(error.code ?? "") || /could not find the table/i.test(error.message ?? "");
}

/** "20% off · buy 3, save 10% · free delivery", for the events list. */
export function eventSummary(s: EventSettings): string {
  const parts: string[] = [];
  if (s.discount.on) {
    // Products with their own discount: show the range, "15–30% off".
    const own = s.scope.kind === "products" ? s.scope.products.map((id) => s.discount.overrides[id] ?? s.discount.value) : [];
    const values = own.length ? own : [s.discount.value];
    const [low, high] = [Math.min(...values), Math.max(...values)];
    const amount = low === high ? `${low}` : `${low}–${high}`;
    parts.push(s.discount.unit === "percent" ? `${amount}% off` : `Rs ${amount} off`);
  }
  if (s.deal.on) parts.push(`buy ${s.deal.minQty}, save ${s.deal.percent}%`);
  if (s.freeDelivery.on) parts.push(s.freeDelivery.minSubtotal > 0 ? `free delivery over Rs ${s.freeDelivery.minSubtotal}` : "free delivery");
  if (parts.length === 0) return "Screens only, no discount";
  const text = parts.join(" · ");
  return text[0].toUpperCase() + text.slice(1);
}

/** The year a New Year event made now is for. */
const comingYear = () => String(new Date(Date.now() + 183 * 86_400_000).getFullYear());

type Template = { key: string; label: string; name: string; look: Partial<EventSettings["look"]>; popup: string; bar: string };

/** Starting points for a new event; everything can be changed afterwards. */
export const EVENT_TEMPLATES: Template[] = [
  {
    key: "christmas",
    label: "Christmas",
    name: "Christmas Offer",
    look: { greeting: "Merry Christmas", heading: "Christmas Sale", text: "Warm layers, lower prices", background: "#0F4A33", color: "#FFFFFF", lights: true, effect: "snow", countdown: true },
    popup: "Our Christmas offer is on.",
    bar: "Christmas Offer is on now",
  },
  {
    key: "dashain",
    label: "Dashain",
    name: "Dashain Offer",
    look: { greeting: "Happy Dashain", heading: "Dashain Sale", text: "Festival prices for the whole family", background: "#A3260F", color: "#FFF3D6", lights: true, effect: "confetti", countdown: true },
    popup: "Our Dashain offer is on.",
    bar: "Dashain Offer is on now",
  },
  {
    key: "new-year",
    label: "New Year",
    name: "New Year Offer",
    look: { greeting: "Happy New Year", big: comingYear(), heading: "New Year Sale", text: "Start the year with something new", background: "#8E1220", color: "#FFFFFF", lights: true, effect: "confetti", countdown: true },
    popup: "Our New Year offer is on.",
    bar: "New Year Offer is on now",
  },
  {
    key: "flash",
    label: "Flash Sale",
    name: "Flash Sale",
    look: { heading: "Flash Sale", text: "Until the timer runs out", background: "#111111", color: "#FFFFFF", effect: "none", countdown: true },
    popup: "The flash sale is on.",
    bar: "Flash Sale is on now",
  },
  { key: "blank", label: "Blank", name: "", look: {}, popup: "", bar: "" },
];
