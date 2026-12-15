-- Google Auth profile metadata and customer-required fields.
-- Apply after 202612150005_admin_endpoint_support.sql.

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
    case
      when nullif(btrim(new.raw_user_meta_data ->> 'surname'), '') is not null
        then nullif(btrim(new.raw_user_meta_data ->> 'name'), '')
      else nullif(split_part(v_full_name, ' ', 1), '')
    end,
    ''
  );
  v_surname := coalesce(
    nullif(btrim(new.raw_user_meta_data ->> 'surname'), ''),
    nullif(btrim(new.raw_user_meta_data ->> 'family_name'), ''),
    nullif(btrim(regexp_replace(v_full_name, '^\S+\s*', '')), ''),
    ''
  );

  insert into public.profiles (
    id, email, display_name, name, surname, contact_number, address
  ) values (
    new.id,
    coalesce(new.email, ''),
    coalesce(nullif(btrim(new.raw_user_meta_data ->> 'display_name'), ''), nullif(v_full_name, ''), concat_ws(' ', v_first_name, v_surname)),
    v_first_name,
    v_surname,
    coalesce(new.raw_user_meta_data ->> 'contact_number', ''),
    coalesce(new.raw_user_meta_data ->> 'address', '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;
revoke all on function public.create_profile_for_new_user() from public, anon, authenticated;

create or replace function public.require_complete_profile_for_order()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.customer_id is not null and exists (
    select 1
    from public.profiles p
    where p.id = new.customer_id
      and (
        length(btrim(coalesce(p.name, ''))) < 2
        or length(btrim(coalesce(p.surname, ''))) < 2
        or btrim(coalesce(p.contact_number, '')) = ''
        or btrim(coalesce(p.address, '')) = ''
      )
  ) then
    raise exception 'Complete your profile before placing an order.' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke all on function public.require_complete_profile_for_order() from public, anon, authenticated;
drop trigger if exists orders_require_complete_profile on public.orders;
create trigger orders_require_complete_profile
  before insert on public.orders
  for each row execute procedure public.require_complete_profile_for_order();

