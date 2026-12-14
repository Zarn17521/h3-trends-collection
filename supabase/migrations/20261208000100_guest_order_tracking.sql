-- Customer guest order tracking: only status, totals, timestamps and purchased items are returned.
-- Lookup requires both the unguessable order number and the phone used at checkout.
create or replace function public.lookup_cod_order(
  p_order_number text,
  p_phone text
)
returns table (
  order_number text,
  order_status text,
  payment_status text,
  total_mmk integer,
  created_at timestamptz,
  items jsonb
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    o.order_number,
    o.order_status,
    o.payment_status,
    o.total_mmk,
    o.created_at,
    coalesce((
      select jsonb_agg(jsonb_build_object(
        'product_name', oi.product_name,
        'selected_size', oi.selected_size,
        'selected_color', oi.selected_color,
        'quantity', oi.quantity
      ) order by oi.id)
      from public.order_items oi
      where oi.order_id = o.id
    ), '[]'::jsonb) as items
  from public.orders o
  where upper(trim(o.order_number)) = upper(trim(coalesce(p_order_number, '')))
    and length(regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g')) >= 7
    and regexp_replace(o.phone, '[^0-9]', '', 'g') =
        regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g')
  limit 1;
$$;

revoke all on function public.lookup_cod_order(text, text) from public;
grant execute on function public.lookup_cod_order(text, text) to anon, authenticated;
