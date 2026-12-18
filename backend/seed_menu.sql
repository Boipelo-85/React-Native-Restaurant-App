-- KataleEats menu seed for the Supabase restaurant backend.
-- Run against a database whose menu tables are empty (fresh `supabase db reset` loads this
-- file automatically via backend/config.toml [db.seed] sql_paths).
-- Manual run on an existing database:
--   psql "postgresql://postgres:postgres@127.0.0.1:54322/postgres" -f backend/seed_menu.sql
--   (or paste into Supabase Studio -> SQL Editor for the target project)
--
-- Schema notes: food_options.price is the price delta added to the item base price.
-- There is no is_default/kind column, so "pre-selected" fillings are stored as a normal
-- optional multi-select group; default selection is a front-end concern.

begin;

-- Refuse to run on top of an existing menu so the seed can never silently merge menus.
do $$
begin
  if exists (select 1 from public.food_items limit 1)
     or exists (select 1 from public.categories limit 1)
     or exists (select 1 from public.food_option_groups limit 1) then
    raise exception 'seed_menu.sql refused: menu tables already contain rows. Run "npx supabase --workdir backend db reset" for a clean local database first.';
  end if;
end $$;

-- Supplied restaurant details. Add real contact and address values in the admin settings.
insert into public.restaurant_info as current_info(singleton,name,description,phone,email,address,currency,timezone,is_open,opening_hours,delivery_fee)
values(
  true,
  'KataleEats',
  'Kotas, fries, fried chicken and ice cream',
  '',
  '',
  '',
  'ZAR',
  'Africa/Johannesburg',
  true,
  '{"mon":{"open":"10:00","close":"21:00"},"tue":{"open":"10:00","close":"21:00"},"wed":{"open":"10:00","close":"21:00"},"thu":{"open":"10:00","close":"21:00"},"fri":{"open":"10:00","close":"22:00"},"sat":{"open":"10:00","close":"22:00"},"sun":{"open":"12:00","close":"20:00"}}'::jsonb,
  15.00
)
on conflict (singleton) do update set
  name = excluded.name,
  description = excluded.description,
  phone = case when current_info.phone = '+27 11 000 0000' then '' else current_info.phone end,
  email = case when current_info.email = 'orders@example.com' then '' else current_info.email end,
  address = case when current_info.address = '123 Main Road, Johannesburg, South Africa' then '' else current_info.address end,
  is_open = excluded.is_open,
  opening_hours = excluded.opening_hours,
  delivery_fee = excluded.delivery_fee;

-- Categories (sort_order 1-6).
insert into public.categories(id,name,description,sort_order,is_active) values
  ('50000000-0000-4000-8000-000000000001','Kotas','Loaded kotas with chips and all the fixings',1,true),
  ('50000000-0000-4000-8000-000000000002','Fries','Golden, crispy fries',2,true),
  ('50000000-0000-4000-8000-000000000003','Fried Chicken','Crispy fried chicken',3,true),
  ('50000000-0000-4000-8000-000000000004','Fries and Chicken','Combos with chips and chicken',4,true),
  ('50000000-0000-4000-8000-000000000005','Ice Cream','Something sweet',5,true),
  ('50000000-0000-4000-8000-000000000006','Cold Drinks','Cold drinks to cool down',6,true)
on conflict (id) do nothing;

