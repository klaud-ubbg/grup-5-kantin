-- ============================================================================
--  Kantin Online (Group 5) — seed menu
--  Run AFTER 0001_init.sql. Safe to re-run (ON CONFLICT DO NOTHING keeps any
--  price / availability changes made from the Kitchen Console).
--  Food photos live in apps/web/public/menu/ (PNG, see CREDITS.json).
-- ============================================================================

insert into public.categories (id, slug, name, sort_order) values
  ('c0000000-0000-4000-8000-000000000001', 'mains',    'Mains',    1),
  ('c0000000-0000-4000-8000-000000000002', 'snacks',   'Snacks',   2),
  ('c0000000-0000-4000-8000-000000000003', 'drinks',   'Drinks',   3),
  ('c0000000-0000-4000-8000-000000000004', 'desserts', 'Desserts', 4)
on conflict (id) do nothing;

insert into public.menu_items
  (id, category_id, name, description, price, image_url, badge, prep_minutes, is_available, is_featured)
values
  -- Mains
  ('a0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001',
   'Mie Aceh Daging', 'Thick yellow noodles in a rich spicy curry broth with shredded beef and crunchy shallots.',
   18000, '/menu/mie-aceh-daging.png', 'Signature', 10, true, true),
  ('a0000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-000000000001',
   'Ayam Tangkap', 'Crisp fried chicken tossed with fragrant curry leaves and green chilies.',
   20000, '/menu/ayam-tangkap.png', 'Chef''s pick', 12, true, true),
  ('a0000000-0000-4000-8000-000000000003', 'c0000000-0000-4000-8000-000000000001',
   'Nasi Gurih Ayam', 'Coconut-infused rice with grilled chicken, sambal, and fresh cucumber.',
   17000, '/menu/nasi-gurih-ayam.png', 'Popular', 8, true, true),
  ('a0000000-0000-4000-8000-000000000004', 'c0000000-0000-4000-8000-000000000001',
   'Bakso Urat Kuah', 'Springy beef meatballs in a clear broth with noodles and fried shallots.',
   15000, '/menu/bakso-urat-kuah.png', null, 7, true, false),
  ('a0000000-0000-4000-8000-000000000005', 'c0000000-0000-4000-8000-000000000001',
   'Mie Goreng Jawa', 'Sweet-soy stir-fried noodles with egg, cabbage, and tangy pickles.',
   14000, '/menu/mie-goreng-jawa.png', null, 8, true, false),
  ('a0000000-0000-4000-8000-000000000006', 'c0000000-0000-4000-8000-000000000001',
   'Nasi Kuning Komplit', 'Turmeric rice with shredded chicken, egg balado, and crispy tempeh.',
   16000, '/menu/nasi-kuning-komplit.png', null, 7, true, false),

  -- Snacks
  ('a0000000-0000-4000-8000-000000000007', 'c0000000-0000-4000-8000-000000000002',
   'Pisang Goreng Keju', 'Golden fried banana with melted cheese and a drizzle of chocolate.',
   10000, '/menu/pisang-goreng-keju.png', 'Sweet', 5, true, false),
  ('a0000000-0000-4000-8000-000000000008', 'c0000000-0000-4000-8000-000000000002',
   'Kentang Goreng', 'Crispy shoestring fries with seaweed salt and sambal mayo.',
   10000, '/menu/kentang-goreng.png', 'Popular', 6, true, false),
  ('a0000000-0000-4000-8000-000000000009', 'c0000000-0000-4000-8000-000000000002',
   'Tahu Bakso', 'Juicy beef-filled tofu pockets with a garlic chili dip.',
   9000, '/menu/tahu-bakso.png', null, 5, true, false),
  ('a0000000-0000-4000-8000-000000000010', 'c0000000-0000-4000-8000-000000000002',
   'Roti Bakar Cokelat', 'Charcoal-grilled thick toast with chocolate and cheese.',
   9000, '/menu/roti-bakar-cokelat.png', null, 5, true, false),
  ('a0000000-0000-4000-8000-000000000011', 'c0000000-0000-4000-8000-000000000002',
   'Martabak Mini', 'Fluffy mini martabak with sweet condensed milk and crushed peanuts.',
   12000, '/menu/martabak-mini.png', null, 8, false, false),

  -- Drinks
  ('a0000000-0000-4000-8000-000000000012', 'c0000000-0000-4000-8000-000000000003',
   'Kopi Gayo Susu', 'Single-origin Gayo espresso with steamed milk and palm sugar.',
   12000, '/menu/kopi-gayo-susu.png', 'Local hero', 3, true, true),
  ('a0000000-0000-4000-8000-000000000013', 'c0000000-0000-4000-8000-000000000003',
   'Es Timun Serut', 'Shredded cucumber and lime over crushed ice — a true Aceh classic.',
   8000, '/menu/es-timun-serut.png', 'Fresh', 3, true, false),
  ('a0000000-0000-4000-8000-000000000014', 'c0000000-0000-4000-8000-000000000003',
   'Es Teh Tarik', 'Frothy pulled milk tea, served ice-cold.',
   7000, '/menu/es-teh-tarik.png', null, 3, true, false),
  ('a0000000-0000-4000-8000-000000000015', 'c0000000-0000-4000-8000-000000000003',
   'Lemon Mint Squash', 'Zesty lemon, mint, and soda — the ultimate heat breaker.',
   9000, '/menu/lemon-mint-squash.png', 'New', 3, true, false),
  ('a0000000-0000-4000-8000-000000000016', 'c0000000-0000-4000-8000-000000000003',
   'Air Mineral', 'Chilled 600 ml mineral water.',
   4000, '/menu/air-mineral.png', null, 1, true, false),

  -- Desserts
  ('a0000000-0000-4000-8000-000000000017', 'c0000000-0000-4000-8000-000000000004',
   'Es Krim Cendol', 'Pandan jelly, coconut milk, and palm sugar over shaved ice.',
   10000, '/menu/es-krim-cendol.png', null, 4, true, false),
  ('a0000000-0000-4000-8000-000000000018', 'c0000000-0000-4000-8000-000000000004',
   'Puding Karamel', 'Silky caramel custard, made fresh every morning.',
   8000, '/menu/puding-karamel.png', null, 2, true, false),
  ('a0000000-0000-4000-8000-000000000019', 'c0000000-0000-4000-8000-000000000004',
   'Buah Potong Segar', 'Seasonal tropical fruits with a squeeze of lime.',
   9000, '/menu/buah-potong-segar.png', 'Healthy', 4, true, false)
on conflict (id) do nothing;
