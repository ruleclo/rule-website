-- RULE — Bestsellers, Essentials and Sale on the home page, picked and ordered
-- in the admin like New Arrivals (which uses home_rank, from home_picks.sql).
-- Run once in Supabase: SQL Editor -> New query -> paste -> Run. Safe to run again.
--
-- Adds three empty columns. Nothing in any existing row changes.
-- null = not in that section; 0, 1, 2… = its position in the section.

alter table public.catalog_products
  add column if not exists bestseller_rank int,
  add column if not exists essential_rank int,
  add column if not exists sale_rank int;

-- Make the API see the new columns straight away.
notify pgrst, 'reload schema';
