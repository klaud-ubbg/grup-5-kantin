-- ============================================================================
--  Kantin Online (Group 5) — Supabase Postgres schema
--  Run this in Supabase Studio → SQL Editor (or `supabase db push`).
--  Safe to re-run: every statement is idempotent.
-- ============================================================================

create extension if not exists pgcrypto;

-- ----------------------------------------------------------------------------
--  Menu
-- ----------------------------------------------------------------------------
create table if not exists public.categories (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null unique,
  name        text not null,
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now()
);

create table if not exists public.menu_items (
  id            uuid primary key default gen_random_uuid(),
  category_id   uuid not null references public.categories(id) on delete restrict,
  name          text not null,
  description   text not null default '',
  price         integer not null check (price >= 0),          -- whole Indonesian Rupiah
  image_url     text not null default '',                     -- PNG: /menu/<slug>.png, /uploads/<id>.png or https://…
  badge         text,                                         -- e.g. 'Popular', 'Signature'
  prep_minutes  integer not null default 5 check (prep_minutes between 1 and 60),
  is_available  boolean not null default true,
  is_featured   boolean not null default false,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index if not exists menu_items_category_idx on public.menu_items (category_id);

-- ----------------------------------------------------------------------------
--  Orders, line items, timeline
-- ----------------------------------------------------------------------------
create table if not exists public.orders (
  id                   uuid primary key default gen_random_uuid(),
  order_code           text not null unique,                  -- public pickup code, e.g. K5-7Q2M
  customer_name        text not null,
  customer_email       text,                                  -- verified account email (lowercase), optional
  order_type           text not null default 'pickup'
                         check (order_type in ('pickup', 'dine_in')),
  note                 text not null default '',
  status               text not null default 'received'
                         check (status in ('received', 'preparing', 'ready', 'completed', 'cancelled')),
  subtotal             integer not null default 0,
  total                integer not null default 0,
  eta_minutes          integer,
  estimated_ready_at   timestamptz,
  -- Queue lifecycle: pending = waiting for the worker (outbox fallback),
  -- queued = pushed to the Upstash Redis stream, processed = worker accepted,
  -- failed = worker could not process the job.
  queue_state          text not null default 'pending'
                         check (queue_state in ('pending', 'queued', 'processed', 'failed')),
  worker_processed_at  timestamptz,
  is_flagged           boolean not null default false,        -- set by the worker when an order waits too long
  preparing_at         timestamptz,
  ready_at             timestamptz,
  completed_at         timestamptz,
  cancelled_at         timestamptz,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);

create index if not exists orders_status_idx on public.orders (status);
create index if not exists orders_created_at_idx on public.orders (created_at desc);
create index if not exists orders_queue_state_idx on public.orders (queue_state);
create index if not exists orders_customer_email_idx on public.orders (customer_email, created_at desc);

create table if not exists public.order_items (
  id             uuid primary key default gen_random_uuid(),
  order_id       uuid not null references public.orders(id) on delete cascade,
  menu_item_id   uuid references public.menu_items(id) on delete set null,
  name           text not null,                               -- snapshot at order time
  image_url      text not null default '',                    -- snapshot at order time
  unit_price     integer not null,
  quantity       integer not null check (quantity > 0),
  line_total     integer not null,
  note           text not null default ''
);

create index if not exists order_items_order_idx on public.order_items (order_id);

create table if not exists public.order_events (
  id           bigserial primary key,
  order_id     uuid not null references public.orders(id) on delete cascade,
  from_status  text,
  to_status    text not null,
  actor        text not null default 'system',                -- customer | worker | kitchen | system
  note         text not null default '',
  created_at   timestamptz not null default now()
);

create index if not exists order_events_order_idx on public.order_events (order_id, created_at);

-- Worker audit trail: every notification attempt (Telegram or log fallback).
create table if not exists public.notifications (
  id          bigserial primary key,
  order_id    uuid references public.orders(id) on delete set null,
  channel     text not null,                                  -- telegram | log
  status      text not null,                                  -- sent | failed | skipped
  detail      text not null default '',
  created_at  timestamptz not null default now()
);

create index if not exists notifications_order_idx on public.notifications (order_id);

-- ----------------------------------------------------------------------------
--  Upgrading an older deployment (already created before image/auth columns)
--  Uncomment once if you created the tables with the previous schema:
-- ----------------------------------------------------------------------------
-- alter table public.categories drop column if exists emoji;
-- alter table public.menu_items drop column if exists emoji;
-- alter table public.menu_items drop column if exists tone;
-- alter table public.menu_items add column if not exists image_url text not null default '';
-- update public.menu_items set image_url = '/menu/mie-aceh-daging.png' where image_url = '';
-- alter table public.order_items drop column if exists emoji;
-- alter table public.order_items add column if not exists image_url text not null default '';
-- alter table public.orders add column if not exists customer_email text;
-- create index if not exists orders_customer_email_idx on public.orders (customer_email, created_at desc);

-- ----------------------------------------------------------------------------
--  Row Level Security
--  The API connects with the Postgres connection string (table owner, bypasses
--  RLS). These policies only make sure the public Supabase anon/authenticated
--  REST API can read the menu and nothing else.
-- ----------------------------------------------------------------------------
alter table public.categories   enable row level security;
alter table public.menu_items   enable row level security;
alter table public.orders       enable row level security;
alter table public.order_items  enable row level security;
alter table public.order_events enable row level security;
alter table public.notifications enable row level security;

drop policy if exists "Public can read categories" on public.categories;
create policy "Public can read categories"
  on public.categories for select
  to anon, authenticated
  using (true);

drop policy if exists "Public can read menu items" on public.menu_items;
create policy "Public can read menu items"
  on public.menu_items for select
  to anon, authenticated
  using (true);

-- orders, order_items, order_events and notifications intentionally have NO
-- policies: anon/authenticated clients cannot read or write them directly.
-- All access goes through the API (and the worker) using the database URL.