-- Menu items. image_url values are 4:3 placeholders - replace with real photos later.
insert into public.food_items(id,category_id,name,description,price,image_url,is_available,sort_order) values
  -- Kotas
  ('60000000-0000-4000-8000-000000000001','50000000-0000-4000-8000-000000000001','Classic Kota','Chips, polony, Russian, egg, cheese and atchar.',35.00,'https://placehold.co/800x600/221C17/E8450C/png?text=Classic+Kota',true,1),
  ('60000000-0000-4000-8000-000000000002','50000000-0000-4000-8000-000000000001','Russian Kota','Chips, Russian, cheese, atchar and sauce.',45.00,'https://placehold.co/800x600/221C17/E8450C/png?text=Russian+Kota',true,2),
  ('60000000-0000-4000-8000-000000000003','50000000-0000-4000-8000-000000000001','Chicken Kota','Chips, fried chicken strips, cheese, atchar and lettuce.',55.00,'https://placehold.co/800x600/221C17/E8450C/png?text=Chicken+Kota',true,3),
  ('60000000-0000-4000-8000-000000000004','50000000-0000-4000-8000-000000000001','Full House Kota','Chips, polony, Russian, egg, cheese, chicken and atchar.',70.00,'https://placehold.co/800x600/221C17/E8450C/png?text=Full+House+Kota',true,4),
  -- Fries
  ('60000000-0000-4000-8000-000000000005','50000000-0000-4000-8000-000000000002','Plain Fries','Golden, crispy fries.',20.00,'https://placehold.co/800x600/221C17/E8450C/png?text=Plain+Fries',true,1),
  ('60000000-0000-4000-8000-000000000006','50000000-0000-4000-8000-000000000002','Cheesy Fries','Fries smothered in cheese sauce.',32.00,'https://placehold.co/800x600/221C17/E8450C/png?text=Cheesy+Fries',true,2),
  ('60000000-0000-4000-8000-000000000007','50000000-0000-4000-8000-000000000002','Peri-Peri Fries','Fries tossed in peri-peri.',28.00,'https://placehold.co/800x600/221C17/E8450C/png?text=Peri-Peri+Fries',true,3),
  -- Fried Chicken
  ('60000000-0000-4000-8000-000000000008','50000000-0000-4000-8000-000000000003','Chicken Pieces','Crispy fried chicken pieces.',45.00,'https://placehold.co/800x600/221C17/E8450C/png?text=Chicken+Pieces',true,1),
  ('60000000-0000-4000-8000-000000000009','50000000-0000-4000-8000-000000000003','Spicy Wings','Crispy wings with a spicy kick.',50.00,'https://placehold.co/800x600/221C17/E8450C/png?text=Spicy+Wings',false,2),
  ('60000000-0000-4000-8000-000000000010','50000000-0000-4000-8000-000000000003','Chicken Strips','Tender strips, fried crispy.',48.00,'https://placehold.co/800x600/221C17/E8450C/png?text=Chicken+Strips',true,3),
  ('60000000-0000-4000-8000-000000000011','50000000-0000-4000-8000-000000000003','Family Bucket','A big bucket of mixed fried chicken.',185.00,'https://placehold.co/800x600/221C17/E8450C/png?text=Family+Bucket',true,4),
  -- Fries and Chicken combos
  ('60000000-0000-4000-8000-000000000012','50000000-0000-4000-8000-000000000004','Fries and 2 Pieces','Fries with 2 fried chicken pieces.',65.00,'https://placehold.co/800x600/221C17/E8450C/png?text=Fries+and+2+Pieces',true,1),
  ('60000000-0000-4000-8000-000000000013','50000000-0000-4000-8000-000000000004','Fries and 4 Pieces','Fries with 4 fried chicken pieces.',105.00,'https://placehold.co/800x600/221C17/E8450C/png?text=Fries+and+4+Pieces',true,2),
  ('60000000-0000-4000-8000-000000000014','50000000-0000-4000-8000-000000000004','Wings and Fries','Wings with a side of fries.',75.00,'https://placehold.co/800x600/221C17/E8450C/png?text=Wings+and+Fries',true,3),
  ('60000000-0000-4000-8000-000000000015','50000000-0000-4000-8000-000000000004','Family Combo','Fries and fried chicken for the whole family.',235.00,'https://placehold.co/800x600/221C17/E8450C/png?text=Family+Combo',true,4),
  -- Ice Cream
  ('60000000-0000-4000-8000-000000000016','50000000-0000-4000-8000-000000000005','Soft Serve','Creamy soft-serve ice cream.',18.00,'https://placehold.co/800x600/221C17/E8450C/png?text=Soft+Serve',true,1),
  ('60000000-0000-4000-8000-000000000017','50000000-0000-4000-8000-000000000005','Sundae','Ice cream with sauce and toppings.',32.00,'https://placehold.co/800x600/221C17/E8450C/png?text=Sundae',true,2),
  ('60000000-0000-4000-8000-000000000018','50000000-0000-4000-8000-000000000005','Ice Cream Float','Ice cream floating in a cold drink.',38.00,'https://placehold.co/800x600/221C17/E8450C/png?text=Ice+Cream+Float',false,3),
  -- Cold Drinks
  ('60000000-0000-4000-8000-000000000019','50000000-0000-4000-8000-000000000006','Soft Drink 330ml Can','A cold 330 ml can.',15.00,'https://placehold.co/800x600/221C17/E8450C/png?text=Soft+Drink+330ml',true,1),
  ('60000000-0000-4000-8000-000000000020','50000000-0000-4000-8000-000000000006','Soft Drink 500ml','A cold 500 ml drink.',20.00,'https://placehold.co/800x600/221C17/E8450C/png?text=Soft+Drink+500ml',true,2),
  ('60000000-0000-4000-8000-000000000021','50000000-0000-4000-8000-000000000006','Iced Tea','Chilled iced tea.',20.00,'https://placehold.co/800x600/221C17/E8450C/png?text=Iced+Tea',true,3),
  ('60000000-0000-4000-8000-000000000022','50000000-0000-4000-8000-000000000006','Bottled Water','Still or sparkling bottled water.',12.00,'https://placehold.co/800x600/221C17/E8450C/png?text=Bottled+Water',true,4)
