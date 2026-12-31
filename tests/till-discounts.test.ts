import assert from "node:assert/strict";
import { test } from "node:test";
import { DEFAULT_SETTINGS, normalizeSettings } from "@/lib/events";
import { tillDiscounts } from "@/lib/till-discounts";

// What Rulify's till is told to take off.
const event = (value: number, ends_at: string, more: object = {}) => ({
  ends_at,
  settings: normalizeSettings({ ...DEFAULT_SETTINGS, discount: { on: true, unit: "percent", value, overrides: {} }, ...more }),
});
const p = (id: string, price: number, oldPrice?: number) => ({ id, slug: id, name: id, price, oldPrice, categorySlug: "a", tags: [] });

test("only discounted products are sent, at the website's price", () => {
  assert.deepEqual(tillDiscounts([p("x", 1000)], []), []);
  const [d] = tillDiscounts([p("x", 1230)], [event(5, "2027-01-05T00:00:00Z")]);
  assert.deepEqual([d.percent, d.fullPrice, d.price, d.endsAt], [5, 1230, 1169, "2027-01-05T00:00:00Z"]);
});
test("a sale price set on the product has no end", () => {
  const [d] = tillDiscounts([p("x", 800, 1000)], [event(10, "2027-01-05T00:00:00Z")]);
  assert.deepEqual([d.percent, d.price, d.endsAt], [20, 800, null]);
});
test("a saving that isn't a whole % is sent in rupees", () => {
  const [d] = tillDiscounts([p("x", 1999, 2350)], []);
  assert.deepEqual([d.percent, d.fullPrice - d.price], [null, 351]);
});
test("overlapping events: the lowest price, until the last event giving it ends", () => {
  const [d] = tillDiscounts([p("x", 1000)], [event(10, "2027-02-01T00:00:00Z"), event(20, "2027-01-03T00:00:00Z"), event(20, "2027-01-05T00:00:00Z")]);
  assert.deepEqual([d.percent, d.endsAt], [20, "2027-01-05T00:00:00Z"]);
});
