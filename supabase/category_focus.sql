-- Category photo position (admin → Categories → Edit → drag the photo).
-- Which part of each category photo stays in view when a screen crops it, as
-- CSS object-position percentages (0 = left/top, 100 = right/bottom; 50 = centre).
-- Safe to run more than once: it only adds what's missing.

alter table public.catalog_categories
  add column if not exists image_focus_x real not null default 50 check (image_focus_x between 0 and 100);
alter table public.catalog_categories
  add column if not exists image_focus_y real not null default 50 check (image_focus_y between 0 and 100);

-- Let the API see the new columns straight away.
notify pgrst, 'reload schema';
