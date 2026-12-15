-- Admin endpoint support. Apply after 202612150004_admin_analytics.sql.
-- Keep authorization in Postgres; no client can set order totals or payment state.

alter table public.restaurant_info add column if not exists logo_url text;

create or replace function public.sync_profile_email_from_auth()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.email is distinct from new.email then
    update public.profiles set email = coalesce(new.email, '') where id = new.id;
  end if;
  return new;
end;
$$;
revoke all on function public.sync_profile_email_from_auth() from public, anon, authenticated;
drop trigger if exists auth_user_email_to_profile on auth.users;
create trigger auth_user_email_to_profile
  after update of email on auth.users
  for each row execute procedure public.sync_profile_email_from_auth();

create or replace function public.admin_delete_category(p_category_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;
  if not exists (select 1 from public.categories where id = p_category_id) then
    raise exception 'Category not found' using errcode = 'P0002';
  end if;
  if exists (select 1 from public.food_items where category_id = p_category_id) then
    raise exception 'Move or remove this category’s menu items before deleting it' using errcode = '23503';
  end if;
  delete from public.categories where id = p_category_id;
end;
$$;
revoke all on function public.admin_delete_category(uuid) from public, anon;
grant execute on function public.admin_delete_category(uuid) to authenticated;
revoke delete on public.categories from authenticated;

create or replace function public.admin_list_customers(p_limit integer default 25, p_offset integer default 0)
returns table(
  id uuid,
  email text,
  name text,
  surname text,
  contact_number text,
  display_name text,
  role public.app_role,
  created_at timestamptz,
  order_count bigint,
  has_more boolean
)
language plpgsql
stable
security invoker
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;
  if p_limit is null or p_limit not between 1 and 100 or p_offset is null or p_offset < 0 then
    raise exception 'Invalid customer page' using errcode = '22023';
  end if;
  return query
    select p.id, p.email, p.name, p.surname, p.contact_number, p.display_name, p.role, p.created_at,
      (select count(*) from public.orders o where o.customer_id = p.id)::bigint,
      (p_offset + p_limit < count(*) over())
    from public.profiles p
    where p.role = 'customer'::public.app_role
    order by p.created_at desc, p.id
    limit p_limit offset p_offset;
end;
$$;
revoke all on function public.admin_list_customers(integer, integer) from public, anon;
grant execute on function public.admin_list_customers(integer, integer) to authenticated;

create or replace function public.admin_analytics_summary(p_days integer default 7)
returns table(total_revenue numeric, paid_order_count bigint, average_order_value numeric)
language plpgsql
stable
security invoker
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;
  if p_days is null or p_days not between 1 and 90 then
    raise exception 'Days must be from 1 to 90' using errcode = '22023';
  end if;
  return query
    select coalesce(sum(pt.amount), 0)::numeric,
      count(distinct pt.order_id)::bigint,
      coalesce(sum(pt.amount) / nullif(count(distinct pt.order_id), 0), 0)::numeric
    from public.payment_transactions pt
    join public.orders o on o.id = pt.order_id
    where pt.status = 'succeeded'
      and o.status <> 'cancelled'
      and pt.paid_at >= (((now() at time zone 'Africa/Johannesburg')::date - (p_days - 1))::timestamp at time zone 'Africa/Johannesburg');
end;
$$;
revoke all on function public.admin_analytics_summary(integer) from public, anon;
grant execute on function public.admin_analytics_summary(integer) to authenticated;
