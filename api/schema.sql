-- Run this in Supabase SQL Editor (dummy data only)
create table if not exists menu_items (
  id serial primary key,
  name text not null,
  price int not null,
  is_available boolean not null default true
);

create table if not exists orders (
  id serial primary key,
  customer_name text not null,
  items jsonb not null,
  status text not null default 'Received',
  created_at timestamptz not null default now()
);

insert into menu_items (name, price) values
  ('Nasi Goreng Kantin', 15000),
  ('Mie Aceh Kuah', 18000),
  ('Es Teh Manis', 5000);
