# 08 — Delivery pricing and Rulify

## Delivery pricing (Originals only)
- Checkout step 1 asks only for first name, last name and phone. Step 2 asks for the full address and an Upaya hub location (`components/DeliveryAreaPicker.tsx`). An order stores just that address and hub location.
- Areas are saved to `public/data/delivery-areas.tsv` at each build (`scripts/build-delivery-areas.mjs`) and searched in
  the browser (`lib/delivery-areas.ts`). `lib/upaya.ts` reads prices. It is server-only and never books a parcel; bookings are made from Rulify.
- `lib/delivery.ts` → `quoteDelivery()` decides the charge. `/api/orders` calls it again, so the browser can't set a price.
- Orders at or over `FREE_SHIPPING_THRESHOLD` in `lib/currency.ts` are free.
- If Upaya has no price (some destinations return server errors) or the customer can't find their area, the order still goes through (delivery method `PHONE_CONFIRM_DELIVERY_METHOD`) and the team calls the customer to confirm the charge.
- The catalogue has no product weights, so `PIECE_WEIGHT_KG` in `lib/shipping.ts` estimates each piece.
- Upaya answers 500 to any request without a `User-Agent`; Cloudflare doesn't add one, so `lib/upaya.ts` does.
- Upaya's `/order-rates` fails unless `length`, `breadth` and `height` are sent, although its documentation says they're optional.
- Living & Decor (not live) has no Upaya pricing: the team confirms delivery by phone.