on conflict (id) do nothing;

-- Option groups. Group order matches the order shown on the item screen.

-- Kotas: Size, Fillings, Sauce, Extras, Cold drink.
insert into public.food_option_groups(food_item_id,name,min_select,max_select,required,sort_order) values
  ('60000000-0000-4000-8000-000000000001','Size',1,1,true,1),
  ('60000000-0000-4000-8000-000000000001','Fillings',0,6,false,2),
  ('60000000-0000-4000-8000-000000000001','Sauce',0,1,false,3),
  ('60000000-0000-4000-8000-000000000001','Extras',0,5,false,4),
  ('60000000-0000-4000-8000-000000000001','Cold drink',0,1,false,5),
  ('60000000-0000-4000-8000-000000000002','Size',1,1,true,1),
  ('60000000-0000-4000-8000-000000000002','Fillings',0,5,false,2),
  ('60000000-0000-4000-8000-000000000002','Sauce',0,1,false,3),
  ('60000000-0000-4000-8000-000000000002','Extras',0,5,false,4),
  ('60000000-0000-4000-8000-000000000002','Cold drink',0,1,false,5),
  ('60000000-0000-4000-8000-000000000003','Size',1,1,true,1),
  ('60000000-0000-4000-8000-000000000003','Fillings',0,5,false,2),
  ('60000000-0000-4000-8000-000000000003','Sauce',0,1,false,3),
  ('60000000-0000-4000-8000-000000000003','Extras',0,5,false,4),
  ('60000000-0000-4000-8000-000000000003','Cold drink',0,1,false,5),
  ('60000000-0000-4000-8000-000000000004','Size',1,1,true,1),
  ('60000000-0000-4000-8000-000000000004','Fillings',0,7,false,2),
  ('60000000-0000-4000-8000-000000000004','Sauce',0,1,false,3),
  ('60000000-0000-4000-8000-000000000004','Extras',0,5,false,4),
  ('60000000-0000-4000-8000-000000000004','Cold drink',0,1,false,5);

-- Fries: Size, Sauce, Extras, Cold drink.
insert into public.food_option_groups(food_item_id,name,min_select,max_select,required,sort_order) values
  ('60000000-0000-4000-8000-000000000005','Size',1,1,true,1),
  ('60000000-0000-4000-8000-000000000005','Sauce',0,2,false,2),
  ('60000000-0000-4000-8000-000000000005','Extras',0,3,false,3),
  ('60000000-0000-4000-8000-000000000005','Cold drink',0,1,false,4),
  ('60000000-0000-4000-8000-000000000006','Size',1,1,true,1),
  ('60000000-0000-4000-8000-000000000006','Sauce',0,2,false,2),
  ('60000000-0000-4000-8000-000000000006','Extras',0,3,false,3),
  ('60000000-0000-4000-8000-000000000006','Cold drink',0,1,false,4),
  ('60000000-0000-4000-8000-000000000007','Size',1,1,true,1),
  ('60000000-0000-4000-8000-000000000007','Sauce',0,2,false,2),
  ('60000000-0000-4000-8000-000000000007','Extras',0,3,false,3),
  ('60000000-0000-4000-8000-000000000007','Cold drink',0,1,false,4);

