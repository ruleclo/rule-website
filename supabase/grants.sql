-- Table access for the website's API keys.
-- Run once in Supabase: SQL Editor -> New query -> paste -> Run.
-- Run it AFTER the other SQL files (it covers the tables they create), and run it
-- again whenever a new SQL file adds a table.
--
-- Why: newer Supabase projects no longer give the API roles access to tables
-- made in the SQL Editor. Without this, every request fails with
-- "permission denied" (error 42501): the shop can't read products, so it shows
-- the built-in sample data; admin saves fail; and Rulify's "Sync Website" can't
-- read orders.
--
-- This restores the access Supabase used to grant by default. It is safe
-- because every table has row level security: the policies in catalog.sql and
-- orders.sql still decide what each visitor may read or change. (For example,
-- nobody but the website's server can read orders, and only admins can edit
-- products.)
--
-- Safe to run more than once.

grant usage on schema public to anon, authenticated, service_role;

grant select, insert, update, delete on all tables in schema public to anon, authenticated, service_role;
grant usage, select on all sequences in schema public to anon, authenticated, service_role;

-- Tables added later by more SQL files get the same access.
alter default privileges in schema public
  grant select, insert, update, delete on tables to anon, authenticated, service_role;
alter default privileges in schema public
  grant usage, select on sequences to anon, authenticated, service_role;
