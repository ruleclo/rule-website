import { after, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createOrder, isSupabaseConfigured } from "@/lib/orders";
import { createClient } from "@/utils/supabase/server";
import { serviceClient } from "@/utils/supabase/service";
import { clientIp, rateLimit, tooManyRequests } from "@/lib/rate-limit";
import type { CreateOrderInput } from "@/types/order";
import { getCheckoutPricing } from "@/lib/catalog-server";
import { formatNpr } from "@/lib/currency";
import { priceBag, type BagLine } from "@/lib/events";
import { syncStorefrontWithEvents } from "@/lib/storefront-refresh";
import { quoteDelivery } from "@/lib/delivery";
import { rulifyMatch, listRulifyProducts, liveStockFor, liveStockOn, sendOrderToRulify } from "@/lib/rulify";
import { stockLeft } from "@/lib/stock";
import { PHONE_CONFIRM_DELIVERY_METHOD, UPAYA_DELIVERY_METHOD } from "@/lib/shipping";

// Orders write to the filesystem (local fallback) / external DB — never static.
export const dynamic = "force-dynamic";

function isNonEmpty(v: unknown): v is string {
  return typeof v === "string" && v.trim().length > 0;
}

// Longest accepted text, in characters. The checkout form stops at these too.
const MAX = { name: 100, phone: 30, email: 254, street: 400, country: 60, notes: 1000, method: 80 };
const MAX_LINES = 50;
const MAX_BODY_BYTES = 32_000;
// Per visitor address. Loose, because many phones on one mobile network share an address.
const ORDERS_PER_WINDOW = 20;
const ORDER_WINDOW_MS = 10 * 60 * 1000;

const tooLong = (v: unknown, max: number) => typeof v === "string" && v.length > max;

/** The visitor's source sent by the browser: known keys only, short strings only. */
function cleanSource(raw: unknown) {
  if (!raw || typeof raw !== "object") return undefined;
  const r = raw as Record<string, unknown>;
  const text = (v: unknown, n = 80) => (typeof v === "string" && v.trim() ? v.trim().slice(0, n) : undefined);
  const source = text(r.source);
  if (!source) return undefined;
  return { source, medium: text(r.medium), campaign: text(r.campaign), content: text(r.content), landing: text(r.landing, 120), at: text(r.at, 40) };
}