-- Fried Chicken: Portion (not for the fixed-portion bucket), Spice level, Sauce, Extras, Cold drink.
insert into public.food_option_groups(food_item_id,name,min_select,max_select,required,sort_order) values
  ('60000000-0000-4000-8000-000000000008','Portion',1,1,true,1),
  ('60000000-0000-4000-8000-000000000008','Spice level',1,1,true,2),
  ('60000000-0000-4000-8000-000000000008','Sauce',0,2,false,3),
  ('60000000-0000-4000-8000-000000000008','Extras',0,3,false,4),
  ('60000000-0000-4000-8000-000000000008','Cold drink',0,1,false,5),
  ('60000000-0000-4000-8000-000000000009','Portion',1,1,true,1),
  ('60000000-0000-4000-8000-000000000009','Spice level',1,1,true,2),
  ('60000000-0000-4000-8000-000000000009','Sauce',0,2,false,3),
  ('60000000-0000-4000-8000-000000000009','Extras',0,3,false,4),
  ('60000000-0000-4000-8000-000000000009','Cold drink',0,1,false,5),
  ('60000000-0000-4000-8000-000000000010','Portion',1,1,true,1),
  ('60000000-0000-4000-8000-000000000010','Spice level',1,1,true,2),
  ('60000000-0000-4000-8000-000000000010','Sauce',0,2,false,3),
  ('60000000-0000-4000-8000-000000000010','Extras',0,3,false,4),
  ('60000000-0000-4000-8000-000000000010','Cold drink',0,1,false,5),
  ('60000000-0000-4000-8000-000000000011','Spice level',1,1,true,1),
  ('60000000-0000-4000-8000-000000000011','Sauce',0,2,false,2),
  ('60000000-0000-4000-8000-000000000011','Extras',0,3,false,3),
  ('60000000-0000-4000-8000-000000000011','Cold drink',0,1,false,4);

-- Combos: Chicken portion, Fries size, Spice level, Sauce, Cold drink.
insert into public.food_option_groups(food_item_id,name,min_select,max_select,required,sort_order) values
  ('60000000-0000-4000-8000-000000000012','Chicken portion',1,1,true,1),
  ('60000000-0000-4000-8000-000000000012','Fries size',1,1,true,2),
  ('60000000-0000-4000-8000-000000000012','Spice level',1,1,true,3),
  ('60000000-0000-4000-8000-000000000012','Sauce',0,2,false,4),
  ('60000000-0000-4000-8000-000000000012','Cold drink',0,1,false,5),
  ('60000000-0000-4000-8000-000000000013','Chicken portion',1,1,true,1),
  ('60000000-0000-4000-8000-000000000013','Fries size',1,1,true,2),
  ('60000000-0000-4000-8000-000000000013','Spice level',1,1,true,3),
  ('60000000-0000-4000-8000-000000000013','Sauce',0,2,false,4),
  ('60000000-0000-4000-8000-000000000013','Cold drink',0,1,false,5),
  ('60000000-0000-4000-8000-000000000014','Chicken portion',1,1,true,1),
  ('60000000-0000-4000-8000-000000000014','Fries size',1,1,true,2),
  ('60000000-0000-4000-8000-000000000014','Spice level',1,1,true,3),
  ('60000000-0000-4000-8000-000000000014','Sauce',0,2,false,4),
  ('60000000-0000-4000-8000-000000000014','Cold drink',0,1,false,5),
  ('60000000-0000-4000-8000-000000000015','Chicken portion',1,1,true,1),
  ('60000000-0000-4000-8000-000000000015','Fries size',1,1,true,2),
  ('60000000-0000-4000-8000-000000000015','Spice level',1,1,true,3),
  ('60000000-0000-4000-8000-000000000015','Sauce',0,2,false,4),
  ('60000000-0000-4000-8000-000000000015','Cold drink',0,1,false,5);

