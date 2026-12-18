-- Keep Google OAuth profile data safe and complete names consistent.
create or replace function public.create_profile_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_full_name text;
  v_first_name text;
  v_surname text;
  v_is_google boolean;
begin
  v_full_name := coalesce(
    nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(btrim(new.raw_user_meta_data ->> 'name'), ''),
    nullif(btrim(new.raw_user_meta_data ->> 'display_name'), ''),
    ''
  );
  v_first_name := coalesce(
    nullif(btrim(new.raw_user_meta_data ->> 'given_name'), ''),
    nullif(btrim(new.raw_user_meta_data ->> 'first_name'), ''),
    nullif(split_part(v_full_name, ' ', 1), ''),
    ''
  );
  v_surname := coalesce(
    nullif(btrim(new.raw_user_meta_data ->> 'surname'), ''),
    nullif(btrim(new.raw_user_meta_data ->> 'family_name'), ''),
    nullif(btrim(regexp_replace(v_full_name, '^\S+\s*', '')), ''),
    ''
  );
  v_is_google := coalesce(new.raw_app_meta_data ->> 'provider', '') = 'google';

  insert into public.profiles (
    id, email, display_name, name, surname, contact_number, address
  ) values (
    new.id,
    coalesce(new.email, ''),
    coalesce(
      nullif(btrim(new.raw_user_meta_data ->> 'display_name'), ''),
      nullif(v_full_name, ''),
      concat_ws(' ', v_first_name, v_surname)
    ),
    v_first_name,
    v_surname,
    case when v_is_google then '' else coalesce(new.raw_user_meta_data ->> 'contact_number', '') end,
    case when v_is_google then '' else coalesce(new.raw_user_meta_data ->> 'address', '') end
  )
  on conflict (id) do nothing;
  return new;
end;
$$;
revoke all on function public.create_profile_for_new_user() from public, anon, authenticated;

comment on function public.create_profile_for_new_user() is
  'Creates customer profiles from signup metadata. Google names are split into name and surname; role is never read from metadata.';

-- Check profile completeness before the underlying RPC can return an idempotent
-- order or fail for an unrelated reason such as a closed restaurant.
do $$
begin
  if to_regprocedure('public.place_order_unchecked(jsonb,text,text,jsonb,text)') is null then
    alter function public.place_order(jsonb, text, text, jsonb, text)
      rename to place_order_unchecked;
  end if;
end;
$$;

revoke all on function public.place_order_unchecked(jsonb, text, text, jsonb, text)
  from public, anon, authenticated;

create or replace function public.place_order(
  p_items jsonb,
  p_idempotency_key text,
  p_fulfillment_type text default 'pickup',
  p_delivery_address jsonb default '{}'::jsonb,
  p_notes text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_profile public.profiles%rowtype;
begin
  if v_user_id is null then
    raise exception 'Please sign in' using errcode = '42501';
  end if;

  select * into v_profile from public.profiles where id = v_user_id;
  if not found then
    raise exception 'Profile not found' using errcode = 'P0002';
  end if;
  if length(btrim(coalesce(v_profile.name, ''))) < 2
    or length(btrim(coalesce(v_profile.surname, ''))) < 2
    or btrim(coalesce(v_profile.contact_number, '')) = ''
    or btrim(coalesce(v_profile.address, '')) = ''
  then
    raise exception 'Complete your profile before placing an order.' using errcode = 'P0001';
  end if;

  return public.place_order_unchecked(
    p_items, p_idempotency_key, p_fulfillment_type, p_delivery_address, p_notes
  );
end;
$$;

revoke all on function public.place_order(jsonb, text, text, jsonb, text)
  from public, anon;
grant execute on function public.place_order(jsonb, text, text, jsonb, text)
  to authenticated;
