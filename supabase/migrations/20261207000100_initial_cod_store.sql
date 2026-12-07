-- H3 Trends Collection: COD-only commerce foundation
-- Apply with: supabase db push (after linking the Supabase project)

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  phone text,
  role text not null default 'customer' check (role in ('customer', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  slug text not null unique,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  category_id uuid references public.categories(id) on delete set null,
  name text not null,
  brand text not null,
  description text not null default '',
  image_urls text[] not null default '{}',
  price_mmk integer not null check (price_mmk >= 0),
  is_active boolean not null default false,
  is_featured boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  size text not null,
  color text not null default '',
  stock_quantity integer not null default 0 check (stock_quantity >= 0),
  sku text unique,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (product_id, size, color)
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  user_id uuid references auth.users(id) on delete set null,
  customer_name text not null,
  phone text not null,
  delivery_address text not null,
  notes text not null default '',
  payment_method text not null default 'cod' check (payment_method = 'cod'),
  payment_status text not null default 'pending' check (payment_status in ('pending', 'paid', 'refunded')),
  order_status text not null default 'pending' check (order_status in ('pending', 'confirmed', 'preparing', 'shipped', 'delivered', 'cancelled')),
  subtotal_mmk integer not null check (subtotal_mmk >= 0),
  delivery_fee_mmk integer not null default 0 check (delivery_fee_mmk >= 0),
  total_mmk integer not null check (total_mmk >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  variant_id uuid references public.product_variants(id) on delete set null,
  product_name text not null,
  brand text not null,
  selected_size text not null,
  selected_color text not null default '',
  quantity integer not null check (quantity > 0),
  unit_price_mmk integer not null check (unit_price_mmk >= 0),
  line_total_mmk integer not null check (line_total_mmk >= 0)
);

create index if not exists products_active_created_idx on public.products (is_active, created_at desc);
create index if not exists variants_product_idx on public.product_variants (product_id);
create index if not exists orders_user_created_idx on public.orders (user_id, created_at desc);
create index if not exists orders_status_created_idx on public.orders (order_status, created_at desc);
create index if not exists order_items_order_idx on public.order_items (order_id);

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at before update on public.profiles
for each row execute function public.set_updated_at();

drop trigger if exists products_set_updated_at on public.products;
create trigger products_set_updated_at before update on public.products
for each row execute function public.set_updated_at();

drop trigger if exists orders_set_updated_at on public.orders;
create trigger orders_set_updated_at before update on public.orders
for each row execute function public.set_updated_at();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, phone)
  values (
    new.id,
    nullif(new.raw_user_meta_data ->> 'full_name', ''),
    nullif(new.raw_user_meta_data ->> 'phone', '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_user();

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'admin'
  );
$$;

alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.product_variants enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;

drop policy if exists "profiles_read_own_or_admin" on public.profiles;
create policy "profiles_read_own_or_admin" on public.profiles
for select to authenticated
using (id = (select auth.uid()) or (select public.is_admin()));

drop policy if exists "profiles_update_own_or_admin" on public.profiles;
create policy "profiles_update_own_or_admin" on public.profiles
for update to authenticated
using (id = (select auth.uid()) or (select public.is_admin()))
with check (id = (select auth.uid()) or (select public.is_admin()));

-- Customers may update only contact fields; role cannot be self-promoted.
revoke update on public.profiles from authenticated;
grant update (full_name, phone) on public.profiles to authenticated;

drop policy if exists "categories_public_read_active" on public.categories;
create policy "categories_public_read_active" on public.categories
for select to anon, authenticated
using (is_active or (select public.is_admin()));

drop policy if exists "categories_admin_manage" on public.categories;
create policy "categories_admin_manage" on public.categories
for all to authenticated
using ((select public.is_admin()))
with check ((select public.is_admin()));

drop policy if exists "products_public_read_active" on public.products;
create policy "products_public_read_active" on public.products
for select to anon, authenticated
using (is_active or (select public.is_admin()));

drop policy if exists "products_admin_manage" on public.products;
create policy "products_admin_manage" on public.products
for all to authenticated
using ((select public.is_admin()))
with check ((select public.is_admin()));

drop policy if exists "variants_public_read_active_product" on public.product_variants;
create policy "variants_public_read_active_product" on public.product_variants
for select to anon, authenticated
using (
  (is_active and exists (
    select 1 from public.products p
    where p.id = product_id and p.is_active
  ))
  or (select public.is_admin())
);

drop policy if exists "variants_admin_manage" on public.product_variants;
create policy "variants_admin_manage" on public.product_variants
for all to authenticated
using ((select public.is_admin()))
with check ((select public.is_admin()));

drop policy if exists "orders_read_owner_or_admin" on public.orders;
create policy "orders_read_owner_or_admin" on public.orders
for select to authenticated
using (user_id = (select auth.uid()) or (select public.is_admin()));

drop policy if exists "orders_admin_update" on public.orders;
create policy "orders_admin_update" on public.orders
for update to authenticated
using ((select public.is_admin()))
with check ((select public.is_admin()));

drop policy if exists "order_items_read_owner_or_admin" on public.order_items;
create policy "order_items_read_owner_or_admin" on public.order_items
for select to authenticated
using (
  exists (
    select 1 from public.orders o
    where o.id = order_id
      and (o.user_id = (select auth.uid()) or (select public.is_admin()))
  )
);

-- All checkout writes go through this transaction: prices are read from the
-- database, stock is locked/decremented, and the COD order is committed atomically.
create or replace function public.place_cod_order(
  p_customer_name text,
  p_phone text,
  p_delivery_address text,
  p_notes text,
  p_items jsonb
)
returns table (order_id uuid, order_number text, total_mmk integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order_id uuid := gen_random_uuid();
  v_order_number text;
  v_item jsonb;
  v_variant_id uuid;
  v_quantity integer;
  v_product_id uuid;
  v_product_name text;
  v_brand text;
  v_size text;
  v_color text;
  v_price integer;
  v_subtotal integer := 0;
  v_line_total integer;
begin
  if length(trim(coalesce(p_customer_name, ''))) < 2 then
    raise exception 'Please enter your name.';
  end if;
  if length(regexp_replace(coalesce(p_phone, ''), '[^0-9+]', '', 'g')) < 7 then
    raise exception 'Please enter a valid phone number.';
  end if;
  if length(trim(coalesce(p_delivery_address, ''))) < 8 then
    raise exception 'Please enter a complete delivery address.';
  end if;
  if jsonb_typeof(p_items) <> 'array'
     or jsonb_array_length(p_items) < 1
     or jsonb_array_length(p_items) > 30 then
    raise exception 'Cart must contain between 1 and 30 items.';
  end if;

  v_order_number := 'H3-' || to_char(now(), 'YYMMDD') || '-' ||
    upper(substr(replace(v_order_id::text, '-', ''), 1, 6));

  insert into public.orders (
    id, order_number, user_id, customer_name, phone, delivery_address,
    notes, payment_method, subtotal_mmk, delivery_fee_mmk, total_mmk
  ) values (
    v_order_id, v_order_number, (select auth.uid()), trim(p_customer_name),
    trim(p_phone), trim(p_delivery_address), coalesce(p_notes, ''),
    'cod', 0, 0, 0
  );

  for v_item in select value from jsonb_array_elements(p_items)
  loop
    v_variant_id := (v_item ->> 'variant_id')::uuid;
    v_quantity := (v_item ->> 'quantity')::integer;
    if v_quantity < 1 or v_quantity > 20 then
      raise exception 'Each item quantity must be between 1 and 20.';
    end if;

    select pv.product_id, p.name, p.brand, pv.size, pv.color, p.price_mmk
      into v_product_id, v_product_name, v_brand, v_size, v_color, v_price
    from public.product_variants pv
    join public.products p on p.id = pv.product_id
    where pv.id = v_variant_id
      and pv.is_active and p.is_active
    for update of pv;

    if not found then
      raise exception 'A selected product option is unavailable.';
    end if;

    update public.product_variants
    set stock_quantity = stock_quantity - v_quantity
    where id = v_variant_id and stock_quantity >= v_quantity;

    if not found then
      raise exception 'Not enough stock for % (%).', v_product_name, v_size;
    end if;

    v_line_total := v_price * v_quantity;
    v_subtotal := v_subtotal + v_line_total;

    insert into public.order_items (
      order_id, product_id, variant_id, product_name, brand,
      selected_size, selected_color, quantity, unit_price_mmk, line_total_mmk
    ) values (
      v_order_id, v_product_id, v_variant_id, v_product_name, v_brand,
      v_size, v_color, v_quantity, v_price, v_line_total
    );
  end loop;

  update public.orders
  set subtotal_mmk = v_subtotal, total_mmk = v_subtotal
  where id = v_order_id;

  return query select v_order_id, v_order_number, v_subtotal;
end;
$$;

revoke all on function public.place_cod_order(text, text, text, text, jsonb) from public;
grant execute on function public.place_cod_order(text, text, text, text, jsonb) to anon, authenticated;

grant select on public.categories, public.products, public.product_variants to anon, authenticated;
grant select on public.profiles, public.orders, public.order_items to authenticated;
grant insert, update, delete on public.categories, public.products, public.product_variants to authenticated;
grant update on public.orders to authenticated;