-- Ice Cream: Flavour, Cup or cone, Toppings; the Float also has a required Drink.
insert into public.food_option_groups(food_item_id,name,min_select,max_select,required,sort_order) values
  ('60000000-0000-4000-8000-000000000016','Flavour',1,1,true,1),
  ('60000000-0000-4000-8000-000000000016','Cup or cone',1,1,true,2),
  ('60000000-0000-4000-8000-000000000016','Toppings',0,3,false,3),
  ('60000000-0000-4000-8000-000000000017','Flavour',1,1,true,1),
  ('60000000-0000-4000-8000-000000000017','Cup or cone',1,1,true,2),
  ('60000000-0000-4000-8000-000000000017','Toppings',0,3,false,3),
  ('60000000-0000-4000-8000-000000000018','Flavour',1,1,true,1),
  ('60000000-0000-4000-8000-000000000018','Cup or cone',1,1,true,2),
  ('60000000-0000-4000-8000-000000000018','Toppings',0,3,false,3),
  ('60000000-0000-4000-8000-000000000018','Drink',1,1,true,4);

-- Cold Drinks: one required choice group per item.
insert into public.food_option_groups(food_item_id,name,min_select,max_select,required,sort_order) values
  ('60000000-0000-4000-8000-000000000019','Flavour or type',1,1,true,1),
  ('60000000-0000-4000-8000-000000000020','Flavour or type',1,1,true,1),
  ('60000000-0000-4000-8000-000000000021','Flavour or type',1,1,true,1),
  ('60000000-0000-4000-8000-000000000022','Flavour or type',1,1,true,1);

-- Option rows. food_options.price is the delta added to the item base price.

-- Kota Size (all four kotas share the same options).
insert into public.food_options(group_id,name,price,is_available,sort_order)
select g.id, v.name, v.price, true, v.ord
from public.food_option_groups g
join (values ('Quarter',0,1),('Half',25,2)) as v(name,price,ord) on true
where g.food_item_id in ('60000000-0000-4000-8000-000000000001','60000000-0000-4000-8000-000000000002','60000000-0000-4000-8000-000000000003','60000000-0000-4000-8000-000000000004') and g.name='Size';

-- Kota Fillings (listed fillings, all price 0 - the UI pre-selects them; schema has no is_default flag).
insert into public.food_options(group_id,name,price,is_available,sort_order)
select g.id, v.name, 0, true, v.ord
from public.food_option_groups g
join (values
  ('Chips',1),('Polony',2),('Russian sausage',3),('Fried egg',4),('Cheese slice',5),('Atchar',6)
) as v(name,ord) on true
where g.food_item_id='60000000-0000-4000-8000-000000000001' and g.name='Fillings';
insert into public.food_options(group_id,name,price,is_available,sort_order)
select g.id, v.name, 0, true, v.ord
from public.food_option_groups g
join (values
  ('Chips',1),('Russian sausage',2),('Cheese slice',3),('Atchar',4),('Sauce',5)
) as v(name,ord) on true
where g.food_item_id='60000000-0000-4000-8000-000000000002' and g.name='Fillings';
insert into public.food_options(group_id,name,price,is_available,sort_order)
select g.id, v.name, 0, true, v.ord
from public.food_option_groups g
join (values
  ('Chips',1),('Fried chicken strips',2),('Cheese slice',3),('Atchar',4),('Lettuce',5)
) as v(name,ord) on true
where g.food_item_id='60000000-0000-4000-8000-000000000003' and g.name='Fillings';
insert into public.food_options(group_id,name,price,is_available,sort_order)
select g.id, v.name, 0, true, v.ord
from public.food_option_groups g
join (values
  ('Chips',1),('Polony',2),('Russian sausage',3),('Fried egg',4),('Cheese slice',5),('Fried chicken strips',6),('Atchar',7)
) as v(name,ord) on true
where g.food_item_id='60000000-0000-4000-8000-000000000004' and g.name='Fillings';

