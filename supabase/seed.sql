-- Seed realistic sample wards for CivicQue
insert into public.wards (name, zone, city)
values
  ('Secunderabad', 'North Zone', 'Hyderabad'),
  ('Medchal / Kandlakoya', 'Medchal-Malkajgiri Zone', 'Hyderabad'),
  ('Gachibowli', 'West Zone', 'Hyderabad')
on conflict (name) do nothing;
