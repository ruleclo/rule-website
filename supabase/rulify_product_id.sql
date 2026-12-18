-- Fix for "Could not find the 'rulify_product_id' column of 'catalog_products'"
-- when saving a product in the admin (run once in Supabase: SQL Editor -> New query -> paste -> Run).
--
-- The code was renamed from Karmify to Rulify, but the live table still had the
-- old column name, karmify_product_id. This renames it, so the products already
-- linked to Rulify stay linked. Nothing in any row changes.
-- Safe to run more than once.

do $$
begin
  if exists (select 1 from information_schema.columns
             where table_schema = 'public' and table_name = 'catalog_products' and column_name = 'karmify_product_id')
     and not exists (select 1 from information_schema.columns
             where table_schema = 'public' and table_name = 'catalog_products' and column_name = 'rulify_product_id') then
    alter table public.catalog_products rename column karmify_product_id to rulify_product_id;
  end if;
end $$;

-- For a database that never had either column.
alter table public.catalog_products add column if not exists rulify_product_id text;

-- Make the API see the new name straight away.
notify pgrst, 'reload schema';
