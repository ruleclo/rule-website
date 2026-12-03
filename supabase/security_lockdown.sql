-- Security lockdown for website orders.
-- Run once in Supabase: SQL Editor -> New query -> paste -> Run.
--
-- RUN IT ONLY AFTER the website on Vercel has SUPABASE_SECRET_KEY set and has
-- been redeployed. Until then checkout saves orders with the public key, and
-- this file switches that off.
--
-- Why: create_order could be called by anyone holding the public (publishable)
-- key, which every visitor's browser can see. Someone could skip the website
-- and save an order with any prices they liked (a jacket for Rs 1), or flood
-- the orders list, and Rulify's "Sync Website" would import those orders
-- as they are. After this file:
--   1. Only the website's server (secret key) can save orders. It prices every
--      order from the catalogue itself.
--   2. create_order refuses broken orders, and more than 5 orders in an hour
--      from one phone number.
-- It replaces orders_id_fix.sql (its numbering fix is included here).
-- Safe to run more than once.
--
-- To undo, if checkout ever fails with "permission denied for function create_order":
--   grant execute on function public.create_order(jsonb) to anon;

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
  phone      text;
  recent     int;
begin
  -- ── Refuse broken or oversized orders ───────────────────────────────
  phone := right(regexp_replace(coalesce(payload->>'whatsappNumber', ''), '\D', '', 'g'), 10);
  if char_length(coalesce(btrim(payload->>'customerName'), '')) not between 1 and 100
     or char_length(regexp_replace(coalesce(payload->>'whatsappNumber', ''), '\D', '', 'g')) not between 10 and 15
     or jsonb_typeof(payload->'address') is distinct from 'object'
     or char_length(coalesce(payload->'address'->>'street', '')) not between 1 and 400
     or jsonb_typeof(payload->'items') is distinct from 'array'
     or jsonb_array_length(payload->'items') not between 1 and 50
     or char_length(coalesce(payload->>'notes', '')) > 1000
     or char_length(coalesce(payload->>'email', '')) > 254
     or coalesce(payload->>'brand', 'originals') not in ('originals', 'decor')
     or coalesce((payload->>'total')::numeric, -1) < 0
  then
    raise exception 'invalid_order' using errcode = '22023';
  end if;

  -- ── One phone number, at most 5 orders an hour ──────────────────────
  select count(*) into recent
  from public.orders
  where created_at > now() - interval '1 hour'
    and right(regexp_replace(whatsapp_number, '\D', '', 'g'), 10) = phone;
  if recent >= 5 then
    raise exception 'too_many_orders' using errcode = 'P0001';
  end if;

  -- ── Number the order (unchanged from orders_id_fix.sql) ─────────────
  -- Dated in Nepal time, so an order placed after midnight carries that day's date.
  prefix := 'RULE-' || to_char(now() at time zone 'Asia/Kathmandu', 'YYYYMMDD') || '-';

  -- Serialize concurrent order creation for the same day so two simultaneous
  -- checkouts can't read the same number and collide on the generated id.
  perform pg_advisory_xact_lock(hashtext(prefix));

  -- The highest number used today, not a row count, so a deleted order never
  -- makes checkout fail on a duplicate id.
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
    btrim(payload->>'customerName'),
    payload->>'whatsappNumber',
    payload->>'email',
    payload->'address',
    payload->>'notes',
    payload->'items',
    coalesce((payload->>'subtotal')::numeric, 0),
    coalesce((payload->>'deliveryCharge')::numeric, 0),
    (payload->>'total')::numeric,
    left(payload->>'deliveryMethod', 80),
    left(payload->>'paymentMethod', 80),
    'Pending WhatsApp'
  );

  return new_id;
end;
$$;

-- Only the website's server may call it. Postgres lets everyone ("public")
-- run a new function by default, so that is taken away too.
revoke all on function public.create_order(jsonb) from public, anon, authenticated;
grant execute on function public.create_order(jsonb) to service_role;