export async function POST(req: Request) {
  const limit = rateLimit("orders", clientIp(req.headers), ORDERS_PER_WINDOW, ORDER_WINDOW_MS);
  if (!limit.ok) {
    return tooManyRequests(limit.retryAfterSeconds, "Too many orders from this connection. Please wait a few minutes, or contact us.");
  }

  let body: Partial<CreateOrderInput> & { areaId?: unknown; source?: unknown; expected?: unknown };
  try {
    const raw = await req.text();
    if (raw.length > MAX_BODY_BYTES) {
      return NextResponse.json({ error: "This order is too large. Please split it into smaller orders, or contact us." }, { status: 413 });
    }
    body = JSON.parse(raw);
    if (!body || typeof body !== "object") throw new Error("not an object");
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const brand = body.brand;
  if (brand !== "originals") {
    return NextResponse.json(
      { error: "Invalid brand." },
      { status: 422 },
    );
  }
  const errors: string[] = [];
  if (!isNonEmpty(body.customerName) || tooLong(body.customerName, MAX.name)) errors.push("customerName");
  if (!isNonEmpty(body.whatsappNumber) || tooLong(body.whatsappNumber, MAX.phone)) errors.push("whatsappNumber");
  const phoneDigits = isNonEmpty(body.whatsappNumber)
    ? body.whatsappNumber.replace(/\D/g, "").length
    : 0;
  if (phoneDigits < 10 || phoneDigits > 15) errors.push("whatsappNumber");
  const addr = body.address;
  if (!addr || typeof addr !== "object" || !isNonEmpty(addr.street) || tooLong(addr.street, MAX.street) || tooLong(addr.country, MAX.country)) {
    errors.push("address");
  }
  if (!Array.isArray(body.items) || body.items.length === 0 || body.items.length > MAX_LINES) {
    errors.push("items");
  }
  if (tooLong(body.notes, MAX.notes)) errors.push("notes");
  if (body.email !== undefined && body.email !== null && body.email !== "" &&
      (!isNonEmpty(body.email) || tooLong(body.email, MAX.email) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email.trim()))) {
    errors.push("email");
  }
  if (tooLong(body.deliveryMethod, MAX.method)) errors.push("deliveryMethod");
  if (tooLong(body.paymentMethod, MAX.method)) errors.push("paymentMethod");

  if (errors.length > 0) {
    return NextResponse.json(
      { error: "Missing or invalid fields.", fields: errors },
      { status: 422 },
    );
  }

  // Asked now, used further down: Rulify is far away, so it answers while prices are read.
  const liveStock = liveStockOn() ? listRulifyProducts({ fresh: true }) : null;

  // Event prices as of this second. If the saved shop pages are behind, rebuild them.
  const { catalog, offers, changed } = await getCheckoutPricing(brand);
  await syncStorefrontWithEvents(changed);

  const items: CreateOrderInput["items"] = [];
  const lines: BagLine[] = [];
  for (const [index, requested] of body.items!.entries()) {
    if (!requested || typeof requested !== "object" || !isNonEmpty(requested.productSlug) || requested.productSlug.length > 120) {
      errors.push(`items.${index}.productSlug`);
      continue;
    }
    const product = catalog.getProduct(brand, requested.productSlug);
    if (!product) {
      errors.push(`items.${index}.productSlug`);
      continue;
    }
    if (!Number.isInteger(requested.quantity) || requested.quantity < 1 || requested.quantity > 99) {
      errors.push(`items.${index}.quantity`);
      continue;
    }
    if (
      (product.sizes?.length && (!isNonEmpty(requested.size) || !product.sizes.includes(requested.size))) ||
      (requested.size && !product.sizes?.includes(requested.size))
    ) {
      errors.push(`items.${index}.size`);
      continue;
    }
    if (
      product.colors?.length &&
      (!isNonEmpty(requested.color) ||
        !product.colors.some((color) => color.label === requested.color))
    ) {
      errors.push(`items.${index}.color`);
      continue;
    }

    lines.push({ productId: product.id, price: product.price, qty: requested.quantity });
    items.push({
      productSlug: product.slug,
      name: product.name,
      quantity: requested.quantity,
      price: product.price,
      size: requested.size,
      color: product.colors?.length ? requested.color : undefined,
    });
  }

  if (errors.length > 0) {
    return NextResponse.json(
      { error: "Some product or variant details are invalid. Please check your selections.", fields: errors },
      { status: 422 },
    );
  }

  // Quantity deals go into each line's price, so the lines add up to the total (Rulify reads the lines).
  const priced = priceBag(lines, offers.deals);
  items.forEach((item, i) => {
    item.price = priced.unitPrices[i];
  });

  const subtotal = priced.subtotal;
  // Priced here rather than trusted from the browser. Started before the stock check, for the same reason.
  const quoting = quoteDelivery({
    brand,
    subtotal,
    pieces: items.reduce((sum, item) => sum + item.quantity, 0),
    areaId: body.areaId,
    freeDeliveryMin: offers.freeDeliveryMin,
  });

  // Live stock: nothing sells beyond what Rulify has right now. If Rulify
  // can't be reached the order still goes through (the team confirms by phone).
  if (liveStock) {
    const live = await liveStock;
    if (live) {
      const wanted = new Map<string, { label: string; left: number; qty: number }>();
      for (const item of items) {
        const product = catalog.getProduct(brand, item.productSlug);
        const k = product && liveStockFor(product.slug) ? rulifyMatch(live, product) : undefined;
        if (!k) continue;
        const left = stockLeft({ total: k.stock, variants: k.variants }, item.size, item.color);
        if (left === null) continue;
        const key = `${item.productSlug}|${item.size ?? ""}|${item.color ?? ""}`.toLowerCase();
        const variant = [item.size, item.color].filter(Boolean).join(" · ");
        const entry = wanted.get(key) ?? { label: variant ? `${item.name} (${variant})` : item.name, left, qty: 0 };
        entry.qty += item.quantity;
        wanted.set(key, entry);
      }
      const short = [...wanted.values()].filter((w) => w.qty > w.left);
      if (short.length > 0) {
        const list = short.map((w) => (w.left <= 0 ? `${w.label} just sold out` : `only ${w.left} of ${w.label} left`));
        return NextResponse.json(
          { error: `Sorry, ${list.join("; ")}. Please update your bag and try again.`, fields: ["items"] },
          { status: 409 },
        );
      }
    }
  }

  const delivery = await quoting;

  // Never charge more than the customer was shown (an offer ended while they were
  // checking out, say): they see the new total first. Paying less needs no question.
  const expected = (body.expected && typeof body.expected === "object" ? body.expected : {}) as Record<string, unknown>;
  const costsMore =
    (typeof expected.subtotal === "number" && subtotal > expected.subtotal) ||
    (expected.delivery === "free" && delivery.status !== "free") ||
    (typeof expected.delivery === "number" && delivery.status === "priced" && delivery.charge > expected.delivery);
  if (costsMore) {
    return NextResponse.json(
      {
        error: `Prices or delivery changed while you were checking out. Your products now come to ${formatNpr(subtotal)}. Please check the new total, then place your order.`,
        code: "prices_changed",
        prices: items.map((item) => {
          const product = catalog.getProduct(brand, item.productSlug)!;
          return { slug: product.slug, price: product.price, oldPrice: product.oldPrice };
        }),
        offers: { deals: offers.deals, freeDeliveryMin: offers.freeDeliveryMin },
      },
      { status: 409 },
    );
  }

  const deliveryCharge = delivery.charge;
  const hasCourierPrice = delivery.area !== null && delivery.status !== "unavailable";

  try {
    // The secret key once it's set (see utils/supabase/service.ts); the public key until then.
    const supabase = isSupabaseConfigured
      ? (serviceClient() ?? createClient(await cookies()))
      : undefined;

    const order = await createOrder(
      {
      brand,
      customerName: body.customerName!.trim(),
      whatsappNumber: body.whatsappNumber!.trim(),
      email: isNonEmpty(body.email) ? body.email.trim() : undefined,
      address: {
        street: addr!.street.trim(),
        country: isNonEmpty(addr!.country) ? addr!.country.trim() : "Nepal",
        ...(cleanSource(body.source) && { source: cleanSource(body.source) }),
        ...(delivery.area && {
          upayaAreaId: delivery.area.areaId,
          upayaLocationId: delivery.area.locationId,
          upayaAreaTitle: delivery.area.title,
          upayaHub: delivery.area.hub ?? undefined,
        }),
      },
      notes: isNonEmpty(body.notes) ? body.notes.trim() : undefined,
      items,
      subtotal,
      deliveryCharge,
      total: subtotal + deliveryCharge,
      deliveryMethod:
        brand === "originals"
          ? hasCourierPrice
            ? UPAYA_DELIVERY_METHOD
            : PHONE_CONFIRM_DELIVERY_METHOD
          : isNonEmpty(body.deliveryMethod)
            ? body.deliveryMethod
            : undefined,
      paymentMethod: isNonEmpty(body.paymentMethod)
        ? body.paymentMethod
        : undefined,
      },
      supabase,
    );

    // Runs after the reply, so the customer never waits on Rulify.
    after(() => sendOrderToRulify(order));

    return NextResponse.json(
      { order, delivery: { status: delivery.status, charge: delivery.charge } },
      { status: 201 },
    );
  } catch (err) {
    // create_order's own limit (supabase/security_lockdown.sql): one number, many orders.
    if (err instanceof Error && err.message.includes("too_many_orders")) {
      return NextResponse.json(
        { error: "You've placed several orders in the last hour. Please message us on WhatsApp to add to them." },
        { status: 429 },
      );
    }
    console.error("[orders] failed to save order:", err);
    return NextResponse.json(
      { error: "We couldn't save your order. Please try again." },
      { status: 500 },
    );
  }
}
