# Hosting on Cloudflare (free plan)

- **Front layer:** `cloudflare/worker.mjs` answers shop pages from Cloudflare's cache, ignoring cookies and ad tags.
  Admin and API requests go straight to Next.js. A shop page must therefore never depend on who is visiting.
- **Saved pages:** KV (`NEXT_INC_CACHE_KV`), with D1 (`NEXT_TAG_CACHE_D1`) recording admin changes. Admin saves clear
  both layers (`refreshStorefront()`). Otherwise the catalogue refreshes daily and live stock every 3 hours, to stay
  under 1,000 KV writes a day. Checkout always checks fresh stock.
- **Delivery areas:** saved to `public/data/delivery-areas.tsv` before each build.

## First deploy
1. Create a KV namespace and a D1 database called `rule-website-tags`; put their ids in `wrangler.jsonc`.
2. Workers & Pages → Create → connect GitHub → `rule-website`. The Worker must be named `rule-website`.
3. Build command `npx opennextjs-cloudflare build`; deploy command `npx opennextjs-cloudflare deploy -- --keep-vars`.
4. Add every variable from `.env.example` twice: under the build variables, and under the Worker's own
   Variables and Secrets (as secrets).

Don't deploy from a computer that has `.env.local`: its values would be copied into the uploaded code.
Try it locally with `npm run preview`.

## Events timer

`wrangler.jsonc` → `triggers` runs `scheduled()` in `cloudflare/worker.mjs` every 5 minutes to start and end events
(admin → Events). To try it on a computer: `npm run preview -- --test-scheduled`, then open
`/cdn-cgi/handler/scheduled` on that address. Run `supabase/events.sql` once before using events.
