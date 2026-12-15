drop function if exists public.admin_order_statistics(date);
drop function if exists public.admin_revenue_by_day(integer);
drop function if exists public.admin_popular_items(integer,integer);

create or replace function public.admin_sales_per_day(p_days integer default 7)
returns table(sales_day date,revenue numeric) language plpgsql stable security invoker set search_path='' as $$
begin
 if not public.is_admin() then return; end if;
 if p_days not between 1 and 90 then raise exception 'Days must be from 1 to 90' using errcode='22023'; end if;
 return query with days as(select generate_series((now() at time zone 'Africa/Johannesburg')::date-(p_days-1),(now() at time zone 'Africa/Johannesburg')::date,interval '1 day')::date d), paid as(
  select (p.paid_at at time zone 'Africa/Johannesburg')::date d,sum(p.amount)::numeric amount from public.payment_transactions p join public.orders o on o.id=p.order_id
  where p.status='succeeded' and o.status<>'cancelled' and p.paid_at >= (((now() at time zone 'Africa/Johannesburg')::date-(p_days-1))::timestamp at time zone 'Africa/Johannesburg') group by 1)
 select days.d,coalesce(paid.amount,0) from days left join paid using(d) order by days.d;
end $$;
create or replace function public.admin_orders_per_day(p_days integer default 7)
returns table(order_day date,orders_count bigint) language plpgsql stable security invoker set search_path='' as $$
begin
 if not public.is_admin() then return; end if; if p_days not between 1 and 90 then raise exception 'Days must be from 1 to 90' using errcode='22023'; end if;
 return query select (o.created_at at time zone 'Africa/Johannesburg')::date,count(*)::bigint from public.orders o where o.status<>'cancelled' and o.payment_status<>'failed' and o.created_at>=(((now() at time zone 'Africa/Johannesburg')::date-(p_days-1))::timestamp at time zone 'Africa/Johannesburg') group by 1 order by 1;
end $$;
create or replace function public.admin_best_selling_items(p_days integer default 30,p_limit integer default 10)
returns table(item_name text,quantity_sold bigint) language plpgsql stable security invoker set search_path='' as $$
begin if not public.is_admin() then return; end if; if p_days not between 1 and 90 or p_limit not between 1 and 50 then raise exception 'Invalid analytics range' using errcode='22023'; end if;
 return query select oi.item_name,sum(oi.quantity)::bigint from public.order_items oi join public.orders o on o.id=oi.order_id where o.status<>'cancelled' and o.payment_status<>'failed' and o.created_at>=(((now() at time zone 'Africa/Johannesburg')::date-(p_days-1))::timestamp at time zone 'Africa/Johannesburg') group by oi.item_name order by sum(oi.quantity) desc limit p_limit;
end $$;
create or replace function public.admin_revenue_by_category(p_days integer default 30)
returns table(category_name text,revenue numeric) language plpgsql stable security invoker set search_path='' as $$
begin if not public.is_admin() then return; end if; if p_days not between 1 and 90 then raise exception 'Days must be from 1 to 90' using errcode='22023'; end if;
 return query select coalesce(oi.category_name_snapshot,'Uncategorized'),sum(oi.line_total)::numeric from public.order_items oi join public.orders o on o.id=oi.order_id join public.payment_transactions p on p.order_id=o.id
 where o.status<>'cancelled' and o.payment_status<>'failed' and p.status='succeeded' and p.paid_at>=(((now() at time zone 'Africa/Johannesburg')::date-(p_days-1))::timestamp at time zone 'Africa/Johannesburg') group by 1 order by 2 desc;
end $$;
create or replace function public.admin_orders_by_status()
returns table(order_status public.order_status,orders_count bigint) language plpgsql stable security invoker set search_path='' as $$
begin if not public.is_admin() then return; end if; return query select o.status,count(*)::bigint from public.orders o where o.status<>'cancelled' and o.payment_status<>'failed' group by o.status order by o.status;
end $$;

revoke all on function public.admin_sales_per_day(integer) from public,anon;
revoke all on function public.admin_orders_per_day(integer) from public,anon;
revoke all on function public.admin_best_selling_items(integer,integer) from public,anon;
revoke all on function public.admin_revenue_by_category(integer) from public,anon;
revoke all on function public.admin_orders_by_status() from public,anon;
grant execute on function public.admin_sales_per_day(integer),public.admin_orders_per_day(integer),public.admin_best_selling_items(integer,integer),public.admin_revenue_by_category(integer),public.admin_orders_by_status() to authenticated;
