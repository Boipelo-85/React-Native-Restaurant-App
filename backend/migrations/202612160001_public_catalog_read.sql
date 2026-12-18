-- Let customers see the full public catalog.
--
-- The previous policies hid unavailable food items and all restaurant details
-- while the restaurant was closed. The customer app needs both: sold-out items
-- must render as "Sold out" (ordering is still rejected server-side by
-- place_order), and the home screen must show the closed state, opening hours
-- and delivery fee while is_open = false.
--
-- Nothing private is exposed: menu names, descriptions, prices and public
-- business details were already readable; orders, payments, profiles and
-- payment methods keep their existing restrictive policies. Admins still have
-- full access through the "admins manage ..." policies, so these permissive
-- read policies do not weaken write security.

drop policy if exists "public reads available menu items" on public.food_items;
drop policy if exists "public reads menu items" on public.food_items;
create policy "public reads menu items" on public.food_items
  for select to anon, authenticated using (true);

drop policy if exists "public reads open restaurant details" on public.restaurant_info;
drop policy if exists "public reads restaurant details" on public.restaurant_info;
create policy "public reads restaurant details" on public.restaurant_info
  for select to anon, authenticated using (true);