-- Kota Sauce, Extras and Cold drink (shared across all four kotas).
insert into public.food_options(group_id,name,price,is_available,sort_order)
select g.id, v.name, v.price, true, v.ord
from public.food_option_groups g
join (values ('Tomato sauce',0,1),('Chutney',0,2),('Mayonnaise',0,3),('Peri-peri',0,4),('All sauces',0,5)) as v(name,price,ord) on true
where g.food_item_id in ('60000000-0000-4000-8000-000000000001','60000000-0000-4000-8000-000000000002','60000000-0000-4000-8000-000000000003','60000000-0000-4000-8000-000000000004') and g.name='Sauce';
insert into public.food_options(group_id,name,price,is_available,sort_order)
select g.id, v.name, v.price, true, v.ord
from public.food_option_groups g
join (values ('Extra Russian',12,1),('Extra cheese',8,2),('Extra egg',6,3),('Extra chicken',15,4)) as v(name,price,ord) on true
where g.food_item_id in ('60000000-0000-4000-8000-000000000001','60000000-0000-4000-8000-000000000002','60000000-0000-4000-8000-000000000003','60000000-0000-4000-8000-000000000004') and g.name='Extras';
insert into public.food_options(group_id,name,price,is_available,sort_order)
select g.id, v.name, v.price, true, v.ord
from public.food_option_groups g
join (values ('Coke',15,1),('Fanta',15,2),('Sprite',15,3),('Iced Tea',15,4)) as v(name,price,ord) on true
where g.food_item_id in ('60000000-0000-4000-8000-000000000001','60000000-0000-4000-8000-000000000002','60000000-0000-4000-8000-000000000003','60000000-0000-4000-8000-000000000004') and g.name='Cold drink';

-- Fries Size, Sauce, Extras and Cold drink (shared across all three fries).
insert into public.food_options(group_id,name,price,is_available,sort_order)
select g.id, v.name, v.price, true, v.ord
from public.food_option_groups g
join (values ('Small',0,1),('Medium',8,2),('Large',16,3)) as v(name,price,ord) on true
where g.food_item_id in ('60000000-0000-4000-8000-000000000005','60000000-0000-4000-8000-000000000006','60000000-0000-4000-8000-000000000007') and g.name='Size';
insert into public.food_options(group_id,name,price,is_available,sort_order)
select g.id, v.name, v.price, true, v.ord
from public.food_option_groups g
join (values ('Tomato',3,1),('Mayonnaise',3,2),('Peri-peri',3,3),('Cheese sauce',3,4)) as v(name,price,ord) on true
where g.food_item_id in ('60000000-0000-4000-8000-000000000005','60000000-0000-4000-8000-000000000006','60000000-0000-4000-8000-000000000007') and g.name='Sauce';
insert into public.food_options(group_id,name,price,is_available,sort_order)
select g.id, v.name, v.price, true, v.ord
from public.food_option_groups g
join (values ('Extra cheese',8,1)) as v(name,price,ord) on true
where g.food_item_id in ('60000000-0000-4000-8000-000000000005','60000000-0000-4000-8000-000000000006','60000000-0000-4000-8000-000000000007') and g.name='Extras';
insert into public.food_options(group_id,name,price,is_available,sort_order)
select g.id, v.name, v.price, true, v.ord
from public.food_option_groups g
join (values ('Coke',15,1),('Fanta',15,2),('Sprite',15,3),('Iced Tea',15,4)) as v(name,price,ord) on true
where g.food_item_id in ('60000000-0000-4000-8000-000000000005','60000000-0000-4000-8000-000000000006','60000000-0000-4000-8000-000000000007') and g.name='Cold drink';

-- Fried Chicken portions.
insert into public.food_options(group_id,name,price,is_available,sort_order)
select g.id, v.name, v.price, true, v.ord
from public.food_option_groups g
join (values ('2 pieces',0,1),('4 pieces',40,2),('6 pieces',75,3)) as v(name,price,ord) on true
where g.food_item_id='60000000-0000-4000-8000-000000000008' and g.name='Portion';
insert into public.food_options(group_id,name,price,is_available,sort_order)
select g.id, v.name, v.price, true, v.ord
from public.food_option_groups g
join (values ('6 wings',0,1),('12 wings',40,2)) as v(name,price,ord) on true
where g.food_item_id='60000000-0000-4000-8000-000000000009' and g.name='Portion';
insert into public.food_options(group_id,name,price,is_available,sort_order)
select g.id, v.name, v.price, true, v.ord
from public.food_option_groups g
join (values ('6 strips',0,1),('12 strips',40,2)) as v(name,price,ord) on true
where g.food_item_id='60000000-0000-4000-8000-000000000010' and g.name='Portion';

