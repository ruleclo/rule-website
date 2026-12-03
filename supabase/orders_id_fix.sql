-- SUPERSEDED by security_lockdown.sql, which includes this fix. Don't run this file any more:
-- it would replace create_order without the lockdown's checks.
--
-- Fix for order numbers (run once in Supabase: SQL Editor -> New query -> paste -> Run).
-- 1. Numbers each day from the highest order number used, not a row count, so
--    deleting an order can never make checkout fail on a duplicate id.
-- 2. Dates order ids in Nepal time instead of UTC.
-- Safe to run more than once: it only replaces the create_order function.
-- (Also included in orders.sql for new setups.)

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
  prefix := 'RULE-' || to_char(now() at time zone 'Asia/Kathmandu', 'YYYYMMDD') || '-';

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
