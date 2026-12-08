-- Core restaurant administration schema for Supabase.
-- Apply once to a new Supabase project. Admin roles are provisioned only by a trusted operator.

create type public.app_role as enum ('customer', 'admin');
create type public.order_status as enum ('pending', 'confirmed', 'preparing', 'ready', 'completed', 'cancelled');
create type public.payment_status as enum ('pending', 'succeeded', 'failed', 'refunded');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  display_name text,
  role public.app_role not null default 'customer',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.restaurants (
  id uuid primary key default gen_random_uuid(),
  singleton boolean not null default true unique check (singleton),
  name text not null,
  description text not null default '',
  phone text not null default '',
  email text not null default '',
  address text not null default '',
  currency text not null default 'ZAR' check (currency ~ '^[A-Z]{3}$'),
  timezone text not null default 'Africa/Johannesburg',
  is_open boolean not null default true,
  opening_hours jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (length(trim(name)) > 0),
  description text not null default '',
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.menu_items (
  id uuid primary key default gen_random_uuid(),
  category_id uuid references public.categories(id) on delete set null,
  name text not null check (length(trim(name)) > 0),
  description text not null default '',
  price numeric(10,2) not null check (price >= 0),
  image_url text,
  is_available boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number bigint generated always as identity unique,
  customer_id uuid not null references public.profiles(id),
  status public.order_status not null default 'pending',
  customer_name text not null default '',
  customer_email text not null default '',
  customer_phone text not null default '',
  fulfillment_type text not null default 'pickup' check (fulfillment_type in ('pickup', 'delivery', 'dine_in')),
  delivery_address jsonb not null default '{}'::jsonb,
  subtotal numeric(10,2) not null check (subtotal >= 0),
  total numeric(10,2) not null check (total >= 0),
  currency text not null default 'ZAR' check (currency ~ '^[A-Z]{3}$'),
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Keep item name and price snapshots so order history remains correct when the menu changes.
create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  menu_item_id uuid references public.menu_items(id) on delete set null,
  item_name text not null,
  unit_price numeric(10,2) not null check (unit_price >= 0),
  quantity integer not null check (quantity > 0),
  special_instructions text not null default '',
  created_at timestamptz not null default now()
);

create table public.order_status_history (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.orders(id) on delete cascade,
  previous_status public.order_status,
  new_status public.order_status not null,
  changed_by uuid references public.profiles(id) on delete set null,
  changed_at timestamptz not null default now()
);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references public.orders(id) on delete cascade,
  provider text not null,
  provider_reference text,
  amount numeric(10,2) not null check (amount >= 0),
  currency text not null default 'ZAR' check (currency ~ '^[A-Z]{3}$'),
  status public.payment_status not null default 'pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index menu_items_category_sort_idx on public.menu_items(category_id, sort_order, name);
create index categories_active_sort_idx on public.categories(is_active, sort_order, name);
create index orders_customer_created_idx on public.orders(customer_id, created_at desc);
create index orders_status_created_idx on public.orders(status, created_at desc);
create index order_items_order_idx on public.order_items(order_id);
create index order_history_order_changed_idx on public.order_status_history(order_id, changed_at desc);
create index payments_status_created_idx on public.payments(status, created_at desc);

-- This helper is safe to expose: unauthenticated requests have no auth.uid() and always return false.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'admin'
  );
$$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

create or replace function public.create_profile_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, display_name)
  values (new.id, coalesce(new.email, ''), coalesce(new.raw_user_meta_data ->> 'display_name', ''))
  on conflict (id) do nothing;
  return new;
end;
$$;
revoke all on function public.create_profile_for_new_user() from public, anon, authenticated;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.create_profile_for_new_user();

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
revoke all on function public.set_updated_at() from public, anon, authenticated;

create trigger profiles_set_updated_at before update on public.profiles for each row execute procedure public.set_updated_at();
create trigger restaurants_set_updated_at before update on public.restaurants for each row execute procedure public.set_updated_at();
create trigger categories_set_updated_at before update on public.categories for each row execute procedure public.set_updated_at();
create trigger menu_items_set_updated_at before update on public.menu_items for each row execute procedure public.set_updated_at();
create trigger orders_set_updated_at before update on public.orders for each row execute procedure public.set_updated_at();
create trigger payments_set_updated_at before update on public.payments for each row execute procedure public.set_updated_at();

