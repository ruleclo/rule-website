# 01 — Architecture: Folder Structure & Routes

## Routes
```
/                    → Landing page (2 cards)
/living-decor        → RULE Living & Decor (product grid)
/originals           → RULE (home, shop, categories, product pages)
/admin               → Catalogue admin (products, categories, photos, home page)
```

## Folder structure
```
rule website/
├── app/
│   ├── layout.tsx              # Root layout: fonts + Navbar + Footer
│   ├── page.tsx                # Landing page
│   ├── globals.css             # Tailwind directives + base styles
│   ├── living-decor/
│   │   └── page.tsx
│   └── originals/
│       └── page.tsx
├── components/
│   ├── Navbar.tsx
│   ├── Footer.tsx
│   ├── Button.tsx
│   ├── Card.tsx
│   ├── Badge.tsx
│   ├── ProductCard.tsx
│   └── CategoryFilter.tsx      # client component (Originals)
├── data/
│   ├── livingDecor.ts
│   └── originals/
├── types/
│   └── index.ts
├── public/images/
│   ├── originals/              # Rule images
│   └── ld/                     # living & decor images
├── tailwind.config.ts
├── tsconfig.json
├── next.config.mjs
└── package.json
```

## Tech conventions
- **Server Components by default.** Add `"use client"` only to `CategoryFilter`
  and any quick-add interactivity.
- Import static data directly into Server Components from `data/`.
- Use `next/image` for all images. If using remote images later, configure
  `images.remotePatterns` in `next.config.mjs`.
- No raw hex in JSX — use Tailwind tokens from `02_colors_and_design.md`.
- Strict TypeScript; all data typed via `types/index.ts`.

## Performance rules (measured Nov 2026 — keep them when adding features)
- **Fonts:** `app/layout.tsx` loads only Inter + Plus Jakarta (every page). Shop
  fonts live in `app/originals/fonts.ts` (Space Grotesk, Instrument Serif) and
  `app/living-decor/fonts.ts` (Playfair), applied through BrandShell's `themeClass`;
  each theme sets `--font-serif`. Don't add fonts to the root layout.
- **Images:** render Cloudinary photos through `ProductImage` (or wrap the src in
  `cloudinarySource()` from `lib/image.ts`) so the optimizer fetches a 2400px copy,
  not the 8 MB original (product page LCP on a phone went 4.6s → 1.8s).
- **Client catalogue:** BrandShell sends the browser only this shop's categories and
  card-level product fields (`clientCatalog`). Product pages read full products on
  the server. Don't read descriptions/size charts/galleries via `useCatalog()`.
- **Embeds:** heavy iframes (Instagram) go through `components/LazyEmbed.tsx`, which
  mounts them near the viewport, in idle time. Native `loading="lazy"` loads them
  with the hero. The Originals home "A little more Rule." section uses Instagram's
  profile widget (`instagram.com/rule.clo/embed/`, newest 6 posts; Instagram
  doesn't expose pinned posts). Its height is sized to the widget (header 147px, 158px
  from 481px wide, + 2 rows of tiles = 66.667cqw); the frame runs taller with
  `noScroll` (`scrolling="no"`, else a scrollbar covers the grid on Windows) and the
  card clips the blank strip under the grid.
- **Blur:** avoid `blur-*` filters and `backdrop-blur` over anything that animates.
  Ambient glows use `.soft-glow` (gradient). The hero photo does one slow zoom-out
  (`.animate-hero-zoom`) and then stops, pausing while off screen; don't make it loop, since
  a moving photo forces every blurred layer above it to redraw.
- **Links:** in the shop, use `components/ShopLink.tsx`, not `next/link`. `next/link` loads the
  page behind every link that scrolls into view, and each is a Worker request (the live home
  page made 31 in one scroll, Dec 2026). ShopLink loads it when the visitor points at,
  presses or tabs to the link. Admin pages can use `next/link`.
- **Checkout:** `/api/orders` asks Rulify for stock while it reads prices, and prices delivery
  while it waits. Keep new outside calls overlapping like that; all of them must return null, never throw.
- **Reveal:** the clip variant clips the children, not the observed element (a fully
  clipped element never reports as visible in Chromium).

## Security rules (Nov 2026 audit — keep them when adding features)
- **Never trust the browser's prices or totals.** `/api/orders` prices every line
  from the catalogue and delivery from Upaya. Orders are saved with the secret key
  (`utils/supabase/service.ts`); `supabase/security_lockdown.sql` stops the public key
  from calling `create_order`, and caps orders per phone number (5 an hour).
- **The public key is public.** Anything `NEXT_PUBLIC_*` ships to every visitor. A new
  table needs RLS on; a new `security definer` function needs
  `revoke all ... from public, anon, authenticated` unless visitors must call it.
- **Limits:** `/api/orders`, `/api/shipping/*` and admin sign-in go through
  `lib/rate-limit.ts` (per server instance, loose for shared mobile addresses). Text
  fields have length caps in the route and `maxLength` in the form; keep them in step.
- **Content-Security-Policy** lives in `next.config.mjs`. A new outside script, frame,
  video host or browser `fetch` target must be added there, or the browser blocks it
  (check the console for "Refused to"). Live try-on's extra sources are noted there.
- **Admin:** every action in `app/admin/actions.ts` starts with `requireAdmin()`; the
  sign-in redirect only follows `/admin` paths.
- **Dependencies:** `npm audit --omit=dev` should show nothing reachable at run time.

## Layout composition
`app/layout.tsx` wraps every page with:
- `next/font` loaded fonts (applied to `<body>`)
- `<Navbar />` at top
- `{children}`
- `<Footer />` at bottom
- Base background `bg-cream`, text `text-ink`

## Ad tracking (Nov 2026)
- **Visit source:** `components/SiteTracking.tsx` (root layout) remembers where a visitor came from (`lib/attribution.ts`) and saves it on their order. Rule has no Meta Pixel.
  (Rule Business) is in the code; `NEXT_PUBLIC_META_PIXEL_ID` overrides it. Loads async after the page
  paints, never on /admin, and only on the live address (the `lib/site-url.ts` host or a subdomain such as
  www.), so local dev servers, test builds and Vercel preview links don't report fake visits or purchases. Events: PageView (every route), ViewContent (ProductActions),
  AddToCart (cart store `add`), InitiateCheckout (CheckoutView), Purchase (after the order
  saves; eventID = order id). Values are sent in USD (`toUsd`, 137 NPR/USD) because Meta
  doesn't accept NPR. CSP allows connect.facebook.net / www.facebook.com.
- **Where orders came from:** `lib/attribution.ts` remembers the last non-direct visit
  (UTM tags, fbclid, referrer) for 30 days in localStorage; checkout sends it as `source`,
  the API keeps a cleaned copy in `address.source`, and Rulify stores it as `Sale.referral`
  ("From Instagram ad" badge, "From an ad" filter).
