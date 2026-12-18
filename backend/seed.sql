insert into public.restaurant_info(singleton,name,description,phone,email,address,currency,timezone,is_open,delivery_fee,opening_hours)
values(true,'KataleEats','Kotas, fries, fried chicken and ice cream','+27110000000','orders@example.com','Johannesburg, South Africa','ZAR','Africa/Johannesburg',true,15.00,'{"daily":"09:00-21:00"}'::jsonb)
on conflict(singleton) do update set name=excluded.name,description=excluded.description,currency='ZAR',timezone='Africa/Johannesburg',delivery_fee=excluded.delivery_fee;

insert into public.categories(id,name,description,sort_order,is_active) values
('10000000-0000-4000-8000-000000000001','Burgers','Grilled and crispy burgers',1,true),
('10000000-0000-4000-8000-000000000002','Mains','Filling plates and combos',2,true),
('10000000-0000-4000-8000-000000000003','Sides','Add a side to your meal',3,true),
('10000000-0000-4000-8000-000000000004','Drinks','Cold drinks',4,true),
('10000000-0000-4000-8000-000000000005','Desserts','Something sweet',5,true),
('10000000-0000-4000-8000-000000000006','Extras','Sauces and extras',6,true)
on conflict(id) do nothing;

insert into public.food_items(id,category_id,name,description,price,image_url,is_available,sort_order) values
('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','Classic Burger','Beef patty, lettuce and tomato',89,'',true,1),
('20000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000001','Cheese Burger','Beef patty with cheddar',99,'',true,2),
('20000000-0000-4000-8000-000000000003','10000000-0000-4000-8000-000000000001','Crispy Chicken Burger','Crispy chicken and slaw',95,'',true,3),
('20000000-0000-4000-8000-000000000004','10000000-0000-4000-8000-000000000002','Grilled Chicken Plate','Grilled chicken with rice',125,'',true,1),
('20000000-0000-4000-8000-000000000005','10000000-0000-4000-8000-000000000002','Beef Stew Plate','Slow cooked beef and pap',135,'',true,2),
('20000000-0000-4000-8000-000000000006','10000000-0000-4000-8000-000000000002','Quarter Chicken Combo','Quarter chicken and chips',119,'',true,3),
('20000000-0000-4000-8000-000000000007','10000000-0000-4000-8000-000000000002','Veggie Bowl','Seasonal vegetables and grains',105,'',true,4),
('20000000-0000-4000-8000-000000000008','10000000-0000-4000-8000-000000000003','Chips','Golden fries',35,'',true,1),
('20000000-0000-4000-8000-000000000009','10000000-0000-4000-8000-000000000003','Side Salad','Fresh garden salad',32,'',true,2),
('20000000-0000-4000-8000-000000000010','10000000-0000-4000-8000-000000000003','Pap','Traditional maize meal',25,'',true,3),
('20000000-0000-4000-8000-000000000011','10000000-0000-4000-8000-000000000004','Cola','330 ml can',22,'',true,1),
('20000000-0000-4000-8000-000000000012','10000000-0000-4000-8000-000000000004','Water','500 ml still water',15,'',true,2),
('20000000-0000-4000-8000-000000000013','10000000-0000-4000-8000-000000000005','Chocolate Brownie','Warm chocolate brownie',38,'',true,1),
('20000000-0000-4000-8000-000000000014','10000000-0000-4000-8000-000000000006','Extra Cheese','Cheddar slice',12,'',true,1),
('20000000-0000-4000-8000-000000000015','10000000-0000-4000-8000-000000000006','Garlic Sauce','House garlic sauce',8,'',true,2)
on conflict(id) do nothing;

insert into public.food_option_groups(id,food_item_id,name,min_select,max_select,required,sort_order) values
('30000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','Choose up to two sides',0,2,false,1),
('30000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000001','Add extras',0,5,false,2),
('30000000-0000-4000-8000-000000000003','20000000-0000-4000-8000-000000000004','Choose a drink',1,1,true,1),
('30000000-0000-4000-8000-000000000004','20000000-0000-4000-8000-000000000004','Optional ingredients',0,4,false,2)
on conflict(id) do nothing;
insert into public.food_options(id,group_id,name,price,is_available,sort_order) values
('40000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','Chips',0,true,1),
('40000000-0000-4000-8000-000000000002','30000000-0000-4000-8000-000000000001','Side Salad',5,true,2),
('40000000-0000-4000-8000-000000000003','30000000-0000-4000-8000-000000000001','Pap',0,true,3),
('40000000-0000-4000-8000-000000000004','30000000-0000-4000-8000-000000000002','Extra Cheese',12,true,1),
('40000000-0000-4000-8000-000000000005','30000000-0000-4000-8000-000000000002','Garlic Sauce',8,true,2),
('40000000-0000-4000-8000-000000000006','30000000-0000-4000-8000-000000000003','Cola',22,true,1),
('40000000-0000-4000-8000-000000000007','30000000-0000-4000-8000-000000000003','Water',15,true,2),
('40000000-0000-4000-8000-000000000008','30000000-0000-4000-8000-000000000004','Avocado',18,true,1),
('40000000-0000-4000-8000-000000000009','30000000-0000-4000-8000-000000000004','Jalapeño',7,true,2)
on conflict(id) do nothing;
