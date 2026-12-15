alter table public.orders add column if not exists payment_status public.payment_status not null default 'pending';

create or replace function public.enforce_order_status_transition()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_op='INSERT' then
  insert into public.order_status_history(order_id,previous_status,new_status,changed_by) values(new.id,null,new.status,auth.uid());
  return new;
 end if;
 if old.status is distinct from new.status and not (
  (old.status='pending' and new.status in ('preparing','cancelled')) or
  (old.status='preparing' and new.status in ('out_for_delivery','cancelled')) or
  (old.status='out_for_delivery' and new.status='completed')
 ) then raise exception 'Invalid order status transition' using errcode='22023'; end if;
 if old.status is distinct from new.status then
  insert into public.order_status_history(order_id,previous_status,new_status,changed_by) values(old.id,old.status,new.status,auth.uid());
 end if;
 return new;
end $$;

create or replace function public.place_order(p_items jsonb,p_idempotency_key text,p_fulfillment_type text default 'pickup',p_delivery_address jsonb default '{}'::jsonb,p_notes text default '')
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 v_uid uuid:=auth.uid(); v_profile public.profiles%rowtype; v_rest public.restaurant_info%rowtype;
 v_order public.orders%rowtype; v_line jsonb; v_item public.food_items%rowtype; v_group public.food_option_groups%rowtype;
 v_option public.food_options%rowtype; v_qty integer; v_count integer; v_min_select integer; v_base numeric; v_line_total numeric;
 v_subtotal numeric:=0; v_fee numeric:=0; v_opts jsonb; v_item_id uuid; v_option_id uuid; v_name text; v_category text;
