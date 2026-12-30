import assert from "node:assert/strict";
import { test } from "node:test";
import {
  applyEventPrices,
  eventSummary,
  DEFAULT_SETTINGS,
  eventPrice,
  eventState,
  fromNepalInput,
  normalizeSettings,
  offersFrom,
  priceBag,
  settingsProblem,
  toNepalInput,
  type ShopEvent,
} from "@/lib/events";

// The rules that decide what customers pay. Run by `npm test`, and before every build.
const mk = (o: object) => normalizeSettings({ ...DEFAULT_SETTINGS, ...o });
const off = (value: number, more: object = {}) => mk({ discount: { on: true, unit: "percent", value, overrides: {} }, ...more });
const p = (id: string, price: number, oldPrice?: number, categorySlug = "a") => ({ id, price, oldPrice, categorySlug, tags: ["extra"] });

test("lower price wins, never stacks", () => {
  assert.equal(eventPrice(off(20), p("x", 2000)), 1600);
  assert.equal(eventPrice(off(10), p("x", 1500, 2000)), null); // 1800 is worse than 1500
  assert.equal(eventPrice(off(30), p("x", 1500, 2000)), 1400); // off 2000, not 1500
  const [r] = applyEventPrices([p("x", 1500, 2000)], [{ settings: off(30) }, { settings: off(40) }]);
  assert.deepEqual([r.price, r.oldPrice], [1200, 2000]);
});
test("amount off never goes to zero or below", () => {
  const s = mk({ discount: { on: true, unit: "amount", value: 500, overrides: {} } });
  assert.equal(eventPrice(s, p("x", 500)), null);
  assert.equal(eventPrice(s, p("x", 300)), null);
  assert.equal(eventPrice(s, p("x", 501)), 1);
});
test("scope and own amounts", () => {
  const s = mk({ scope: { kind: "products", products: ["x", "y"] }, discount: { on: true, unit: "percent", value: 10, overrides: { y: 50, z: 90 } } });
  assert.equal(eventPrice(s, p("x", 1000)), 900);
  assert.equal(eventPrice(s, p("y", 1000)), 500);
  assert.equal(eventPrice(s, p("z", 1000)), null);
  const c = off(10, { scope: { kind: "categories", categories: ["extra"] } });
  assert.equal(eventPrice(c, p("x", 1000, undefined, "b")), 900); // "also show in" category
});
test("buy 3 save 10%", () => {
  const deals = [{ minQty: 3, percent: 10, productIds: ["x", "y"] }];
  const line = (productId: string, price: number, qty: number) => ({ productId, price, qty });
  const two = priceBag([line("x", 1000, 2), line("z", 1000, 5)], deals);
  assert.equal(two.subtotal, 7000);
  assert.equal(two.next?.need, 1);
  const three = priceBag([line("x", 1000, 2), line("y", 333, 1), line("z", 1000, 1)], deals);
  assert.deepEqual(three.unitPrices, [900, 300, 1000]);
  assert.equal(three.subtotal, 3100);
  assert.equal(three.dealSavings, 233);
  const best = priceBag([line("x", 1000, 5)], [...deals, { minQty: 5, percent: 20, productIds: null }]);
  assert.equal(best.subtotal, 4000); // the better deal, not both
});
test("free delivery takes the most generous", () => {
  const e = (min: number) => ({ settings: mk({ freeDelivery: { on: true, minSubtotal: min } }) }) as ShopEvent;
  assert.equal(offersFrom([e(9000)], []).freeDeliveryMin, 5000);
  assert.equal(offersFrom([e(2000), e(0)], []).freeDeliveryMin, 0);
});
test("state and Nepal time", () => {
  const e = { status: "published" as const, starts_at: "2026-12-24T18:15:00Z", ends_at: "2026-12-26T18:15:00Z" };
  assert.equal(eventState(e, Date.parse("2026-12-24T18:14:59Z")), "scheduled");
  assert.equal(eventState(e, Date.parse("2026-12-24T18:15:00Z")), "live");
  assert.equal(eventState(e, Date.parse("2026-12-26T18:15:00Z")), "ended");
  assert.equal(fromNepalInput("2026-12-25T00:00"), "2026-12-24T18:15:00.000Z");
  assert.equal(toNepalInput("2026-12-24T18:15:00.000Z"), "2026-12-25T00:00");
});
test("bad input is cleaned or refused", () => {
  assert.equal(normalizeSettings({ look: { href: "//evil.com" } }).look.href, "/shop");
  assert.equal(normalizeSettings({ look: { href: "/\\evil.com" } }).look.href, "/shop");
  assert.equal(normalizeSettings({ look: { background: "red;x" } }).look.background, "#111111");
  assert.equal(normalizeSettings(null).discount.on, false);
  assert.match(settingsProblem(off(0))!, /between 1%/);
  assert.match(settingsProblem(off(100))!, /between 1%/);
  assert.match(settingsProblem(off(NaN))!, /between 1%/);
  assert.match(settingsProblem(off(10, { scope: { kind: "products", products: [] } }))!, /at least one product/);
});
test("different products, different discounts", () => {
  const s = mk({
    scope: { kind: "products", products: ["hoodie", "tee", "cap"] },
    discount: { on: true, unit: "percent", value: 20, overrides: { tee: 15, cap: 60 } },
  });
  assert.deepEqual(
    applyEventPrices([p("hoodie", 2000), p("tee", 1000), p("cap", 500), p("sock", 100)], [{ settings: s }]).map((x) => x.price),
    [1600, 850, 200, 100],
  );
  assert.equal(eventSummary(s), "15–60% off");
});
test("a welcome popup needs its card", () => {
  const s = mk({ look: { design: "upload", heading: "Sale" }, welcome: { on: true } });
  assert.match(settingsProblem(s)!, /Upload the picture/);
  assert.equal(settingsProblem(mk({ look: { design: "built", heading: "Sale" }, welcome: { on: true } })), null);
});
test("a deal never makes lines and total disagree", () => {
  for (const price of [1, 7, 333, 999, 1499]) {
    const lines = [{ productId: "x", price, qty: 3 }, { productId: "y", price: price + 1, qty: 2 }];
    const bag = priceBag(lines, [{ minQty: 3, percent: 7, productIds: null }]);
    assert.equal(bag.subtotal, bag.unitPrices[0] * 3 + bag.unitPrices[1] * 2);
    assert.ok(bag.unitPrices.every((n) => Number.isInteger(n) && n >= 1));
  }
});