-- Fried Chicken Spice level, Sauce, Extras and Cold drink (shared across all four items incl. bucket).
insert into public.food_options(group_id,name,price,is_available,sort_order)
select g.id, v.name, v.price, true, v.ord
from public.food_option_groups g
join (values ('Mild',0,1),('Hot',0,2)) as v(name,price,ord) on true
where g.food_item_id in ('60000000-0000-4000-8000-000000000008','60000000-0000-4000-8000-000000000009','60000000-0000-4000-8000-000000000010','60000000-0000-4000-8000-000000000011') and g.name='Spice level';
insert into public.food_options(group_id,name,price,is_available,sort_order)
select g.id, v.name, v.price, true, v.ord
from public.food_option_groups g
join (values ('Peri-peri',3,1),('Garlic',3,2),('BBQ',3,3)) as v(name,price,ord) on true
where g.food_item_id in ('60000000-0000-4000-8000-000000000008','60000000-0000-4000-8000-000000000009','60000000-0000-4000-8000-000000000010','60000000-0000-4000-8000-000000000011') and g.name='Sauce';
insert into public.food_options(group_id,name,price,is_available,sort_order)
select g.id, v.name, v.price, true, v.ord
from public.food_option_groups g
join (values ('Extra piece',15,1)) as v(name,price,ord) on true
where g.food_item_id in ('60000000-0000-4000-8000-000000000008','60000000-0000-4000-8000-000000000009','60000000-0000-4000-8000-000000000010','60000000-0000-4000-8000-000000000011') and g.name='Extras';
insert into public.food_options(group_id,name,price,is_available,sort_order)
select g.id, v.name, v.price, true, v.ord
from public.food_option_groups g
join (values ('Coke',15,1),('Fanta',15,2),('Sprite',15,3),('Iced Tea',15,4)) as v(name,price,ord) on true
where g.food_item_id in ('60000000-0000-4000-8000-000000000008','60000000-0000-4000-8000-000000000009','60000000-0000-4000-8000-000000000010','60000000-0000-4000-8000-000000000011') and g.name='Cold drink';

-- Combo Chicken portions.
insert into public.food_options(group_id,name,price,is_available,sort_order)
select g.id, v.name, v.price, true, v.ord
from public.food_option_groups g
join (values ('2 pieces',0,1),('4 pieces',40,2),('6 pieces',75,3)) as v(name,price,ord) on true
where g.food_item_id='60000000-0000-4000-8000-000000000012' and g.name='Chicken portion';
insert into public.food_options(group_id,name,price,is_available,sort_order)
select g.id, v.name, v.price, true, v.ord
from public.food_option_groups g
join (values ('4 pieces',0,1),('6 pieces',35,2)) as v(name,price,ord) on true
where g.food_item_id='60000000-0000-4000-8000-000000000013' and g.name='Chicken portion';
insert into public.food_options(group_id,name,price,is_available,sort_order)
select g.id, v.name, v.price, true, v.ord
from public.food_option_groups g
join (values ('6 wings',0,1),('12 wings',40,2)) as v(name,price,ord) on true
where g.food_item_id='60000000-0000-4000-8000-000000000014' and g.name='Chicken portion';
insert into public.food_options(group_id,name,price,is_available,sort_order)
select g.id, v.name, v.price, true, v.ord
from public.food_option_groups g
join (values ('Family portion',0,1)) as v(name,price,ord) on true
where g.food_item_id='60000000-0000-4000-8000-000000000015' and g.name='Chicken portion';

-- Combo Fries size, Spice level and Sauce (shared across all four combos).
insert into public.food_options(group_id,name,price,is_available,sort_order)
select g.id, v.name, v.price, true, v.ord
from public.food_option_groups g
join (values ('Small',0,1),('Medium',8,2),('Large',16,3)) as v(name,price,ord) on true
where g.food_item_id in ('60000000-0000-4000-8000-000000000012','60000000-0000-4000-8000-000000000013','60000000-0000-4000-8000-000000000014','60000000-0000-4000-8000-000000000015') and g.name='Fries size';
insert into public.food_options(group_id,name,price,is_available,sort_order)
select g.id, v.name, v.price, true, v.ord
from public.food_option_groups g
join (values ('Mild',0,1),('Hot',0,2)) as v(name,price,ord) on true
where g.food_item_id in ('60000000-0000-4000-8000-000000000012','60000000-0000-4000-8000-000000000013','60000000-0000-4000-8000-000000000014','60000000-0000-4000-8000-000000000015') and g.name='Spice level';
insert into public.food_options(group_id,name,price,is_available,sort_order)
select g.id, v.name, v.price, true, v.ord
from public.food_option_groups g
join (values ('Peri-peri',3,1),('Garlic',3,2),('BBQ',3,3)) as v(name,price,ord) on true
where g.food_item_id in ('60000000-0000-4000-8000-000000000012','60000000-0000-4000-8000-000000000013','60000000-0000-4000-8000-000000000014','60000000-0000-4000-8000-000000000015') and g.name='Sauce';