begin
 if v_uid is null then raise exception 'Please sign in' using errcode='42501'; end if;
 if p_idempotency_key is null or length(btrim(p_idempotency_key)) not between 8 and 128 then raise exception 'A valid idempotency key is required' using errcode='22023'; end if;
 if p_items is null or jsonb_typeof(p_items)<>'array' or jsonb_array_length(p_items)=0 then raise exception 'Your cart is empty' using errcode='22023'; end if;
 if jsonb_array_length(p_items)>50 then raise exception 'A cart can contain at most 50 lines' using errcode='22023'; end if;
 if p_fulfillment_type is null or p_fulfillment_type not in ('pickup','delivery','dine_in') then raise exception 'Invalid fulfillment type' using errcode='22023'; end if;
 if p_delivery_address is not null and jsonb_typeof(p_delivery_address)<>'object' then raise exception 'Delivery address must be an object' using errcode='22023'; end if;
 if p_fulfillment_type='delivery' and (p_delivery_address is null or p_delivery_address='{}'::jsonb) then raise exception 'A delivery address is required' using errcode='22023'; end if;
 select * into v_profile from public.profiles where id=v_uid;
 if not found then raise exception 'Profile not found' using errcode='P0002'; end if;
 select * into v_order from public.orders where customer_id=v_uid and idempotency_key=p_idempotency_key;
 if found then return jsonb_build_object('order_id',v_order.id,'order_number',v_order.order_number,'subtotal',v_order.subtotal,'delivery_fee',v_order.delivery_fee,'total',v_order.total,'currency',v_order.currency,'duplicate',true); end if;
 select * into v_rest from public.restaurant_info limit 1 for share;
 if not found or not v_rest.is_open then raise exception 'Restaurant is currently closed' using errcode='P0001'; end if;
 if p_fulfillment_type='delivery' then v_fee:=v_rest.delivery_fee; end if;
 insert into public.orders(customer_id,idempotency_key,status,customer_name,surname_snapshot,customer_email,customer_phone,fulfillment_type,delivery_address,subtotal,delivery_fee,total,currency,notes,payment_status)
 values(v_uid,p_idempotency_key,'pending',v_profile.name,v_profile.surname,v_profile.email,v_profile.contact_number,p_fulfillment_type,coalesce(p_delivery_address,'{}'::jsonb),0,v_fee,0,v_rest.currency,coalesce(p_notes,''),'pending') returning * into v_order;
 for v_line in select value from jsonb_array_elements(p_items) loop
   begin v_item_id:=(v_line->>'food_item_id')::uuid; v_qty:=(v_line->>'quantity')::integer;
   exception when others then raise exception 'Each cart item needs a valid food_item_id and quantity' using errcode='22023'; end;
   if v_qty is null or v_qty not between 1 and 20 then raise exception 'Quantity must be between 1 and 20' using errcode='22023'; end if;
   if length(coalesce(v_line->>'special_instructions',''))>500 then raise exception 'Special instructions are too long' using errcode='22023'; end if;
   select * into v_item from public.food_items where id=v_item_id and is_available for share;
   if not found then raise exception 'A selected food item is unavailable' using errcode='P0001'; end if;
   v_base:=v_item.price; v_opts:='[]'::jsonb; v_name:=v_item.name;
   select coalesce(c.name,'') into v_category from public.categories c where c.id=v_item.category_id;
   if jsonb_typeof(coalesce(v_line->'options','[]'::jsonb))<>'array' then raise exception 'Options must be a list' using errcode='22023'; end if;
   for v_group in select g.* from public.food_option_groups g where g.food_item_id=v_item.id for share loop
     select count(*) into v_count from jsonb_array_elements_text(coalesce(v_line->'options','[]'::jsonb)) x(value)
       join public.food_options o on o.id::text=x.value and o.group_id=v_group.id and o.is_available;
     v_min_select := v_group.min_select;
     if v_group.required then v_min_select := greatest(v_group.min_select, 1); end if;
     if v_count < v_min_select then
       raise exception 'Choose at least % option(s) for %', v_min_select, v_group.name using errcode='22023';
     end if;
     if v_count>v_group.max_select then raise exception 'Choose no more than % option(s) for %',v_group.max_select,v_group.name using errcode='22023'; end if;
   end loop;
   select count(*) into v_count from jsonb_array_elements_text(coalesce(v_line->'options','[]'::jsonb)) x(value)
     left join public.food_options o on o.id::text=x.value and o.is_available
     left join public.food_option_groups g on g.id=o.group_id and g.food_item_id=v_item.id where o.id is null or g.id is null;
   if v_count>0 then raise exception 'An option does not belong to this food item or is unavailable' using errcode='22023'; end if;
   if (select count(*) from jsonb_array_elements_text(coalesce(v_line->'options','[]'::jsonb)))<>(select count(distinct value) from jsonb_array_elements_text(coalesce(v_line->'options','[]'::jsonb))) then raise exception 'Duplicate options are not allowed' using errcode='22023'; end if;
   for v_option_id in select value::uuid from jsonb_array_elements_text(coalesce(v_line->'options','[]'::jsonb)) loop
     select o.* into v_option from public.food_options o join public.food_option_groups g on g.id=o.group_id where o.id=v_option_id and o.is_available and g.food_item_id=v_item.id for share of o,g;
     if not found then raise exception 'A selected option is unavailable' using errcode='22023'; end if;
     v_base:=v_base+v_option.price;
   end loop;
   select coalesce(jsonb_agg(jsonb_build_object('option_id',o.id,'name',o.name,'price',o.price) order by o.name),'[]'::jsonb) into v_opts
    from jsonb_array_elements_text(coalesce(v_line->'options','[]'::jsonb)) x(value) join public.food_options o on o.id::text=x.value;
   v_line_total:=v_base*v_qty; v_subtotal:=v_subtotal+v_line_total;
   insert into public.order_items(order_id,menu_item_id,item_name,unit_price,quantity,special_instructions,category_name_snapshot,options_snapshot,line_total)
    values(v_order.id,v_item.id,v_item.name,v_base,v_qty,coalesce(v_line->>'special_instructions',''),coalesce(v_category,''),v_opts,v_line_total);
 end loop;
 update public.orders set subtotal=v_subtotal,total=v_subtotal+v_fee where id=v_order.id returning * into v_order;
 insert into public.payment_transactions(order_id,user_id,provider,amount,currency,status)
  values(v_order.id,v_uid,'paystack',v_order.total,v_order.currency,'pending') on conflict(order_id) do nothing;
 return jsonb_build_object('order_id',v_order.id,'order_number',v_order.order_number,'subtotal',v_order.subtotal,'delivery_fee',v_order.delivery_fee,'total',v_order.total,'currency',v_order.currency,'duplicate',false);
