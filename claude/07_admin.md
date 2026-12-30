# 07 — Admin (products, categories, photos & videos)

## Where things live
| Piece | Location |
|-------|----------|
| Admin pages | `/admin` → `app/admin/` (`login/`, `(panel)/products`, `(panel)/categories`, `(panel)/new-arrivals`, `(panel)/media`, `(panel)/home-hero`) |
| Home page hero photos | Supabase `home_settings` (one row per shop, `supabase/home_settings.sql`) |
| Server actions (all writes) | `app/admin/actions.ts` |
| Products & categories | Supabase tables `catalog_products`, `catalog_categories` |
| Media library | Supabase `media_assets` + files on Cloudinary (`rule/` folder) |
| Admin accounts | Supabase Auth users whose email is in `admin_users` |
| Schema + security (RLS) | `supabase/catalog.sql` |

## How the storefront reads products
- `lib/catalog-server.ts` → `getCatalog()` / `getCatalogData()` loads **published**
  products from Supabase, cached under the `catalog` tag (refreshed on every admin save).
- Server components: `const { getProducts } = await getCatalog();`
- Client components: `const { getProducts } = useCatalog();` (provided by `BrandShell`).
- Fallback: if the tables are missing, empty, or unreachable, the site uses the built-in
  data in `data/` (`staticCatalogData`). Do not import product data from `data/` directly.

## Setup checklist
1. Run `supabase/catalog.sql` in the Supabase SQL editor.
2. Supabase → Authentication → Users → **Add user** (email + password).
3. SQL editor: `insert into public.admin_users (email) values ('that@email.com');`
4. Fill `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` in `.env.local`
   (and in the hosting provider's env vars), then restart.
5. Sign in at `/admin` → **Import current products** (safe to re-run; never overwrites edits).

## Rules
- Product delete = archive first, then permanent delete (orders reference products by slug).
- Media can't be deleted while a product still uses it.
- Product photos: first photo is the main image; an optional "hover" photo shows on cards.
  Videos play in the product page gallery (VideoSlide); the first media item should be a photo.
  Each photo can be tagged with one of the product's colours (`media[].color`, a colour label; picker under the photo in the product form). Picking that colour on the product page shows its first tagged photo (`lib/colour-photos.ts`, window event from ProductActions → ProductScrollStage), and tapping a colour dot on a shop card swaps the card photo. Stored in the `media` JSON; no SQL needed.
- Categories: URL name (slug) is fixed after creation; deleting one requires moving its products;
  a shop keeps at least one category (otherwise the storefront falls back to built-in categories).
  Reserved slugs (shop, product, cart, checkout, about, faq, contact, admin, api) are refused.
- Category photo position: `catalog_categories.image_focus_x/y` (object-position %, default 50; added by
  `supabase/category_focus.sql`). Edited by dragging previews in the category dialog (`HeroPositioner` +
  `components/admin/CategoryPhotoFrames.tsx`: Originals phone 3:4, laptop 0.83, big screen 1.15 (stage is min 33rem / xl 40rem tall); Decor card 4:5 —
  measured from the live layouts). Storefront maps it to `Category.focus` and applies `focusStyle()` from
  `lib/home-hero.ts`. Before the SQL is run the admin hides the dragging and saves without a position.
- Admin feedback uses toasts (`components/admin/Toaster.tsx`, `useToast()`), mounted in `(panel)/layout.tsx`.
- Home page picks: `catalog_products.home_rank` (null = not picked; added by `supabase/home_picks.sql`).
  `lib/home-picks.ts` → `homePicks()` orders them for Originals "New Arrivals" and Decor "Featured
  this season"; with no picks each home page uses its automatic choice. Only published products
  with badge "New" (`NEW_BADGE`) qualify; saving a product without that badge clears its home_rank.
  On Originals the first three also take turns on the hero's "Just dropped" card (`components/JustDroppedCard.tsx`;
  timing = the `.jd-progress` CSS animation). Its size/position is mirrored in the Home hero previews
  (`ORIGINALS_MARKS` in `components/admin/HomeHeroManager.tsx`): re-measure them if the hero layout changes.
- Home hero (`/admin/home-hero`; not `/admin/home`, which redirects to New Arrivals): `home_settings.hero_image`
  per shop, null = built-in photo (`DEFAULT_HERO_IMAGES` in `lib/home-hero.ts`), plus `hero_focus_x/y`
  (0–100, CSS object-position %) set by dragging the photo in `components/admin/HeroPositioner.tsx`. Its
  Computer/Phone previews copy the real crops (Originals: full screen, resting at 1× after its one-time zoom-out; Decor: 644×620 column)
  — if either hero's layout changes, update the frames/overlays in `HomeHeroManager.tsx` to match.
  Storefront reads it with `getHomeHero(brand)` from `lib/catalog-server.ts` (same `catalog` cache tag).
  A library photo used as a hero can't be deleted from Photos & videos.
- Display order (admin nav group): Categories, New Arrivals, All products (`(panel)/product-order`).
  "All products" writes `catalog_products.position` per shop; storefront lists use that order by default.
- Size charts: `lib/size-chart.ts` — stored as `{ unit: "in"|"cm", columns, rows: [{ size, values }] }` (no unit = cm); legacy
  `[{ size, chest, waist, hip }]` is read via `normalizeSizeChart()`. Rows mirror `sizes` (`syncRows`);
  saved as null when no measurement is filled in, and the storefront size guide only shows when filled.
  Living & Decor has no size chart: the form hides it, `saveProduct` skips its checks and saves null, and
  `ProductActions` never shows a size guide for decor.

## Events (`/admin/events`)

Offers the admin sets up without code: discounts, quantity deals, free delivery, welcome popup, corner popup, top bar.

- **Setup:** run `supabase/events.sql` once (table `shop_events`, one row per event, `settings` jsonb = `EventSettings`).
  Visitors can only read events that are live right now. Until it is run the shop works without events.
- **Rules live in `lib/events.ts`** and are used by the browser, checkout and admin alike: `eventPrice`, `priceBag`,
  `offersFrom`, `settingsProblem`, templates, Nepal time helpers.
- Events never change `catalog_products`. `lib/catalog-server.ts` puts event prices over the normal ones when it reads the
  catalogue. The discount comes off the full (crossed-out) price and the lower price wins; discounts never stack.
- Own discount per product: `discount.overrides[productId]`, same unit as the event. Only used when products are picked one by one.
- Quantity deal ("buy 3, save 10%"): comes off the price shown. Only the best deal counts for each line.
- **Start and end:** the Cloudflare timer (`wrangler.jsonc` → `triggers`, every 5 minutes) calls `/api/events/tick`, which
  refreshes the saved pages only when the live events differ from the ones it last refreshed for. That record is one KV
  key per build (`lib/events-record.ts`), outside the page cache, so a quiet shop isn't refreshed again and again. No record
  (just after a deploy) counts as different. The popup and top bar hide in the browser at the exact end
  (`store/OffersProvider.tsx`). Checkout always reads events fresh.
- **Welcome popup** (`components/EventCards.tsx`, `EventScreens.tsx`): the admin's uploaded card, shown whole, or the built-in
  festive card. Home page only, once per visitor and event (localStorage). `/?offer=show` always shows it. The corner popup is for
  other pages, never in the bag or checkout, and not for people who saw the welcome popup.
- Overlapping events: lowest price per product, most generous free delivery, popup and top bar of the one that starts later.
- A picture used by an event can't be deleted from Photos & videos.
