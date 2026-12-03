-- KARMALU / Karmify — orders table + secure insert RPC
-- After this, run security_lockdown.sql too (it adds the order checks).
-- Run this in the Supabase SQL editor (Dashboard → SQL → New query).

create table if not exists public.orders (
  order_id          text primary key,
  brand             text not null default 'originals',
  customer_name     text not null,
  whatsapp_number   text not null,
  email             text,
  address           jsonb not null,          -- { street, country, upayaAreaId?, upayaLocationId?, upayaAreaTitle?, upayaHub? }
  notes             text,
  items             jsonb not null,          -- [{ productSlug, name, quantity, price, size?, color? }, ...]
  subtotal          numeric(10,2) not null default 0,
  delivery_charge   numeric(10,2) not null default 0,
  total             numeric(10,2) not null,
  delivery_method   text,
  payment_method    text,
  status            text not null default 'Pending WhatsApp',
  created_at        timestamptz not null default now()
);
alter table public.orders alter column brand set default 'originals';
alter table public.orders alter column status set default 'Pending WhatsApp';
update public.orders
set status = 'Pending WhatsApp'
where status = 'Awaiting WhatsApp Confirmation';

create index if not exists orders_created_at_idx on public.orders (created_at desc);
create index if not exists orders_status_idx     on public.orders (status);

-- ── Row Level Security ──────────────────────────────────────────────
-- No direct table access for the public key (no insert/select policies). The
-- website's server saves orders through ONE security-definer function that
-- generates the sequential id, called with the secret key only, so nobody can
-- save an order without going through the website's checks.
-- The secret (service_role) key bypasses RLS for full read/write.

alter table public.orders enable row level security;
-- (Intentionally no anon policies — all public writes go through create_order().)

-- ── Secure insert function ──────────────────────────────────────────
-- Generates KRM-YYYYMMDD-NNNN atomically and inserts the order.
-- Returns the new order_id. Runs as the table owner (security definer),
-- so it works even with RLS locked down.
create or replace function public.create_order(payload jsonb)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  prefix     text;
  seq        int;
  new_id     text;
begin
  -- Dated in Nepal time, so an order placed after midnight carries that day's date.
  prefix := 'KRM-' || to_char(now() at time zone 'Asia/Kathmandu', 'YYYYMMDD') || '-';

  -- Serialize concurrent order creation for the same day so two simultaneous
  -- checkouts can't read the same number and collide on the generated id.
  perform pg_advisory_xact_lock(hashtext(prefix));

  -- The highest number used today, not a row count: a count reissues a taken
  -- number once any earlier order of the day has been deleted, and then every
  -- checkout fails on the duplicate id until midnight.
  select coalesce(max(substring(order_id from length(prefix) + 1)::int), 0) into seq
  from public.orders
  where order_id like prefix || '%'
    and substring(order_id from length(prefix) + 1) ~ '^[0-9]+$';

  new_id := prefix || lpad((seq + 1)::text, 4, '0');

  insert into public.orders (
    order_id, brand, customer_name, whatsapp_number, email, address, notes,
    items, subtotal, delivery_charge, total, delivery_method, payment_method, status
  ) values (
    new_id,
    coalesce(payload->>'brand', 'originals'),
    payload->>'customerName',
    payload->>'whatsappNumber',
    payload->>'email',
    payload->'address',
    payload->>'notes',
    payload->'items',
    coalesce((payload->>'subtotal')::numeric, 0),
    coalesce((payload->>'deliveryCharge')::numeric, 0),
    (payload->>'total')::numeric,
    payload->>'deliveryMethod',
    payload->>'paymentMethod',
    'Pending WhatsApp'
  );

  return new_id;
end;
$$;

-- Only the website's server (secret key) may call it; see security_lockdown.sql.
revoke all on function public.create_order(jsonb) from public, anon, authenticated;
grant execute on function public.create_order(jsonb) to service_role;