-- Enforce an explicit order lifecycle and write an immutable status audit row on each change.
create or replace function public.enforce_order_status_transition()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'UPDATE' and old.status is distinct from new.status then
    if not (
      (old.status = 'pending' and new.status in ('confirmed', 'cancelled')) or
      (old.status = 'confirmed' and new.status in ('preparing', 'cancelled')) or
      (old.status = 'preparing' and new.status in ('ready', 'cancelled')) or
      (old.status = 'ready' and new.status in ('completed', 'cancelled'))
    ) then
      raise exception 'Invalid order status transition: % -> %', old.status, new.status using errcode = '22023';
    end if;
    insert into public.order_status_history(order_id, previous_status, new_status, changed_by)
    values (new.id, old.status, new.status, auth.uid());
  elsif tg_op = 'INSERT' then
    insert into public.order_status_history(order_id, previous_status, new_status, changed_by)
    values (new.id, null, new.status, auth.uid());
  end if;
  return new;
end;
$$;
revoke all on function public.enforce_order_status_transition() from public, anon, authenticated;
create trigger orders_status_audit after insert or update on public.orders
  for each row execute procedure public.enforce_order_status_transition();

alter table public.profiles enable row level security;
alter table public.restaurants enable row level security;
alter table public.categories enable row level security;
alter table public.menu_items enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.order_status_history enable row level security;
alter table public.payments enable row level security;

-- Clear default API grants, then grant only operations used by the application.
revoke all on public.profiles, public.restaurants, public.categories, public.menu_items,
  public.orders, public.order_items, public.order_status_history, public.payments from anon, authenticated;
grant select on public.profiles to authenticated;
grant select on public.restaurants, public.categories, public.menu_items to anon, authenticated;
grant insert, update, delete on public.restaurants, public.categories, public.menu_items to authenticated;
grant select, update (status) on public.orders to authenticated;
grant select on public.order_items, public.order_status_history, public.payments to authenticated;

create policy "users read their profile; admins read all" on public.profiles
  for select to authenticated using (id = (select auth.uid()) or (select public.is_admin()));
create policy "admins manage restaurant details" on public.restaurants
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "public reads open restaurant details" on public.restaurants
  for select to anon, authenticated using (is_open or (select public.is_admin()));
create policy "admins manage categories" on public.categories
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "public reads active categories" on public.categories
  for select to anon, authenticated using (
    (is_active and exists (select 1 from public.menu_items m where m.category_id = public.categories.id and m.is_available))
    or (select public.is_admin())
  );
create policy "admins manage menu items" on public.menu_items
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "public reads available menu items" on public.menu_items
  for select to anon, authenticated using (is_available or (select public.is_admin()));
create policy "customers read own orders; admins read all" on public.orders
  for select to authenticated using (customer_id = (select auth.uid()) or (select public.is_admin()));
create policy "admins update order status" on public.orders
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "customers read own order items; admins read all" on public.order_items
  for select to authenticated using (
    exists (select 1 from public.orders o where o.id = order_id and (o.customer_id = (select auth.uid()) or (select public.is_admin())))
  );
create policy "customers and admins read order status history" on public.order_status_history
  for select to authenticated using (
    (select public.is_admin()) or exists (select 1 from public.orders o where o.id = order_id and o.customer_id = (select auth.uid()))
  );
create policy "customers and admins read payments" on public.payments
  for select to authenticated using (
    (select public.is_admin()) or exists (select 1 from public.orders o where o.id = order_id and o.customer_id = (select auth.uid()))
  );

