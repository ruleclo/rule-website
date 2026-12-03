# 08 — Delivery pricing and Karmify

## Delivery pricing (Originals only)
- Checkout step 1 asks only for first name, last name and phone. Step 2 asks for the full address and an Upaya hub location (`components/DeliveryAreaPicker.tsx`). An order stores just that address and hub location.
- `lib/upaya.ts` reads areas and prices. It is server-only and never books a parcel; bookings are made from Karmify.
- `lib/delivery.ts` → `quoteDelivery()` decides the charge. `/api/orders` calls it again, so the browser can't set a price.
- Orders at or over `FREE_SHIPPING_THRESHOLD` in `lib/currency.ts` are free.
- If Upaya has no price (some destinations return server errors) or the customer can't find their area, the order still goes through (delivery method `PHONE_CONFIRM_DELIVERY_METHOD`) and the team calls the customer to confirm the charge.
- The catalogue has no product weights, so `PIECE_WEIGHT_KG` in `lib/shipping.ts` estimates each piece.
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

## Orders appearing in Karmify
- After an order is saved, `/api/orders` calls `lib/karmify.ts`, which posts it to Karmify's `/api/website-orders`. Karmify tags it Website.
- It's safe to repeat: Karmify ignores an order id it already has.
- The customer's order never depends on this. Karmify's Sync Website button catches up on anything missed.
- **Stock only moves for items Karmify recognises.** Each line is matched to a Karmify product by a SKU equal to the
  website's URL name (e.g. `dual-tone-hoodie`), else by product name, ignoring capitals, spaces and punctuation
  (karmify `lib/websiteOrders.ts`). Anything else becomes an "Unmatched Website Item" placeholder, stock isn't
  reduced, and Karmify shows a "Website item not in inventory" warning.
- Each Karmify sale item keeps its size/colour as text (`SaleItem.variant`, "L · Navy", size first) and the sale keeps
  the customer's note. Receipts, labels, the POS, customer pages and notifications spell it out as
  "Colour: Navy · Size: L" (`itemOptionsText()` / `itemName()` in karmify `lib/orders.ts`). On the website, the cart
  drawer, cart page and checkout show the full name with "Colour ● Navy  Size L" (`components/CartItemOptions.tsx`).

## Product names come from the admin
- Saving a product in `/admin` calls `syncProductToKarmify()` (`lib/karmify.ts`) → Karmify's `/api/website-products`.
  Karmify updates that product's name, price and photo (found by `catalog_products.karmify_product_id`, else
  SKU = URL name), or creates it with stock 0. Stock and cost price stay Karmify's own. A failed sync never
  blocks the save; saving the product again retries it.
- `/admin/products` lists Karmify products that aren't on the website yet ("In Karmify, not on the website yet"):
  `GET /api/website-products` on Karmify, minus any linked by `karmify_product_id`, whose SKU equals a website URL
  name, or with the same name. "Add to website" opens `/admin/products/new?karmify=<id>` with the name, URL name and
  price filled in and the Karmify link set, so saving updates that Karmify product instead of creating a second one.

## Sizes, colours and live stock
- Karmify keeps stock per size/colour in `ProductVariant` (karmify `lib/variants.ts`); a product's `Stock` row is the
  sum of its variants. Website orders and POS sales take from the exact size/colour (`SaleItem.variantId`).
  Admin product saves send `sizes`/`colors`; Karmify creates the missing combinations at 0 (not for a product that
  has stock but no sizes yet: staff get a notification to split it).
- **Names must match the website** (e.g. `M`, `Noir`). A website order for a size/colour Karmify doesn't have
  reduces nothing and raises "Website size not in inventory".
- Live stock on the website: `KARMIFY_LIVE_STOCK` in `.env.local`: `true` = every product, a comma-separated list of
  URL names (e.g. `pu-leather-jacket`) = just those, to try it before every product's stock is entered (a product
  with nothing entered would show as sold out), `false` = off (`liveStockFor()` in `lib/karmify.ts`).
  Then `getCatalog()` attaches each product's stock (Karmify list cached 30 s), cards and product pages show
  sold-out sizes/colours (`lib/stock.ts`), and `/api/orders` re-checks fresh stock and answers 409 when something
  sold out. If Karmify can't be reached, products show as available and orders go through.
- Below 5 left (`LOW_STOCK` = 4, `isLowStock()`): size buttons get an "N left" badge, the picked size/colour says
  "Almost sold out · only N left in L, Black" (else "In stock"), and the phone buy bar shows "Only N left". Add to bag
  stops at what's left ("The last one is already in your bag."). Living & Decor's page does the same for the product
  as a whole. Karmify's size × colour table shades the same counts amber.

## Shop switch in Karmify
- The top bar switches Karmify between All shops, Originals and Living & Decor (karmify `lib/shop.ts`, saved per
  browser). `useResources` filters products, sales, stock and movements by shop, so every page follows it.
- A product's shop is its `brand` ("Karmalu Originals" / "Karmalu Living & Decor"); a sale's is `Sale.brand`
  (website orders and new POS sales set it), else its "[Originals]" address tag, else its products.

## Order numbers
- `create_order()` in `supabase/orders.sql` numbers orders `KRM-YYYYMMDD-NNNN`, dated in Nepal time, from the highest
  number used that day (not a row count, which reissued a taken id after any deletion and broke checkout until
  midnight). `supabase/security_lockdown.sql` is the current version: it adds order checks, 5 orders an hour per
  phone number, and lets only the secret key call it (run it after `SUPABASE_SECRET_KEY` is live on Vercel).
  `orders_id_fix.sql` is superseded.

## Settings files
Local settings: `karmalu/.env.local` and `karmify/.env` (names required by Next.js / Prisma). Production settings
live in Vercel (projects `karmalu-webapp` and `karmify`); `karmalu/.env.prod` and `karmify/.env.prod` are
git-ignored copies for pasting into Vercel. Change values in Vercel, then Redeploy.

## Karmify's side (`karmify/.env`)
| Variable | Purpose |
|----------|---------|
| `WEBSITE_ORDERS_SECRET` | Equals the website's `KARMIFY_WEBSITE_SECRET`; without it every order is rejected (401) |
| `WEBSITE_ORDERS_STORE_ID` | Store that receives website orders |
| `UPAYA_STORE_ID` | The one store allowed to book with Upaya; without it booking is disabled |
| `KARMALU_SUPABASE_URL` / `KARMALU_SUPABASE_SERVICE_ROLE_KEY` | Sync Website reads `public.orders` with the website project's **secret** key (only the `WEBSITE_ORDERS_STORE_ID` store may) |
| `KARMIFY_OPEN_SIGNUP` | Leave unset. `true` lets a new login create its own store; unset, a login without a store gets "no access" |

## Environment variables (server only, never `NEXT_PUBLIC_`)
| Variable | Purpose |
|----------|---------|
| `UPAYA_API_KEY` | Upaya key |
| `UPAYA_BASE_URL` | Upaya API address |
| `KARMIFY_ORDERS_URL` | Karmify's `/api/website-orders` address |
| `KARMIFY_WEBSITE_SECRET` | Must equal `WEBSITE_ORDERS_SECRET` in Karmify |
| `SUPABASE_SECRET_KEY` | Website Supabase project's secret key (Settings → API Keys); checkout saves orders with it |
