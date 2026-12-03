# Rule — website and Rule Admin

The Rule clothing shop (at `/`) and its admin panel (at `/admin`).

- **Stack:** Next.js 15, Supabase (catalogue, orders, admin login), Cloudinary (photo and video uploads).
- **Orders** are also sent to Rulify, the inventory app (`KARMIFY_ORDERS_URL`).

## Run locally

```
cp .env.example .env.local   # then fill in the values
npm ci
npm run dev                  # http://localhost:3000
```

Without Supabase values the site still runs on the built-in sample products and logs
"Falling back to built-in product data". That message goes away once
`NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` are set.

Full setup (database, admin user, Rulify connection, deploy): see `RULE-SETUP-GUIDE.md` in the RULE folder.
