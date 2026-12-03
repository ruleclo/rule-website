-- KARMALU — home page settings, one row per shop (the hero photo).
-- Run in the Supabase SQL editor. Safe to run again — run it again whenever
-- this file changes (it only adds what's missing).
--
-- hero_image:   null / no row = the built-in photo (lib/home-hero.ts).
-- hero_focus_x/y: which part of the photo stays in view when the screen crops it,
--                 as percentages (0 = left/top, 50 = centre, 100 = right/bottom).

create table if not exists public.home_settings (
  brand      text primary key check (brand in ('decor', 'originals')),
  hero_image text,
  updated_at timestamptz not null default now()
);
alter table public.home_settings
  add column if not exists hero_focus_x real not null default 50 check (hero_focus_x between 0 and 100);
alter table public.home_settings
  add column if not exists hero_focus_y real not null default 50 check (hero_focus_y between 0 and 100);
alter table public.home_settings enable row level security;

drop policy if exists "public read home settings" on public.home_settings;
create policy "public read home settings" on public.home_settings
  for select to anon, authenticated using (true);
drop policy if exists "admins write home settings" on public.home_settings;
create policy "admins write home settings" on public.home_settings
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop trigger if exists home_settings_touch on public.home_settings;
create trigger home_settings_touch before update on public.home_settings
  for each row execute function public.touch_updated_at();

-- Let the API see the new columns straight away.
notify pgrst, 'reload schema';
