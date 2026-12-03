-- Live webcam try-on (Originals). Run once in the Supabase SQL editor.
-- null = no try-on for this product. Otherwise:
--   { "image": "<transparent PNG url>", "kind": "top" | "bottom" | "head",
--     "width": 2.2, "anchor": 0.12, "length": 1.1 }
-- (see lib/try-on.ts for what the numbers mean)
alter table public.catalog_products add column if not exists tryon jsonb;
