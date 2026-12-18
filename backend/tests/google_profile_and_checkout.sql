-- Run against the local Supabase database after `npx supabase --workdir backend db reset`.
begin;

do $$
declare
  v_user_id uuid := '8c53ba99-62f3-4fdb-b8ae-f3413a3b22d6';
  v_food_id uuid := gen_random_uuid();
  v_result jsonb;
begin
  insert into auth.users (
    id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at
  ) values (
    v_user_id, 'authenticated', 'authenticated', 'google-profile-test@example.com', '',
    now(), '{"provider":"google","providers":["google"]}'::jsonb,
    '{"full_name":"Ada Lovelace Byron","role":"admin","contact_number":"0123456789","address":"Untrusted metadata"}'::jsonb,
    now(), now()
  );

  if not exists (
    select 1 from public.profiles
    where id = v_user_id
      and name = 'Ada'
      and surname = 'Lovelace Byron'
      and contact_number = ''
      and address = ''
      and role = 'customer'::public.app_role
  ) then
    raise exception 'Google profile did not split the name, blank contact fields, and ignore role metadata';
  end if;

  perform set_config('request.jwt.claim.sub', v_user_id::text, true);
  update public.restaurant_info set is_open = true;
  insert into public.food_items (id, name, description, price, is_available)
  values (v_food_id, 'OAuth profile test item', '', 10, true);

  begin
    perform public.place_order(
      jsonb_build_array(jsonb_build_object('food_item_id', v_food_id, 'quantity', 1, 'options', '[]'::jsonb)),
      'google-profile-incomplete-test',
      'pickup',
      '{}'::jsonb,
      ''
    );
    raise exception 'Expected place_order to reject an incomplete profile';
  exception when others then
    if sqlerrm not like 'Complete your profile%' then
      raise;
    end if;
  end;

  update public.profiles
  set surname = 'Lovelace Byron', contact_number = '+27821234567', address = '12 Main Street, Cape Town'
  where id = v_user_id;

  v_result := public.place_order(
    jsonb_build_array(jsonb_build_object('food_item_id', v_food_id, 'quantity', 1, 'options', '[]'::jsonb)),
    'google-profile-complete-test',
    'pickup',
    '{}'::jsonb,
    ''
  );
  if v_result ->> 'order_id' is null then
    raise exception 'place_order did not accept a complete profile';
  end if;
end;
$$;

rollback;
