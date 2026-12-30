-- RULE — shop events (admin → Events): offer screens, discounts, quantity
-- deals and free delivery.
-- Run in the Supabase SQL editor. Safe to run again.
--
-- Events never change catalog_products: the website works out event prices on
-- top of the normal ones while an event is live (lib/events.ts).

create table if not exists public.shop_events (
  id         uuid primary key default gen_random_uuid(),
  brand      text not null default 'originals' check (brand in ('decor', 'originals')),
  name       text not null check (char_length(name) between 1 and 80),
  status     text not null default 'draft' check (status in ('draft', 'published')),
  starts_at  timestamptz not null,
  ends_at    timestamptz not null,
  settings   jsonb not null default '{}'::jsonb, -- EventSettings in lib/events.ts
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at > starts_at)
);
create index if not exists shop_events_dates_idx on public.shop_events (status, starts_at, ends_at);
alter table public.shop_events enable row level security;

-- Visitors can only read events that are live right now, so an upcoming sale
-- can't be looked up early with the public key.
drop policy if exists "public read live events" on public.shop_events;
create policy "public read live events" on public.shop_events
  for select to anon, authenticated
  using (status = 'published' and starts_at <= now() and ends_at > now());
drop policy if exists "admins manage events" on public.shop_events;
create policy "admins manage events" on public.shop_events
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

grant select on public.shop_events to anon, authenticated;
grant insert, update, delete on public.shop_events to authenticated;
grant select, insert, update, delete on public.shop_events to service_role;

drop trigger if exists shop_events_touch on public.shop_events;
create trigger shop_events_touch before update on public.shop_events
  for each row execute function public.touch_updated_at();

-- Let the API see the new table straight away.
notify pgrst, 'reload schema';