## Placing an order (no WhatsApp)
- Payment is cash on delivery. The delivery step shows a "Payment method" card with Cash on delivery chosen
  and locked (no other option), and the order is sent with `paymentMethod: "Cash on delivery"`.
  Checkout never opens WhatsApp: "Place order" saves the order and shows the
  order-placed card in `components/CheckoutView.tsx` (`OrderPlaced`) with confetti (`components/Confetti.tsx`,
  canvas, skipped for reduced motion), the items, the cash-on-delivery amount, delivery times and "Shop more"
  (goes to the shop's `/shop`).
- Delivery times live in `DELIVERY_TIME` in `lib/shipping.ts`: inside Kathmandu Valley within 24 hours,
  outside 2–3 days at most. `deliveryRegion(hub)` marks the customer's own row: Upaya's "Kathmandu Hub" and
  "Gongabu HUB" are the valley; Pharping (valley edge) and odd hubs stay unmarked.
- The same promise is written on product pages (`ProductDetail`, `ProductTabs`) and the shop page strip.
- The API still names the phone field `whatsappNumber`, and orders are stored with status "Pending WhatsApp";
  both are internal names only.

## Orders appearing in Rulify
- After an order is saved, `/api/orders` calls `lib/rulify.ts`, which posts it to Rulify's `/api/website-orders`. Rulify tags it Website and keeps the
  website's order number (RULE-YYYYMMDD-NNNN) as its own; orders made in Rulify are numbered RULE-YYYYMMDD-NNN.
- It's safe to repeat: Rulify ignores an order id it already has.
- The customer's order never depends on this. Rulify's Sync Website button catches up on anything missed.
- **Stock only moves for items Rulify recognises.** Each line is matched to a Rulify product by a SKU equal to the
  website's URL name (e.g. `dual-tone-hoodie`), else by product name, ignoring capitals, spaces and punctuation
  (Rulify's `lib/websiteOrders.ts`). Anything else becomes an "Unmatched Website Item" placeholder, stock isn't
  reduced, and Rulify shows a "Website item not in inventory" warning.
- Each Rulify sale item keeps its size/colour as text (`SaleItem.variant`, "L · Navy", size first) and the sale keeps
  the customer's note. Receipts, labels, the POS, customer pages and notifications spell it out as
  "Colour: Navy · Size: L" (`itemOptionsText()` / `itemName()` in Rulify's `lib/orders.ts`). On the website, the cart
  drawer, cart page and checkout show the full name with "Colour ● Navy  Size L" (`components/CartItemOptions.tsx`).

## Product names come from the admin
- Saving a product in `/admin` calls `syncProductToRulify()` (`lib/rulify.ts`) → Rulify's `/api/website-products`.
  Rulify updates that product's name, price and photo (found by `catalog_products.rulify_product_id`, else
  SKU = URL name), or creates it with stock 0. Stock and cost price stay Rulify's own. A failed sync never
  blocks the save; saving the product again retries it.
- `/admin/products` lists Rulify products that aren't on the website yet ("In Rulify, not on the website yet"):
  `GET /api/website-products` on Rulify, minus any linked by `rulify_product_id`, whose SKU equals a website URL
  name, or with the same name. "Add to website" opens `/admin/products/new?rulify=<id>` with the name, URL name and
  price filled in and the Rulify link set, so saving updates that Rulify product instead of creating a second one.

## Sizes, colours and live stock
- Rulify keeps stock per size/colour in `ProductVariant` (Rulify's `lib/variants.ts`); a product's `Stock` row is the
  sum of its variants. Website orders and POS sales take from the exact size/colour (`SaleItem.variantId`).
  Admin product saves send `sizes`/`colors`; Rulify creates the missing combinations at 0 (not for a product that
  has stock but no sizes yet: staff get a notification to split it).
- **Names must match the website** (e.g. `M`, `Noir`). A website order for a size/colour Rulify doesn't have
  reduces nothing and raises "Website size not in inventory".
- Live stock on the website: `RULIFY_LIVE_STOCK` in `.env.local`: `true` = every product, a comma-separated list of
  URL names (e.g. `pu-leather-jacket`) = just those, to try it before every product's stock is entered (a product
  with nothing entered would show as sold out), `false` = off (`liveStockFor()` in `lib/rulify.ts`).
  Then `getCatalog()` attaches each product's stock (Rulify list cached 3 hours), cards and product pages show
  sold-out sizes/colours (`lib/stock.ts`), and `/api/orders` re-checks fresh stock and answers 409 when something
  sold out. If Rulify can't be reached, products show as available and orders go through.
- Below 5 left (`LOW_STOCK` = 4, `isLowStock()`): size buttons get an "N left" badge, the picked size/colour says
  "Almost sold out · only N left in L, Black" (else "In stock"), and the phone buy bar shows "Only N left". Add to bag
  stops at what's left ("The last one is already in your bag."). Living & Decor's page does the same for the product
  as a whole. Rulify's size × colour table shades the same counts amber.

## One shop in Rulify
- Rule sells clothing only, so Rulify has no shop switch: `lib/shop.ts` always answers "all", and products
  sent from the website carry the brand "Rule Originals".

## Order numbers
- `create_order()` in `supabase/orders.sql` numbers orders `RULE-YYYYMMDD-NNNN`, dated in Nepal time, from the highest
  number used that day (not a row count, which reissued a taken id after any deletion and broke checkout until
  midnight). `supabase/security_lockdown.sql` is the current version: it adds order checks, 5 orders an hour per
  phone number, and lets only the secret key call it (run it after `SUPABASE_SECRET_KEY` is live on Vercel).
  `orders_id_fix.sql` is superseded.

## Settings files
Local settings: `rule website/.env.local` and `rulify/.env` (names required by Next.js / Prisma). Production
settings live in Vercel (projects `rule-website` and `rulify`). Change values in Vercel, then Redeploy.

## Rulify's side (`rulify/.env`)
| Variable | Purpose |
|----------|---------|
| `WEBSITE_ORDERS_SECRET` | Equals the website's `RULIFY_WEBSITE_SECRET`; without it every order is rejected (401) |
| `WEBSITE_ORDERS_STORE_ID` | Store that receives website orders |
| `UPAYA_STORE_ID` | The one store allowed to book with Upaya; without it booking is disabled |
| `RULE_SUPABASE_URL` / `RULE_SUPABASE_SERVICE_ROLE_KEY` | Sync Website reads `public.orders` with the website project's **secret** key (only the `WEBSITE_ORDERS_STORE_ID` store may) |
| `RULIFY_OPEN_SIGNUP` | Leave unset. `true` lets a new login create its own store; unset, a login without a store gets "no access" |

## Environment variables (server only, never `NEXT_PUBLIC_`)
| Variable | Purpose |
|----------|---------|
| `UPAYA_API_KEY` | Upaya key |
| `UPAYA_BASE_URL` | Upaya API address |
| `RULIFY_ORDERS_URL` | Rulify's `/api/website-orders` address |
| `RULIFY_WEBSITE_SECRET` | Must equal `WEBSITE_ORDERS_SECRET` in Rulify |
| `SUPABASE_SECRET_KEY` | Website Supabase project's secret key (Settings → API Keys); checkout saves orders with it |

## Events, prices and Rulify

- A quantity-deal saving is put into each line's unit price, so lines always add up to the total. Rulify reads the lines
  and has no field for website discounts.
- Rulify's till charges the website's discounts too: it reads `GET /api/rulify/discounts` (same secret as orders,
  `lib/till-discounts.ts`) when opened, every 5 minutes, on Sync, and when an event ends. Rulify's own prices never
  change, and nothing is stored there. Quantity deals and event free delivery are website only. Deploy the website before Rulify.
- Checkout sends what the customer was shown (`expected`). If the order would now cost more (an event ended, a price rose),
  `/api/orders` answers 409 `prices_changed` with the current prices and saves nothing; the customer confirms the new total first.
- The free delivery amount is `offers.freeDeliveryMin`: `FREE_SHIPPING_THRESHOLD` (`lib/currency.ts`) or lower during an event.