exception when unique_violation then
 select * into v_order from public.orders where customer_id=v_uid and idempotency_key=p_idempotency_key;
 if found then return jsonb_build_object('order_id',v_order.id,'order_number',v_order.order_number,'subtotal',v_order.subtotal,'delivery_fee',v_order.delivery_fee,'total',v_order.total,'currency',v_order.currency,'duplicate',true); end if;
 raise;
end $$;
revoke all on function public.place_order(jsonb,text,text,jsonb,text) from public;
grant execute on function public.place_order(jsonb,text,text,jsonb,text) to anon,authenticated;

create or replace function public.admin_update_order_status(p_order_id uuid,p_status public.order_status)
returns void language plpgsql security definer set search_path='' as $$
declare v_old public.order_status;
begin
 if not public.is_admin() then raise exception 'Administrator access required' using errcode='42501'; end if;
 if p_status is null then raise exception 'A new order status is required' using errcode='22023'; end if;
 select status into v_old from public.orders where id=p_order_id for update;
 if not found then raise exception 'Order not found' using errcode='P0002'; end if;
 if not ((v_old='pending' and p_status in ('preparing','cancelled')) or (v_old='preparing' and p_status in ('out_for_delivery','cancelled')) or (v_old='out_for_delivery' and p_status='completed')) then raise exception 'Invalid order status transition' using errcode='22023'; end if;
 if p_status='cancelled' and exists(select 1 from public.orders where id=p_order_id and payment_status='succeeded') then raise exception 'Paid orders cannot be cancelled here; issue a refund first' using errcode='22023'; end if;
 update public.orders set status=p_status where id=p_order_id;
end $$;
create or replace function public.cancel_my_order(p_order_id uuid)
returns void language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null then raise exception 'Please sign in' using errcode='42501'; end if;
 update public.orders set status='cancelled' where id=p_order_id and customer_id=auth.uid() and status='pending' and payment_status='pending';
 if not found then raise exception 'Only your pending, unpaid order can be cancelled' using errcode='22023'; end if;
end $$;
revoke all on function public.admin_update_order_status(uuid,public.order_status) from public,anon;
grant execute on function public.admin_update_order_status(uuid,public.order_status) to authenticated;
revoke all on function public.cancel_my_order(uuid) from public,anon;
grant execute on function public.cancel_my_order(uuid) to authenticated;

create or replace function public.mark_order_payment(p_order_id uuid,p_provider_reference text,p_status public.payment_status,p_amount numeric,p_currency text)
returns void language plpgsql security definer set search_path='' as $$
declare v_existing public.payment_status; v_amount numeric; v_currency text;
begin
 if p_status is null or p_status not in ('succeeded','failed') then raise exception 'Invalid payment result' using errcode='22023'; end if;
 if p_provider_reference is null or length(btrim(p_provider_reference))=0 or p_amount is null or p_currency is null then raise exception 'Verified reference, amount and currency are required' using errcode='22023'; end if;
 select status,amount,currency into v_existing,v_amount,v_currency from public.payment_transactions where order_id=p_order_id for update;
 if not found then raise exception 'Payment transaction not found' using errcode='P0002'; end if;
 if v_amount<>p_amount or v_currency<>p_currency then raise exception 'Payment amount or currency does not match' using errcode='22023'; end if;
 if v_existing='succeeded' then
  if p_status='succeeded' then return; end if;
  raise exception 'A successful payment cannot be downgraded' using errcode='22023';
 end if;
 update public.payment_transactions set status=p_status,provider_reference=p_provider_reference,paid_at=case when p_status='succeeded' then now() else null end,updated_at=now()
 where order_id=p_order_id;
 update public.orders set payment_status=p_status where id=p_order_id;
end $$;
revoke all on function public.mark_order_payment(uuid,text,public.payment_status,numeric,text) from public,anon,authenticated;
grant execute on function public.mark_order_payment(uuid,text,public.payment_status,numeric,text) to service_role;
