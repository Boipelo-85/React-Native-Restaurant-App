update public.restaurant_info
set
  name = 'KataleEats',
  description = 'Kotas, fries, fried chicken and ice cream',
  delivery_fee = 15.00,
  opening_hours = '{
    "mon": {"open": "10:00", "close": "21:00"},
    "tue": {"open": "10:00", "close": "21:00"},
    "wed": {"open": "10:00", "close": "21:00"},
    "thu": {"open": "10:00", "close": "21:00"},
    "fri": {"open": "10:00", "close": "22:00"},
    "sat": {"open": "10:00", "close": "22:00"},
    "sun": {"open": "12:00", "close": "20:00"}
  }'::jsonb
where singleton = true;