-- Combo Cold drink: one drink is included, 500 ml upgrades cost +R10.
insert into public.food_options(group_id,name,price,is_available,sort_order)
select g.id, v.name, v.price, true, v.ord
from public.food_option_groups g
join (values
  ('Coke 330ml',0,1),('Fanta 330ml',0,2),('Sprite 330ml',0,3),('Iced Tea',0,4),
  ('Coke 500ml',10,5),('Fanta 500ml',10,6),('Sprite 500ml',10,7),('Iced Tea 500ml',10,8)
) as v(name,price,ord) on true
where g.food_item_id in ('60000000-0000-4000-8000-000000000012','60000000-0000-4000-8000-000000000013','60000000-0000-4000-8000-000000000014','60000000-0000-4000-8000-000000000015') and g.name='Cold drink';

-- Ice Cream Flavour, Cup or cone and Toppings (shared across all three items).
insert into public.food_options(group_id,name,price,is_available,sort_order)
select g.id, v.name, v.price, true, v.ord
from public.food_option_groups g
join (values ('Vanilla',0,1),('Chocolate',0,2),('Strawberry',0,3)) as v(name,price,ord) on true
where g.food_item_id in ('60000000-0000-4000-8000-000000000016','60000000-0000-4000-8000-000000000017','60000000-0000-4000-8000-000000000018') and g.name='Flavour';
insert into public.food_options(group_id,name,price,is_available,sort_order)
select g.id, v.name, v.price, true, v.ord
from public.food_option_groups g
join (values ('Cup',0,1),('Cone',3,2)) as v(name,price,ord) on true
where g.food_item_id in ('60000000-0000-4000-8000-000000000016','60000000-0000-4000-8000-000000000017','60000000-0000-4000-8000-000000000018') and g.name='Cup or cone';
insert into public.food_options(group_id,name,price,is_available,sort_order)
select g.id, v.name, v.price, true, v.ord
from public.food_option_groups g
join (values ('Sprinkles',4,1),('Caramel',5,2),('Chocolate sauce',5,3)) as v(name,price,ord) on true
where g.food_item_id in ('60000000-0000-4000-8000-000000000016','60000000-0000-4000-8000-000000000017','60000000-0000-4000-8000-000000000018') and g.name='Toppings';

-- Ice Cream Float required Drink.
insert into public.food_options(group_id,name,price,is_available,sort_order)
select g.id, v.name, v.price, true, v.ord
from public.food_option_groups g
join (values ('Coke',0,1),('Fanta',0,2),('Sprite',0,3)) as v(name,price,ord) on true
where g.food_item_id='60000000-0000-4000-8000-000000000018' and g.name='Drink';

-- Cold Drinks flavours/types.
insert into public.food_options(group_id,name,price,is_available,sort_order)
select g.id, v.name, v.price, true, v.ord
from public.food_option_groups g
join (values ('Coke',0,1),('Coke Zero',0,2),('Fanta Orange',0,3),('Sprite',0,4)) as v(name,price,ord) on true
where g.food_item_id in ('60000000-0000-4000-8000-000000000019','60000000-0000-4000-8000-000000000020') and g.name='Flavour or type';
insert into public.food_options(group_id,name,price,is_available,sort_order)
select g.id, v.name, v.price, true, v.ord
from public.food_option_groups g
join (values ('Peach',0,1),('Lemon',0,2)) as v(name,price,ord) on true
where g.food_item_id='60000000-0000-4000-8000-000000000021' and g.name='Flavour or type';
insert into public.food_options(group_id,name,price,is_available,sort_order)
select g.id, v.name, v.price, true, v.ord
from public.food_option_groups g
join (values ('Still',0,1),('Sparkling',0,2)) as v(name,price,ord) on true
where g.food_item_id='60000000-0000-4000-8000-000000000022' and g.name='Flavour or type';

commit;
