-- Additive completion of the Supabase restaurant schema. Never rewrite applied migrations.
do $$ begin
  if to_regclass('public.restaurant_info') is null and to_regclass('public.restaurants') is not null then
    alter table public.restaurants rename to restaurant_info;
  end if;
  if to_regclass('public.food_items') is null and to_regclass('public.menu_items') is not null then
    alter table public.menu_items rename to food_items;
  end if;
  if to_regclass('public.payment_transactions') is null and to_regclass('public.payments') is not null then
    alter table public.payments rename to payment_transactions;
  end if;
end $$;

alter table public.restaurant_info add column if not exists delivery_fee numeric(10,2) not null default 0 check (delivery_fee >= 0);
create or replace function public.prevent_restaurant_singleton_delete()
returns trigger language plpgsql set search_path='' as $$
begin raise exception 'The restaurant details row cannot be deleted' using errcode='22023'; end $$;
drop trigger if exists restaurant_info_protect_singleton on public.restaurant_info;
create trigger restaurant_info_protect_singleton before delete on public.restaurant_info for each row execute procedure public.prevent_restaurant_singleton_delete();
alter table public.orders add column if not exists idempotency_key text;
alter table public.orders add column if not exists surname_snapshot text not null default '';
alter table public.orders add column if not exists delivery_fee numeric(10,2) not null default 0 check (delivery_fee >= 0);
create unique index if not exists orders_customer_idempotency_uidx on public.orders(customer_id,idempotency_key) where idempotency_key is not null;
alter table public.orders alter column customer_id drop not null;
alter table public.orders drop constraint if exists orders_customer_id_fkey;
alter table public.orders add constraint orders_customer_id_fkey foreign key(customer_id) references public.profiles(id) on delete set null;
alter table public.order_items add column if not exists category_name_snapshot text not null default '';
alter table public.order_items add column if not exists options_snapshot jsonb not null default '[]'::jsonb;
alter table public.order_items add column if not exists line_total numeric(10,2) not null default 0 check(line_total >= 0);

create table if not exists public.food_option_groups(
 id uuid primary key default gen_random_uuid(), food_item_id uuid not null references public.food_items(id) on delete cascade,
 name text not null check(length(btrim(name))>0), min_select integer not null default 0 check(min_select>=0),
 max_select integer not null default 1 check(max_select>=min_select), required boolean not null default false,
 sort_order integer not null default 0, created_at timestamptz not null default now(), unique(food_item_id,name)
);
create table if not exists public.food_options(
 id uuid primary key default gen_random_uuid(), group_id uuid not null references public.food_option_groups(id) on delete cascade,
 name text not null check(length(btrim(name))>0), price numeric(10,2) not null default 0 check(price>=0),
 is_available boolean not null default true, sort_order integer not null default 0, created_at timestamptz not null default now(), unique(group_id,name)
);
create index if not exists food_option_groups_food_idx on public.food_option_groups(food_item_id,sort_order);
create index if not exists food_options_group_idx on public.food_options(group_id,sort_order);

alter table public.payment_transactions add column if not exists user_id uuid references public.profiles(id) on delete set null;
alter table public.payment_transactions add column if not exists payment_method_id uuid references public.payment_methods(id) on delete set null;
alter table public.payment_transactions add column if not exists authorization_url text;
alter table public.payment_transactions add column if not exists access_code text;
alter table public.payment_transactions add column if not exists idempotency_key text;
alter table public.payment_transactions add column if not exists paid_at timestamptz;
create unique index if not exists payment_transactions_reference_uidx on public.payment_transactions(provider_reference) where provider_reference is not null;
create table if not exists public.payment_webhook_events(
 event_id text primary key, event_type text not null, provider_reference text, received_at timestamptz not null default now(), processed_at timestamptz
);
create index if not exists payment_transactions_user_created_idx on public.payment_transactions(user_id,created_at desc);
create index if not exists payment_transactions_payment_method_idx on public.payment_transactions(payment_method_id) where payment_method_id is not null;
create index if not exists payment_webhook_events_reference_idx on public.payment_webhook_events(provider_reference,received_at desc);

alter table public.food_option_groups enable row level security;
alter table public.food_options enable row level security;
alter table public.payment_webhook_events enable row level security;
drop policy if exists "public reads active option groups" on public.food_option_groups;
create policy "public reads active option groups" on public.food_option_groups for select to anon,authenticated using(
 exists(select 1 from public.food_items f where f.id=food_item_id and f.is_available)
);
drop policy if exists "admins manage option groups" on public.food_option_groups;
create policy "admins manage option groups" on public.food_option_groups for all to authenticated using((select public.is_admin())) with check((select public.is_admin()));
drop policy if exists "public reads active options" on public.food_options;
create policy "public reads active options" on public.food_options for select to anon,authenticated using(is_available and exists(
 select 1 from public.food_option_groups g join public.food_items f on f.id=g.food_item_id where g.id=group_id and f.is_available
));
drop policy if exists "admins manage options" on public.food_options;
create policy "admins manage options" on public.food_options for all to authenticated using((select public.is_admin())) with check((select public.is_admin()));
grant select on public.food_option_groups, public.food_options to anon,authenticated;
grant insert,update,delete on public.food_option_groups, public.food_options to authenticated;
revoke all on public.payment_webhook_events from public,anon,authenticated;
revoke insert,update,delete on public.orders,public.order_items from anon,authenticated;
revoke update on public.orders from authenticated;
grant select on public.orders,public.order_items to authenticated;
revoke all on public.payment_transactions from public,anon,authenticated;
grant select on public.payment_transactions to authenticated;

-- Saved-card lifecycle: provider tokens are never exposed to user sessions.
create or replace function public.set_default_payment_method(p_payment_method_id uuid)
returns void language plpgsql security definer set search_path='' as $$
declare v_user uuid := auth.uid();
begin
 if v_user is null then raise exception 'Please sign in' using errcode='42501'; end if;
 if not exists(select 1 from public.payment_methods where id=p_payment_method_id and user_id=v_user) then raise exception 'Payment method not found' using errcode='P0002'; end if;
 update public.payment_methods set is_default=false where user_id=v_user and is_default;
 update public.payment_methods set is_default=true where id=p_payment_method_id and user_id=v_user;
end $$;
revoke all on function public.set_default_payment_method(uuid) from public,anon;
grant execute on function public.set_default_payment_method(uuid) to authenticated;

comment on table public.payment_methods is 'Only provider authorization tokens and masked display metadata; never PAN or CVV.';
comment on table public.payment_webhook_events is 'Service-only idempotency ledger for verified payment webhooks.';
