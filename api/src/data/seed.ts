import type { Category, MenuItem } from '../types';

const T = '2026-12-01T00:00:00.000Z';

export const SEED_CATEGORIES: Category[] = [
  { id: 'c0000000-0000-4000-8000-000000000001', slug: 'mains', name: 'Mains', sortOrder: 1 },
  { id: 'c0000000-0000-4000-8000-000000000002', slug: 'snacks', name: 'Snacks', sortOrder: 2 },
  { id: 'c0000000-0000-4000-8000-000000000003', slug: 'drinks', name: 'Drinks', sortOrder: 3 },
  { id: 'c0000000-0000-4000-8000-000000000004', slug: 'desserts', name: 'Desserts', sortOrder: 4 },
];

type SeedItem = [
  id: string,
  categoryId: string,
  slug: string,
  name: string,
  description: string,
  price: number,
  badge: string | null,
  prepMinutes: number,
  isAvailable: boolean,
  isFeatured: boolean
];

const RAW: SeedItem[] = [
  ['a0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', 'mie-aceh-daging', 'Mie Aceh Daging', 'Thick yellow noodles in a rich spicy curry broth with shredded beef and crunchy shallots.', 18000, 'Signature', 10, true, true],
  ['a0000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-000000000001', 'ayam-tangkap', 'Ayam Tangkap', 'Crisp fried chicken tossed with fragrant curry leaves and green chilies.', 20000, "Chef's pick", 12, true, true],
  ['a0000000-0000-4000-8000-000000000003', 'c0000000-0000-4000-8000-000000000001', 'nasi-gurih-ayam', 'Nasi Gurih Ayam', 'Coconut-infused rice with grilled chicken, sambal, and fresh cucumber.', 17000, 'Popular', 8, true, true],
  ['a0000000-0000-4000-8000-000000000004', 'c0000000-0000-4000-8000-000000000001', 'bakso-urat-kuah', 'Bakso Urat Kuah', 'Springy beef meatballs in a clear broth with noodles and fried shallots.', 15000, null, 7, true, false],
  ['a0000000-0000-4000-8000-000000000005', 'c0000000-0000-4000-8000-000000000001', 'mie-goreng-jawa', 'Mie Goreng Jawa', 'Sweet-soy stir-fried noodles with egg, cabbage, and tangy pickles.', 14000, null, 8, true, false],
  ['a0000000-0000-4000-8000-000000000006', 'c0000000-0000-4000-8000-000000000001', 'nasi-kuning-komplit', 'Nasi Kuning Komplit', 'Turmeric rice with shredded chicken, egg balado, and crispy tempeh.', 16000, null, 7, true, false],
  ['a0000000-0000-4000-8000-000000000007', 'c0000000-0000-4000-8000-000000000002', 'pisang-goreng-keju', 'Pisang Goreng Keju', 'Golden fried banana with melted cheese and a drizzle of chocolate.', 10000, 'Sweet', 5, true, false],
  ['a0000000-0000-4000-8000-000000000008', 'c0000000-0000-4000-8000-000000000002', 'kentang-goreng', 'Kentang Goreng', 'Crispy shoestring fries with seaweed salt and sambal mayo.', 10000, 'Popular', 6, true, false],
  ['a0000000-0000-4000-8000-000000000009', 'c0000000-0000-4000-8000-000000000002', 'tahu-bakso', 'Tahu Bakso', 'Juicy beef-filled tofu pockets with a garlic chili dip.', 9000, null, 5, true, false],
  ['a0000000-0000-4000-8000-000000000010', 'c0000000-0000-4000-8000-000000000002', 'roti-bakar-cokelat', 'Roti Bakar Cokelat', 'Charcoal-grilled thick toast with chocolate and cheese.', 9000, null, 5, true, false],
  ['a0000000-0000-4000-8000-000000000011', 'c0000000-0000-4000-8000-000000000002', 'martabak-mini', 'Martabak Mini', 'Fluffy mini martabak with sweet condensed milk and crushed peanuts.', 12000, null, 8, false, false],
  ['a0000000-0000-4000-8000-000000000012', 'c0000000-0000-4000-8000-000000000003', 'kopi-gayo-susu', 'Kopi Gayo Susu', 'Single-origin Gayo espresso with steamed milk and palm sugar.', 12000, 'Local hero', 3, true, true],
  ['a0000000-0000-4000-8000-000000000013', 'c0000000-0000-4000-8000-000000000003', 'es-timun-serut', 'Es Timun Serut', 'Shredded cucumber and lime over crushed ice — a true Aceh classic.', 8000, 'Fresh', 3, true, false],
  ['a0000000-0000-4000-8000-000000000014', 'c0000000-0000-4000-8000-000000000003', 'es-teh-tarik', 'Es Teh Tarik', 'Frothy pulled milk tea, served ice-cold.', 7000, null, 3, true, false],
  ['a0000000-0000-4000-8000-000000000015', 'c0000000-0000-4000-8000-000000000003', 'lemon-mint-squash', 'Lemon Mint Squash', 'Zesty lemon, mint, and soda — the ultimate heat breaker.', 9000, 'New', 3, true, false],
  ['a0000000-0000-4000-8000-000000000016', 'c0000000-0000-4000-8000-000000000003', 'air-mineral', 'Air Mineral', 'Chilled 600 ml mineral water.', 4000, null, 1, true, false],
  ['a0000000-0000-4000-8000-000000000017', 'c0000000-0000-4000-8000-000000000004', 'es-krim-cendol', 'Es Krim Cendol', 'Pandan jelly, coconut milk, and palm sugar over shaved ice.', 10000, null, 4, true, false],
  ['a0000000-0000-4000-8000-000000000018', 'c0000000-0000-4000-8000-000000000004', 'puding-karamel', 'Puding Karamel', 'Silky caramel custard, made fresh every morning.', 8000, null, 2, true, false],
  ['a0000000-0000-4000-8000-000000000019', 'c0000000-0000-4000-8000-000000000004', 'buah-potong-segar', 'Buah Potong Segar', 'Seasonal tropical fruits with a squeeze of lime.', 9000, 'Healthy', 4, true, false],
];

export const SEED_MENU_ITEMS: MenuItem[] = RAW.map(
  ([id, categoryId, slug, name, description, price, badge, prepMinutes, isAvailable, isFeatured]) => ({
    id,
    categoryId,
    name,
    description,
    price,
    imageUrl: `/menu/${slug}.png`,
    badge,
    prepMinutes,
    isAvailable,
    isFeatured,
    createdAt: T,
    updatedAt: T,
  })
);

export function createSeedData(): { categories: Category[]; items: MenuItem[] } {
  return {
    categories: SEED_CATEGORIES.map((category) => ({ ...category })),
    items: SEED_MENU_ITEMS.map((item) => ({ ...item })),
  };
}