-- Menu photos are public to display in the catalog; only administrators may upload or remove them.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('menu-images', 'menu-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;
create policy "public reads menu images" on storage.objects
  for select to anon, authenticated using (bucket_id = 'menu-images');
create policy "admins upload menu images" on storage.objects
  for insert to authenticated with check (bucket_id = 'menu-images' and (select public.is_admin()));
create policy "admins update menu images" on storage.objects
  for update to authenticated using (bucket_id = 'menu-images' and (select public.is_admin()))
  with check (bucket_id = 'menu-images' and (select public.is_admin()));
create policy "admins delete menu images" on storage.objects
  for delete to authenticated using (bucket_id = 'menu-images' and (select public.is_admin()));

-- Admin-only analytics. Revenue counts successfully paid, non-cancelled orders, not merely placed orders.
create or replace function public.admin_order_statistics(p_day date default null)
returns table (revenue numeric, order_count bigint, average_order_value numeric, pending_orders bigint)
language plpgsql
stable
security invoker
set search_path = public
as $$
declare
  v_timezone text := coalesce((select r.timezone from public.restaurants r limit 1), 'UTC');
  v_day date;
begin
  if not public.is_admin() then raise exception 'Administrator access required' using errcode = '42501'; end if;
  v_day := coalesce(p_day, (now() at time zone v_timezone)::date);
  return query
  select
    coalesce((select sum(p.amount) from public.payments p join public.orders o on o.id = p.order_id
      where p.status = 'succeeded' and o.status <> 'cancelled'
        and (p.created_at at time zone v_timezone)::date = v_day), 0)::numeric,
    (select count(*) from public.orders o where o.status <> 'cancelled'
      and (o.created_at at time zone v_timezone)::date = v_day),
    coalesce((select sum(p.amount) / nullif(count(*), 0)
      from public.payments p join public.orders o on o.id = p.order_id
      where p.status = 'succeeded' and o.status <> 'cancelled'
        and (p.created_at at time zone v_timezone)::date = v_day), 0)::numeric,
    (select count(*) from public.orders o where o.status = 'pending'
      and (o.created_at at time zone v_timezone)::date = v_day);
end;
$$;

create or replace function public.admin_revenue_by_day(p_days integer default 7)
returns table (revenue_day date, revenue numeric)
language plpgsql
stable
security invoker
set search_path = public
as $$
declare
  v_timezone text := coalesce((select r.timezone from public.restaurants r limit 1), 'UTC');
  v_today date;
begin
  if not public.is_admin() then raise exception 'Administrator access required' using errcode = '42501'; end if;
  v_today := (now() at time zone v_timezone)::date;
  if p_days < 1 or p_days > 90 then raise exception 'p_days must be from 1 to 90' using errcode = '22023'; end if;
  return query
  with days as (
    select generate_series(v_today - (p_days - 1), v_today, interval '1 day')::date as day
  ), paid as (
    select (p.created_at at time zone v_timezone)::date as day, sum(p.amount)::numeric as amount
    from public.payments p join public.orders o on o.id = p.order_id
    where p.status = 'succeeded' and o.status <> 'cancelled'
      and (p.created_at at time zone v_timezone)::date >= v_today - (p_days - 1)
    group by 1
  )
  select days.day, coalesce(paid.amount, 0)::numeric from days left join paid on paid.day = days.day order by days.day;
end;
$$;

create or replace function public.admin_popular_items(p_days integer default 7, p_limit integer default 4)
returns table (item_name text, quantity_sold bigint)
language plpgsql
stable
security invoker
set search_path = public
as $$
begin
  if not public.is_admin() then raise exception 'Administrator access required' using errcode = '42501'; end if;
  if p_days < 1 or p_days > 90 or p_limit < 1 or p_limit > 50 then raise exception 'Invalid analytics range' using errcode = '22023'; end if;
  return query
  select oi.item_name, sum(oi.quantity)::bigint
  from public.order_items oi join public.orders o on o.id = oi.order_id
  where o.status <> 'cancelled' and o.created_at >= now() - make_interval(days => p_days)
  group by oi.item_name order by sum(oi.quantity) desc, oi.item_name limit p_limit;
end;
$$;

revoke all on function public.admin_order_statistics(date) from public, anon;
revoke all on function public.admin_revenue_by_day(integer) from public, anon;
revoke all on function public.admin_popular_items(integer, integer) from public, anon;
grant execute on function public.admin_order_statistics(date) to authenticated;
grant execute on function public.admin_revenue_by_day(integer) to authenticated;
grant execute on function public.admin_popular_items(integer, integer) to authenticated;

-- Orders/items are created by a trusted checkout Edge Function after server-side price validation.
-- Payment rows are created/updated only by a trusted payment Edge Function or webhook.
-- Never grant clients access to profiles.role or server secret/service-role credentials.
-- After inviting the first administrator through Supabase Auth, promote that account in SQL Editor:
-- update public.profiles set role = 'admin' where email = 'trusted-admin@example.com';

