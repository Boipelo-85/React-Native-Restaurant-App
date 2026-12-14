-- Stage 1: auth profile fields and user-scoped saved payment methods.
-- This extends the existing restaurant schema without changing its app_role enum.

alter table public.profiles
  add column if not exists name text not null default '',
  add column if not exists surname text not null default '',
  add column if not exists contact_number text not null default '',
  add column if not exists address text not null default '';

create table if not exists public.payment_methods (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  brand text not null check (length(btrim(brand)) > 0),
  last4 text not null check (last4 ~ '^[0-9]{4}$'),
  expiry_month smallint not null check (expiry_month between 1 and 12),
  expiry_year smallint not null check (expiry_year between 2000 and 9999),
  provider_token text not null check (length(btrim(provider_token)) > 0),
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists payment_methods_user_id_idx
  on public.payment_methods(user_id);

create unique index if not exists payment_methods_one_default_per_user_uidx
  on public.payment_methods(user_id)
  where is_default;

-- The metadata is untrusted input. In particular, role is deliberately omitted
-- so signup metadata can never promote an account to administrator.
create or replace function public.create_profile_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (
    id, email, display_name, name, surname, contact_number, address
  ) values (
    new.id,
    coalesce(new.email, ''),
    coalesce(nullif(btrim(new.raw_user_meta_data ->> 'display_name'), ''),
      concat_ws(' ', nullif(btrim(new.raw_user_meta_data ->> 'name'), ''),
                     nullif(btrim(new.raw_user_meta_data ->> 'surname'), ''))),
    coalesce(new.raw_user_meta_data ->> 'name', ''),
    coalesce(new.raw_user_meta_data ->> 'surname', ''),
    coalesce(new.raw_user_meta_data ->> 'contact_number', ''),
    coalesce(new.raw_user_meta_data ->> 'address', '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;
revoke all on function public.create_profile_for_new_user() from public, anon, authenticated;

-- Keep both SECURITY DEFINER helpers safe from search_path object shadowing.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where id = (select auth.uid())
      and role = 'admin'::public.app_role
  );
$$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := pg_catalog.now();
  return new;
end;
$$;
revoke all on function public.set_updated_at() from public, anon, authenticated;

drop trigger if exists payment_methods_set_updated_at on public.payment_methods;
create trigger payment_methods_set_updated_at
  before update on public.payment_methods
  for each row execute procedure public.set_updated_at();

alter table public.profiles enable row level security;
alter table public.payment_methods enable row level security;

-- The existing SELECT policy lets a user read their profile and admins read all.
-- This additional policy allows profile edits only for the matching auth.uid().
drop policy if exists "users update their profile" on public.profiles;
create policy "users update their profile" on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

drop policy if exists "users manage their payment methods" on public.payment_methods;
create policy "users manage their payment methods" on public.payment_methods
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

revoke all on public.payment_methods from public, anon, authenticated;
grant select (
  id, user_id, brand, last4, expiry_month, expiry_year, is_default, created_at, updated_at
) on public.payment_methods to authenticated;
grant update (is_default) on public.payment_methods to authenticated;
grant delete on public.payment_methods to authenticated;

-- Users can update contact details only. They cannot change role, email, or IDs.
revoke update on public.profiles from public, anon, authenticated;
grant update (name, surname, contact_number, address) on public.profiles to authenticated;

comment on table public.payment_methods is
  'Stores a payment-provider token and display metadata only. Never store full card numbers or CVV.';
comment on column public.payment_methods.provider_token is
  'Provider-issued token only; do not store a PAN or CVV. Not selectable by client roles.';
comment on function public.create_profile_for_new_user() is
  'Creates a customer profile from signup metadata. Role is never read from metadata.';

-- Promote a trusted account only from the Supabase SQL Editor:
-- update public.profiles set role = 'admin' where email = 'trusted-admin@example.com';
