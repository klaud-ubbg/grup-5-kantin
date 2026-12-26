<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="brand/logo-horizontal-dark.svg" />
    <img src="brand/logo-horizontal-light.svg" alt="Kantin Online — Skip the queue · Kantin UBBG" width="420" />
  </picture>
</p>

<p align="center">
  <b>Canteen pre-orders for UBBG students</b> — browse the menu, place an order, watch the kitchen cook in real time, and pick up the moment it is ready.
</p>

<p align="center">
  <a href="https://g5.cloud-projects.web.id"><img alt="Live app" src="https://img.shields.io/badge/live-g5.cloud--projects.web.id-C8451B?style=flat-square" /></a>
  <img alt="CI" src="https://img.shields.io/badge/CI-GitHub%20Actions-17221C?style=flat-square&logo=githubactions&logoColor=white" />
  <img alt="Stack" src="https://img.shields.io/badge/Next.js%2016%20·%20Express%205%20·%20Redis%20Streams-1F5D42?style=flat-square" />
  <img alt="License" src="https://img.shields.io/badge/license-MIT-F0B24A?style=flat-square" />
</p>

> **Group 5 — Cloud Computing · ILKOM REG-01 · Universitas Bina Bangsa Getsempena**
> Final project: **Kantin Online** · Cloud topic: **Containers & Microservices** · Course guide: *Cloud Projects — Build Your Own Cloud World*

---

## Table of contents

1. [What is Kantin Online?](#what-is-kantin-online)
2. [Live deployment](#live-deployment)
3. [Features](#features)
4. [Screenshots](#screenshots)
5. [Architecture](#architecture)
6. [How an order flows](#how-an-order-flows)
7. [Repository structure](#repository-structure)
8. [Run it locally](#run-it-locally)
9. [Environment variables](#environment-variables)
10. [API reference](#api-reference)
11. [Database & Redis keys](#database--redis-keys)
12. [Cloud mapping & cost estimate](#cloud-mapping--cost-estimate)
13. [Deployment & CI/CD](#deployment--cicd)
14. [Testing & QA](#testing--qa)
15. [Project guide requirements checklist](#project-guide-requirements-checklist)
16. [Team, contribution log & docs](#team-contribution-log--docs)

---

## What is Kantin Online?

Campus canteens get crowded at lunch. Students queue just to ask what is available, wait without knowing when their food will be ready, and kitchen staff juggle orders on paper.

**Kantin Online** removes that queue:

- **Students** open the storefront, browse real dish photos, add dishes to a cart and place a pre-order with a name — guest checkout works, or they can **register / sign in** to keep their pickup codes and order history in `/akun`. Every order returns a pickup code such as `K5-7Q2M` and a live tracking page showing **Received → Preparing → Ready**, plus an automatic ETA. Payment happens at the counter (cash or QRIS), so the app never touches real payments.
- **Kitchen staff** register a staff account first, sign in to the **Kitchen Console** at `/admin`, move orders through the same three stages with one tap, toggle menu availability, edit prices/prep times, **add new dishes with a PNG photo upload**, watch the health of every service and export orders as CSV.
- **Behind the scenes**, an independent worker consumes every new order from an **Upstash Redis Stream**, calculates the ETA from the kitchen load and publishes live updates back to the browser. The project is deliberately built as **three separately deployed services** to practise containers and microservices on free managed cloud services.

The seeded menu, orders and customer names are dummy data. Optional customer/staff accounts store a name, email and password-hash via Supabase Auth (or in API memory during local dev); no real NIK, phone numbers or payments exist anywhere in the system.

---

## Live deployment

| Part | What it is | Platform | Live URL | Health |
| --- | --- | --- | --- | --- |
| **Storefront + Kitchen Console** | Next.js 16 app (`apps/web`) | Vercel · Hobby (free) | **https://g5.cloud-projects.web.id** | [`/health`](https://g5.cloud-projects.web.id/health) |
| **Orders API** | Express 5 REST + SSE service (`apps/api`) | Render · Web Service (Docker, free) | **https://api-g5.cloud-projects.web.id** <br/> *(also `https://kantin-api-g5.onrender.com`)* | [`/health`](https://api-g5.cloud-projects.web.id/health) |
| **Kitchen Worker** | Node 22 Redis Streams consumer (`apps/worker`) | Render · Web Service (Docker, free) | **https://worker-g5.cloud-projects.web.id** <br/> *(also `https://kantin-worker-g5.onrender.com`)* | [`/health`](https://worker-g5.cloud-projects.web.id/health) |
| **Database + accounts** | PostgreSQL 15 + Supabase Auth (customer & staff accounts) | Supabase · Free | private (TLS via session pooler) | checked by API `/health` |
| **Dish photo storage** | Public Supabase Storage bucket `menu-images` (admin PNG uploads) | Supabase · Free | `…/storage/v1/object/public/menu-images/menu/…` | uploaded via API |
| **Queue + Pub/Sub** | Serverless Redis (TLS) | Upstash Redis · Free | private (`rediss://…`) | checked by API `/health` |
| **Source code** | Monorepo, 3 independent apps | GitHub | **https://github.com/klaud-ubbg/grup-5-kantin-online** | [`.github/workflows/ci.yml`](.github/workflows/ci.yml) |

> **Free-tier note:** Render web services sleep after 15 idle minutes and wake in about a minute, Supabase may pause a project after ~1 week without activity. Open the live URLs a few minutes before a demo.

---

## Features

### Student storefront (`/`)

- Flat editorial storefront with real dish photos (19 dishes & drinks across 4 categories), search, category chips and kitchen tags (“Signature”, “Chef’s pick”, “Popular”, “Local hero”).
- Cart drawer with quantities, order type (**Pickup** or **Dine-in**), customer name, note to the kitchen and a server-recomputed total.
- Pickup code ticket (`K5-XXXX`) with copy-to-clipboard and a direct link to live tracking.
- **Live tracking page** (`/track/[code]`) — step progress (Received → Preparing → Ready), ETA and estimated ready time, live activity timeline, automatic updates through Server-Sent Events (SSE) with polling fallback, and a celebration state when the food is ready.
- Lookup page (`/track`) that accepts codes typed without the `K5-` prefix or in lowercase.
- **Customer accounts** — `/register` and `/login` (email + password) plus **`/akun`** listing the signed-in user’s pickup codes and order history (`GET /api/orders/mine`). Guest checkout still works.

### Kitchen Console (`/admin`)

- **Staff register-before-login** — staff create an account at `/register?role=staff` (role *Kitchen staff*); in production an admin adds that verified email to `STAFF_EMAILS`, which is fail-closed (empty = nobody is staff). Signed-out `/admin` shows the staff sign-in gate.
- **Orders** tab: live order board (New orders / Preparing / Ready for pickup), today’s KPIs (orders, revenue, in the kitchen, average time to ready, cancelled), one-tap status actions (`Start preparing`, `Mark as ready`, `Complete pickup`, `Cancel`), ETA and “overdue” chips, searchable history table.
- **Menu** tab: search, category filters, availability switches, edit price / prep time / description / badges / photo, and **add new dishes with a PNG photo upload** (max 5 MB, PNG validated server-side; stored in Supabase Storage in production or `UPLOAD_DIR` in local demos).
- **System** tab: live request-flow pipeline, health cards for API, Postgres, Redis and worker, queue counters and heartbeat, **CSV export** (today / last 7 days / all time), and links to every service’s `/health` endpoint.

### Platform & engineering

- **Microservices**: 3 independently deployable parts — Vercel frontend, Render API, Render worker — connected only through Postgres (source of truth) and Upstash Redis (Streams queue + Pub/Sub). Supabase Auth handles accounts and Supabase Storage serves uploaded dish photos.
- **Resilient queueing**: transactional outbox fallback — if Redis is unavailable, the order stays `pending` in Postgres and the worker’s outbox sweeper still picks it up; stream jobs are acknowledged with a consumer group and reclaimed with `XAUTOCLAIM` if a worker crashes.
- **State machine enforcement**: invalid transitions (e.g. `received → completed`) are rejected with `409 Conflict`; every transition writes an audit row in `order_events`.
- **Security**: staff routes require a Bearer token verified against Supabase Auth (`AUTH_MODE=supabase`); only verified emails listed in `STAFF_EMAILS` are staff (fail closed). Customer endpoints use the same bearer token; uploads accept staff-only `image/png` bodies up to 5 MB checked by magic bytes; CORS allow-list; prices and totals are always recomputed server-side; secrets only in environment variables (`SUPABASE_SERVICE_ROLE_KEY` is server-only).
- **Observability**: structured JSON logs, `/health` with dependency latency checks on **every** service, worker heartbeat with TTL, processed/failed counters, queue depth, CSV export.
- **Stretch goals implemented**: ① CSV export of all orders (UTF-8 BOM, WIB timestamps) and ② optional Telegram alert to the kitchen group for every new order.
- **CI/CD**: GitHub Actions runs typecheck, unit tests and production builds for all three apps plus Docker image builds on every push/PR to `main`; Vercel and Render auto-deploy `main` (`render.yaml` Blueprint included).

---

## Screenshots

| Storefront (`/`) | Live tracking (`/track/K5-…`) |
| --- | --- |
| ![Storefront hero](docs/screenshots/01-storefront-hero.png) | ![Order ready for pickup](docs/screenshots/11-track-ready.png) |
| **Register — customer or kitchen staff** | **Sign in** |
| ![Register](docs/screenshots/15-register-customer.png) | ![Sign in](docs/screenshots/16-login.png) |
| **My account — order history** | **Kitchen Console — order board** |
| ![My account](docs/screenshots/17-akun-orders.png) | ![Order board](docs/screenshots/06-admin-orders.png) |
| **Kitchen Console — add dish with PNG upload** | **Kitchen Console — system health** |
| ![Menu upload](docs/screenshots/20-admin-menu-upload.png) | ![System status](docs/screenshots/10-admin-system.png) |

All **23 screenshots** (storefront, cart, order confirmation, tracking states, lookup, Kitchen Console board/menu/system/upload, staff register gate, my-account orders, mobile views) are in [`docs/screenshots/`](docs/screenshots/). They were captured from the production build running the local demo stack.

---

## Architecture

![Kantin Online cloud architecture](docs/architecture.png)

*High-resolution PNG: [`docs/architecture.png`](docs/architecture.png) · full written explanation, sequence diagrams and failure modes: [`docs/architecture.md`](docs/architecture.md)*

| Part | Folder | Runtime | Deployed to | Talks to |
| --- | --- | --- | --- | --- |
| **Storefront + Console** | `apps/web` | Next.js 16 (App Router), React 19, TypeScript | Vercel (root directory `apps/web`) | Orders API over HTTPS, Supabase Auth (in browser) |
| **Orders API** | `apps/api` | Node 22, Express 5, `pg`, `ioredis`, `zod` | Render Web Service (Docker) | Supabase Postgres, Upstash Redis, Supabase Auth, Supabase Storage |
| **Kitchen Worker** | `apps/worker` | Node 22, `pg`, `ioredis` + tiny `node:http` health server | Render Web Service (Docker) | Upstash Redis (stream + pub/sub), Supabase Postgres, Telegram (optional) |
| **Database** | `supabase/` | PostgreSQL 15 | Supabase (managed) | — |
| **Menu photos** | `apps/web/public/menu/` + `supabase/` | Static seeded PNGs / public Storage bucket `menu-images` | Supabase Storage (managed) | — |
| **Queue / events** | — | Redis Streams + Pub/Sub | Upstash Redis (managed) | — |

**Why is the worker a Render *Web Service* instead of a background worker?** Render’s free plan only covers web services, and the project brief requires a reachable `/health` endpoint on **every** service. The worker therefore runs the stream consumer and a small HTTP health server in the same Docker container (`apps/worker/src/health.ts`), listening on `PORT` (8081 locally).

**Why three separate `package.json` files instead of npm workspaces?** Vercel and Render build each app from its own root directory. Keeping `apps/web`, `apps/api` and `apps/worker` self-contained with their own lockfiles makes both platforms build deterministically without workspace hoisting surprises.

---

## How an order flows

```mermaid
sequenceDiagram
    autonumber
    actor S as Student (browser)
    participant W as Storefront · Vercel
    participant A as Orders API · Render
    participant DB as Supabase Postgres
    participant R as Upstash Redis
    participant K as Kitchen Worker · Render
    actor C as Kitchen staff
    S->>W: Add dishes to cart, enter name, place order
    Note over S,W: Optional: register / sign in → account history at /akun
    W->>A: POST /api/orders (optional Bearer user token)
    A->>A: zod validation · recompute prices from menu_items
    A->>DB: transaction: INSERT order (received, queue pending) + items + event
    A->>R: XADD kantin:orders:jobs {orderId, orderCode}
    A->>R: PUBLISH order.created
    A-->>W: 201 Created { orderCode: "K5-XXXX" }
    W-->>S: Pickup code + link to /track/K5-XXXX
    K->>R: XREADGROUP kitchen-workers (BLOCK)
    K->>DB: compute ETA = clamp(5, 45, max prep + 2 × orders ahead), set queue_state = processed
    K->>DB: insert notification row (Telegram sent or skipped)
    K->>R: XACK + PUBLISH order.processed · refresh heartbeat + counters
    W->>A: GET /api/orders/K5-XXXX/stream (SSE)
    A->>R: SUBSCRIBE kantin:orders:events
    A-->>W: SSE "order" event → ETA appears live
    C->>W: Sign in on /admin (Supabase Auth)
    W->>A: PATCH /api/admin/orders/K5-XXXX/status (Bearer token)
    A->>DB: UPDATE status + INSERT order_events row
    A->>R: PUBLISH order.updated
    A-->>W: SSE push on the student's ticket → Preparing → Ready
```

**Order status state machine**

```
received → preparing → ready → completed
   │             │
   └──────┬──────┘
          ▼
      cancelled
```

- `received → preparing | cancelled`
- `preparing → ready | cancelled`
- `ready → completed`
- anything else → `409 Conflict` (`invalid_transition`)

**ETA rule** (computed by the worker): `eta = clamp(5, 45, max(prep_time_minutes of items) + 2 × orders_ahead)` where `orders_ahead` counts active orders (`received` / `preparing`) created earlier. The worker also:

- sweeps orders still `pending` after 8 seconds (outbox fallback when Redis was down),
- flags orders untouched in `received` for more than 10 minutes (`is_flagged = true` + audit event),
- reclaims idle pending stream entries after 60 seconds (`XAUTOCLAIM`) so a crashed worker never loses a job,
- retries failed jobs and increments `kantin:worker:failed` after the final attempt,
- optionally sends a Telegram message per new order (`TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`).

**Accounts and dish photos:** customers and staff register/sign in on `/register` and `/login` (Supabase Auth in production; in-memory accounts in the local demo). Staff must register first and be allow-listed in `STAFF_EMAILS` before `/admin` unlocks. Signed-in customers see their orders on `/akun`; guest checkout is still supported. Staff upload PNG dish photos from **Menu → Add menu item** (`POST /api/admin/uploads`, `Content-Type: image/png`, max 5 MB); the API writes them to the public Supabase Storage bucket `menu-images` (bucket name from `SUPABASE_STORAGE_BUCKET`) using a server-only `SUPABASE_SERVICE_ROLE_KEY`.

---

## Repository structure

```
grup-5-kantin-online/
├── apps/
│   ├── web/                    # Next.js 16 storefront + Kitchen Console (Vercel)
│   │   ├── app/                #   /  /track  /track/[code]  /admin  /register  /login  /akun  /health
│   │   ├── components/         #   Hero, MenuSection, CartDrawer, TrackClient, auth/*, admin/*
│   │   ├── lib/                #   API client, Supabase browser client, types, formatters, images
│   │   └── public/             #   brand/ logo + favicons + OG image · menu/ real dish PNGs + CREDITS.json
│   ├── api/                    # Express 5 REST + SSE API (Render · Docker)
│   │   ├── src/
│   │   │   ├── app.ts          #   routes (public, auth, SSE, admin, uploads)
│   │   │   ├── auth/           #   Supabase token verification + in-memory dev accounts
│   │   │   ├── storage/        #   SupabaseStorageUploader + LocalUploader (PNG uploads)
│   │   │   ├── repositories/   #   PostgresRepository + MemoryRepository
│   │   │   ├── queue/          #   RedisOrderQueue / RedisEventBus + in-memory doubles
│   │   │   ├── services/       #   orderService (pricing, state machine, CSV)
│   │   │   ├── demo/           #   in-memory demo stack + seeded orders
│   │   │   └── __tests__/      #   vitest suite (21 tests)
│   │   └── Dockerfile
│   └── worker/                 # Redis Streams kitchen worker (Render · Docker)
│       ├── src/
│       │   ├── worker.ts       #   consumer loop, reclaim, sweepers, heartbeat
│       │   ├── processor.ts    #   ETA calculation, notifications, Telegram
│       │   ├── health.ts       #   GET /health HTTP server
│       │   └── __tests__/      #   vitest suite (6 tests)
│       └── Dockerfile
├── supabase/
│   ├── migrations/0001_init.sql  # 6 tables, 8 indexes, RLS
│   └── seed.sql                  # 4 categories + 19 menu items with photo paths
├── brand/                      # flat logo SVGs/PNGs, OG image, usage guide
├── docs/
│   ├── architecture.png/.md    # architecture diagram + deep dive
│   ├── cloud-mapping.md        # AWS / GCP / Azure equivalents + cost estimate
│   ├── DEPLOYMENT.md           # step-by-step cloud deployment runbook
│   ├── CONTRIBUTION_LOG.md     # who did what (evidence = commit history)
│   ├── DEMO_SCRIPT.md          # 8-minute demo + 4-minute architecture talk
│   ├── PANDUAN-GRUP-5.md       # complete Indonesian guide for the team
│   ├── report/                 # final report PDF (≤ 12 pages) + slides PDF
│   └── screenshots/            # screenshots used in the report
├── tools/                      # Playwright scripts: screenshots, e2e, PDF builds, diagrams
├── .github/workflows/ci.yml    # GitHub Actions CI (typecheck · tests · build · Docker)
├── render.yaml                 # Render Blueprint: kantin-api-g5 + kantin-worker-g5
├── .env.example                # every variable name (root cheat sheet)
└── package.json                # convenience scripts (no workspaces)
```

---

## Run it locally

**Requirements:** Node.js 22+ and npm 10+. Docker is *not* required for the local demo.

### Option A — zero-setup demo (in-memory stack, recommended)

The API ships with an in-memory repository, in-memory queue/event bus and an in-process worker that mimics the real service. No Supabase or Upstash account is needed.

```bash
git clone https://github.com/klaud-ubbg/grup-5-kantin-online.git
cd grup-5-kantin-online
npm run setup                 # installs apps/api, apps/worker, apps/web and tools

# Terminal 1 — API + in-process worker on http://localhost:8080
npm run demo:api

# Terminal 2 — storefront + console on http://localhost:3000
#   apps/web/.env.local must contain:
#     NEXT_PUBLIC_API_URL=http://localhost:8080
#     NEXT_PUBLIC_AUTH_MODE=dev
#     NEXT_PUBLIC_WORKER_URL=http://localhost:8081
npm run dev:web
```

Then open:

- **Storefront:** <http://localhost:3000>
- **Accounts:** <http://localhost:3000/register> — pick *Customer* or *Kitchen staff*, then sign in on `/login`; your pickup history lives at `/akun`. In the local demo, accounts exist only in API memory and reset with the API.
- **Kitchen Console:** <http://localhost:3000/admin> — staff register first (or use an existing dev staff account), then sign in. There is **no** static/auto-login token.
- **Tracking demo orders:** `K5-7Q2M` (received), `K5-9XK4` (preparing), `K5-3HTR` (ready), `K5-8WFD` (completed)
- **API health:** <http://localhost:8080/health>
- **PNG uploads** are written to `apps/api/.data/uploads` (served at `/uploads/<uuid>.png`) when Supabase Storage is not configured.

The demo data lives in memory and resets every time `npm run demo:api` restarts. To test the production-like auth flow locally, set `NEXT_PUBLIC_AUTH_MODE=supabase` in `apps/web/.env.local` together with `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` and run the API/worker against Supabase.

### Option B — full stack with Supabase & Upstash

1. Create a Supabase project and run `supabase/migrations/0001_init.sql` then `supabase/seed.sql` in the SQL editor.
2. In **Storage**, create a **public** bucket named `menu-images` (or set `SUPABASE_STORAGE_BUCKET` to your bucket name).
3. Create an Upstash Redis database (TLS enabled) and copy its `rediss://` URL.
4. `cp apps/api/.env.example apps/api/.env` and `cp apps/worker/.env.example apps/worker/.env`, then fill `DATABASE_URL`, `REDIS_URL`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `STAFF_EMAILS`, `AUTH_MODE=supabase`. For local HTTP without TLS set `DATABASE_SSL=false` only if your local Postgres has no TLS. If `SUPABASE_SERVICE_ROLE_KEY` is empty, uploads fall back to `UPLOAD_DIR` on local disk with a warning.
5. Run the three services in separate terminals:

```bash
npm run dev:api       # http://localhost:8080  (tsx watch)
npm run dev:worker    # http://localhost:8081  (/health) + stream consumer
npm run dev:web       # http://localhost:3000
```

A root [`docker-compose`](docs/DEPLOYMENT.md#appendix-local-docker) alternative for Postgres/Redis is described in the deployment guide, and each app has its own `Dockerfile` (API and worker) that Render builds directly.

---

## Environment variables

Real values live **only** in the Vercel and Render dashboards (or in local `.env` files that are git-ignored). Every name is documented in `.env.example` files:

- [`apps/api/.env.example`](apps/api/.env.example)
- [`apps/worker/.env.example`](apps/worker/.env.example)
- [`apps/web/.env.example`](apps/web/.env.example)
- [`.env.example`](.env.example) (root cheat sheet)

### Orders API (`apps/api` → Render `kantin-api-g5`)

| Variable | Required | Description | Example |
| --- | --- | --- | --- |
| `NODE_ENV` | yes | `production` on Render, `development` locally | `production` |
| `PORT` | no | HTTP port | `8080` |
| `DATABASE_URL` | yes | Supabase Postgres connection string (session pooler, port 5432) | `postgresql://postgres.xxx:…@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres` |
| `DATABASE_SSL` | no | TLS for Postgres (default `true`) | `true` |
| `REDIS_URL` | yes | Upstash TLS URL | `rediss://default:…@xxx.upstash.io:6379` |
| `QUEUE_KEY` | no | Stream key | `kantin:orders:jobs` |
| `WORKER_HEARTBEAT_KEY` | no | Worker heartbeat key | `kantin:worker:heartbeat` |
| `PROCESSED_KEY` / `FAILED_KEY` | no | Worker counters | `kantin:worker:processed` / `kantin:worker:failed` |
| `EVENTS_CHANNEL` | no | Pub/Sub channel for live updates | `kantin:orders:events` |
| `AUTH_MODE` | no | `supabase` (production; auto-selected when `SUPABASE_URL` + anon key exist) or `dev` (in-memory accounts via `/api/auth/*`, local/demo only). `DEMO_MODE=1` forces `dev` | `supabase` |
| `SUPABASE_URL` | yes* | Supabase project URL (*needed when `AUTH_MODE=supabase`) | `https://xxxx.supabase.co` |
| `SUPABASE_ANON_KEY` | yes* | Supabase anon key — used to verify bearer tokens via `GET {SUPABASE_URL}/auth/v1/user` | `eyJhbGciOi…` |
| `STAFF_EMAILS` | no | Comma-separated staff allow-list checked against the **verified** account email. Empty = **nobody** is staff (fail closed); staff must register first, then their email is added here | `chef@kantin.ubbg.ac.id` |
| `SUPABASE_SERVICE_ROLE_KEY` | no* | Server-only key used to upload PNGs to Supabase Storage (*needed for Supabase Storage uploads in production; never expose to the browser). Missing = local `UPLOAD_DIR` fallback with a warning | `eyJhbGciOi…` |
| `SUPABASE_STORAGE_BUCKET` | no | Public Storage bucket for uploaded dish PNGs (default `menu-images`) | `menu-images` |
| `UPLOAD_DIR` | no | Local upload directory used by the dev fallback (default `.data/uploads`, relative to `apps/api`) | `.data/uploads` |
| `CORS_ORIGINS` | yes | Comma-separated browser origins allowed to call the API | `https://g5.cloud-projects.web.id,http://localhost:3000` |
| `ALLOW_VERCEL_PREVIEWS` | no | Allow `*.vercel.app` preview origins (default `true`) | `true` |
| `LOG_LEVEL`, `APP_VERSION` | no | Log verbosity and reported version | `info`, `1.0.0` |

### Kitchen worker (`apps/worker` → Render `kantin-worker-g5`)

| Variable | Required | Description | Example |
| --- | --- | --- | --- |
| `NODE_ENV`, `PORT` | no | Runtime + health server port | `production`, `8081` |
| `DATABASE_URL`, `DATABASE_SSL` | yes / no | Same Supabase Postgres | — |
| `REDIS_URL` | yes | Same Upstash Redis | — |
| `QUEUE_KEY`, `CONSUMER_GROUP`, `CONSUMER_NAME` | no | Stream key, group (`kitchen-workers`), optional fixed consumer name | `kantin:orders:jobs` |
| `HEARTBEAT_KEY`, `PROCESSED_KEY`, `FAILED_KEY`, `EVENTS_CHANNEL` | no | Same Redis keys as the API | — |
| `HEARTBEAT_INTERVAL_MS` | no | Heartbeat refresh interval (TTL = 3× interval) | `15000` |
| `SWEEPER_INTERVAL_MS` | no | Outbox sweeper interval | `10000` |
| `OUTBOX_DELAY_SECONDS` | no | Age after which an unqueued `pending` order is processed directly | `8` |
| `OVERDUE_INTERVAL_MS`, `OVERDUE_MINUTES` | no | Overdue flag sweep | `30000`, `10` |
| `PENDING_IDLE_MS` | no | Idle time before `XAUTOCLAIM` reclaims a pending entry | `60000` |
| `POLL_BLOCK_MS` | no | `XREADGROUP BLOCK` duration | `5000` |
| `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` | no | Optional stretch goal: send a kitchen alert per new order. Empty = log + audit row only | — |

### Storefront (`apps/web` → Vercel)

| Variable | Required | Description | Example |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_API_URL` | yes | Base URL of the Orders API (no trailing slash) | `https://api-g5.cloud-projects.web.id` |
| `NEXT_PUBLIC_AUTH_MODE` | yes | `supabase` (production: `/register`, `/login` and `/admin` use Supabase Auth) or `dev` (local demo: accounts go through the API; staff role picked at register) | `supabase` |
| `NEXT_PUBLIC_WORKER_URL` | no | Worker base URL; only used for the `/health` link in the System tab | `https://worker-g5.cloud-projects.web.id` |
| `NEXT_PUBLIC_SUPABASE_URL` | yes* | Supabase project URL (*needed when auth mode is `supabase`; also used to resolve account history) | `https://xxxx.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | yes* | Supabase anon key (safe for browsers, constrained by RLS) | `eyJhbGciOi…` |
| `NEXT_PUBLIC_SITE_URL` | no | Canonical site URL for metadata / Open Graph | `https://g5.cloud-projects.web.id` |

> `NEXT_PUBLIC_*` values are embedded in the browser bundle at build time — **never** put a service key or password there.

---

## API reference

Base URL (production): `https://api-g5.cloud-projects.web.id` · every response is JSON unless noted.

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/` | public | Service name, version and route index |
| `GET` | `/health` | public | `{ status, checks: { database, redis }, uptimeSeconds }`; returns `503` when a dependency is down |
| `GET` | `/api/status` | public | Public live summary (active orders, kitchen status, ETA hint) |
| `GET` | `/api/menu` | public | Categories with available/unavailable menu items (including `imageUrl`) |
| `POST` | `/api/orders` | public / optional user | Create an order. Body: `{ customerName, orderType: "pickup" \| "dine_in", note?, items: [{ menuItemId, quantity }] }` → `201 { order }`. If a customer Bearer token is sent, the order is linked to that account’s email |
| `GET` | `/api/orders/mine` | user | Signed-in customer’s orders, newest first (used by `/akun`) |
| `GET` | `/api/orders/:code` | public | Public order by pickup code (accepts `7q2m`, `K5-7Q2M`, …) |
| `GET` | `/api/orders/:code/stream` | public | **Server-Sent Events**: `snapshot`, `order`, `unavailable` events + keep-alive comments every 15 s |
| `POST` | `/api/auth/register` | dev only | Create an in-memory demo account `{ name, email, password, role?: "customer" \| "staff" }` → `201 { token, user }` (returns `400 use_supabase_auth` in Supabase mode) |
| `POST` | `/api/auth/login` | dev only | Sign in an in-memory demo account → `200 { token, user }` |
| `GET` | `/api/auth/me` | user | Verify a Bearer token and return `{ user }` |
| `GET` | `/api/admin/summary` | staff | KPIs + today’s board grouped by status |
| `GET` | `/api/admin/orders` | staff | Order list. Query: `status=active\|history\|all\|received\|preparing\|ready\|completed\|cancelled`, `limit` |
| `GET` | `/api/admin/orders/export.csv` | staff | CSV export. Query: `range=today\|7d\|all`; UTF-8 BOM, WIB timestamps, `Content-Disposition` filename (no customer email) |
| `PATCH` | `/api/admin/orders/:code/status` | staff | Body: `{ status: "preparing" \| "ready" \| "completed" \| "cancelled" }` → validates the state machine, appends `order_events`, publishes live event |
| `GET` | `/api/admin/menu` | staff | Full menu including unavailable items |
| `POST` | `/api/admin/menu` | staff | Create a menu item (including `imageUrl`) |
| `PATCH` | `/api/admin/menu/:id` | staff | Update price, prep time, description, badge, availability, `imageUrl`, etc. |
| `POST` | `/api/admin/uploads` | staff | Upload a dish photo. Raw body `Content-Type: image/png`, max 5 MB, PNG magic bytes checked → `201 { url, ... }` |
| `GET` | `/api/admin/queue` | staff | Redis/worker health: queue depth, heartbeat age, processed/failed counters, consumer info |

**Authentication:** send `Authorization: Bearer <access_token>`.

- **Production (`AUTH_MODE=supabase`)** — the browser registers/signs in with Supabase Auth (`/register`, `/login`) and sends the access token. The API verifies it with `GET {SUPABASE_URL}/auth/v1/user` using the anon key. `/api/admin/*` also requires the token’s verified email to be listed in `STAFF_EMAILS`; if `STAFF_EMAILS` is empty nobody is staff. Staff register first (role *Kitchen staff*), then an admin adds their email to the Render env var.
- **Local demo (`AUTH_MODE=dev`, used by `npm run demo:api`)** — accounts live in API memory (scrypt-hashed passwords, opaque random tokens) and are created through `/register` or `POST /api/auth/register`; choosing role *Kitchen staff* grants staff access until the API restarts. Tokens reset on every API restart.
- Uploads use the server-only `SUPABASE_SERVICE_ROLE_KEY` to write to the public `menu-images` bucket. If that key is absent, the API falls back to local disk (`UPLOAD_DIR`, default `.data/uploads`) and serves files at `/uploads/<uuid>.png`.

**Example — place an order**

```bash
curl -X POST http://localhost:8080/api/orders \
  -H "Content-Type: application/json" \
  -d '{
    "customerName": "Nadia Rahma",
    "orderType": "pickup",
    "note": "Less spicy, extra crackers please",
    "items": [
      { "menuItemId": "a0000000-0000-4000-8000-000000000001", "quantity": 1 },
      { "menuItemId": "a0000000-0000-4000-8000-000000000014", "quantity": 1 }
    ]
  }'
```

**Example — staff status change (local demo)**

```bash
# Register a staff demo account and copy the returned token
curl -X POST http://localhost:8080/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"name":"Chef Demo","email":"chef@kantin.local","password":"kantin12345","role":"staff"}'

curl -X PATCH http://localhost:8080/api/admin/orders/K5-7Q2M/status \
  -H "Authorization: Bearer <token-from-register>" \
  -H "Content-Type: application/json" \
  -d '{"status":"preparing"}'
```

**Example — PNG upload (local demo)**

```bash
curl -X POST http://localhost:8080/api/admin/uploads \
  -H "Authorization: Bearer <staff-token>" \
  -H "Content-Type: image/png" \
  --data-binary @apps/web/public/menu/pisang-goreng-keju.png
```

---

## Database & Redis keys

**Postgres tables** (`supabase/migrations/0001_init.sql`):

| Table | Purpose |
| --- | --- |
| `categories` | Menu categories (Mains, Snacks, Drinks, Desserts) |
| `menu_items` | Dishes with price (whole IDR), prep time, `image_url` (real dish PNG), badges, availability |
| `orders` | Order header: code, customer, optional `customer_email` linked to a signed-in account, type, status, totals, ETA, queue state, flag, timestamps |
| `order_items` | Line items with a **price snapshot** at order time (name, `image_url`, unit price, quantity, line total, note) |
| `order_events` | Append-only audit trail (who moved the order, from → to, timestamps) |
| `notifications` | Notification log written by the worker (Telegram `sent` / `skipped` / `failed`) |

Schema highlights: `order_code` unique with a `K5-XXXX` check, `status` and `queue_state` checks, **8 indexes** on the hot paths (`menu_items(category_id)`, `orders(status)`, `orders(created_at desc)`, `orders(queue_state)`, `orders(customer_email)`, `order_items(order_id)`, `order_events(order_id, created_at)`, `notifications(order_id)`), and RLS enabled on every table — anonymous read-only policies exist only for `categories` and `menu_items`; orders, items, events and notifications are reachable only through the API and worker using the Postgres connection string.

**Supabase Storage:** the SQL migration does not create buckets (the `storage` schema is managed by Supabase). Create a **public** bucket named `menu-images` in the dashboard and set `SUPABASE_SERVICE_ROLE_KEY` on the API service; uploaded files are stored under `menu/<uuid>.png`. Seeded dishes use static PNGs from `apps/web/public/menu/` (real Wikimedia Commons photos, optimised to 800×600 PNG; see `CREDITS.json`). Customer and staff accounts live in **Supabase Auth**; the database only stores `customer_email` on orders and never stores passwords.

**Redis keys** (Upstash, TLS):

| Key / channel | Type | Used by | Purpose |
| --- | --- | --- | --- |
| `kantin:orders:jobs` | Stream | API `XADD`, worker `XREADGROUP` | One job per new order (`orderId`, `orderCode`, `enqueuedAt`) |
| `kitchen-workers` | Consumer group | worker | At-least-once delivery; pending entries reclaimed with `XAUTOCLAIM` |
| `kantin:orders:events` | Pub/Sub channel | API + worker publish, API subscribes | Fan-out of order events to SSE connections |
| `kantin:worker:heartbeat` | String (TTL 45 s) | worker `SET EX`, API `GET` | Worker liveness shown in the System tab |
| `kantin:worker:processed` / `kantin:worker:failed` | Counters | worker `INCR`, API `GET` | Lifetime job statistics |

---

## Cloud mapping & cost estimate

Every part of Kantin Online maps to an equivalent managed service on AWS, Google Cloud and Azure. The full comparison and the itemised pricing work are in **[`docs/cloud-mapping.md`](docs/cloud-mapping.md)**.

| Capability | Kantin Online (free tier) | AWS equivalent | Google Cloud equivalent | Azure equivalent |
| --- | --- | --- | --- | --- |
| Frontend hosting / CDN | Vercel Hobby | Amplify Hosting + CloudFront | Firebase Hosting / Cloud Run | Azure Static Web Apps + Front Door |
| Container API + worker | Render Web Service (Docker, free) | ECS Fargate behind an ALB (or App Runner) | Cloud Run | Azure Container Apps |
| Managed PostgreSQL | Supabase Postgres | RDS for PostgreSQL / Aurora Serverless v2 | Cloud SQL for PostgreSQL / AlloyDB | Azure Database for PostgreSQL Flexible Server |
| Queue + Pub/Sub | Upstash Redis (Streams, Pub/Sub) | ElastiCache for Redis (Streams) + SNS, or SQS + SNS | Memorystore for Redis + Pub/Sub | Azure Cache for Redis + Service Bus / Event Grid |
| Dish photo storage | Supabase Storage (public bucket `menu-images`) | Amazon S3 + CloudFront | Cloud Storage + Cloud CDN | Blob Storage + Front Door |
| Customer & staff accounts | Supabase Auth | Amazon Cognito | Identity Platform | Microsoft Entra External ID |
| Secrets | Render / Vercel env vars | AWS Secrets Manager + SSM Parameter Store | Secret Manager | Azure Key Vault |
| CI/CD | GitHub Actions | GitHub Actions (same) / CodePipeline | Cloud Build + Cloud Deploy | Azure Pipelines |
| Logs & metrics | JSON logs + `/health` + console | CloudWatch Logs & Metrics + ALB health checks | Cloud Logging / Monitoring | Azure Monitor + Application Insights |
| Registry for images | Render builds from GitHub | Amazon ECR | Artifact Registry | Azure Container Registry |
| Chat alerts (stretch) | Telegram Bot API | Same (external API) or SNS → Chatbot | Same | Same |

**Indicative monthly cost on AWS (us-east-1 list prices, on-demand Linux, 730 h/month, USD — before credits; excludes data transfer out, first 100 GB/month free)**

| Component | Sizing (small campus pilot) | Calculation | Monthly estimate |
| --- | --- | --- | --- |
| 2 × ECS Fargate tasks (x86, 0.25 vCPU / 0.5 GB) | API + worker, 24/7 | 2 × 730 × (0.25 × $0.04048 + 0.5 × $0.004445) | **$18.02** |
| Application Load Balancer | 1 ALB + ~1 LCU average | 730 × ($0.0225 + 1 × $0.008) | **$22.27** |
| NAT Gateway (private-subnet egress) | 1 NAT + 10 GB processed | 730 × $0.045 + 10 × $0.045 | **$33.30** |
| RDS for PostgreSQL `db.t4g.micro` + 20 GB gp3 | single-AZ | 730 × $0.016 + 20 × $0.115 | **$13.98** |
| ElastiCache for Redis `cache.t4g.micro` | Redis OSS node | 730 × $0.016 | **$11.68** |
| Secrets Manager | 2 secrets | 2 × $0.40 | **$0.80** |
| Route 53 hosted zone + queries | 1 zone, low traffic | $0.50 + ~$0.40 | **$0.90** |
| CloudWatch Logs | 5 GB ingested | 5 × $0.50 | **$2.50** |
| Amazon ECR | 0.5 GB of images | 0.5 × $0.10 | **$0.05** |
| **Total — fully AWS-native (variant A)** | | | **≈ $103.50 / month** |
| Variant B: public subnets + security groups instead of NAT | saves the NAT Gateway | $103.50 − $33.30 | **≈ $70.20 / month** |
| Variant C: Fargate + ALB on AWS, keep Supabase + Upstash free tiers | hybrid, like the real project | $18.02 + $22.27 + $0.80 + $0.90 + $2.50 + $0.05 | **≈ $44.50 / month** |
| *(AWS App Runner is closed to new customers since 31 March 2026, so ECS Fargate is the supported AWS container path.)* | | | |

The **actual monthly bill** of the deployed Kantin Online project is **$0**: Vercel Hobby, Render free (750 instance-hours/month), Supabase Free and Upstash Free, with no credit card attached. See [`docs/cloud-mapping.md`](docs/cloud-mapping.md) for the full comparison, the assumptions behind every line and how to reproduce the estimate in the official **AWS Pricing Calculator** (`calculator.aws`). Prices change and vary by region — re-check the calculator before submission.

---

## Deployment & CI/CD

- **Step-by-step runbook** (Supabase → Upstash → Render Blueprint → Vercel → domains → portal submissions): **[`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md)**
- **Render Blueprint:** [`render.yaml`](render.yaml) creates two free Docker web services in Singapore — `kantin-api-g5` (root `apps/api`, health check `/health`) and `kantin-worker-g5` (root `apps/worker`, health check `/health`) — sharing an env group `kantin-shared-g5` for `DATABASE_URL`, `DATABASE_SSL` and `REDIS_URL`. The API also needs `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_STORAGE_BUCKET=menu-images` and `STAFF_EMAILS`; worker Telegram vars are optional and added in the dashboard.
- **Supabase setup:** run the migration + seed SQL, create the public Storage bucket `menu-images`, let staff register on `/register?role=staff`, then add their verified emails to `STAFF_EMAILS` (saving the env var redeploys the API).
- **Vercel:** import the repository, set **Root Directory** to `apps/web`, add the `NEXT_PUBLIC_*` variables (including `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`), then attach the custom domain `g5.cloud-projects.web.id`.
- **Custom domains requested from the portal:** `g5.cloud-projects.web.id` → Vercel (`cname.vercel-dns.com`), `api-g5.cloud-projects.web.id` → Render, `worker-g5.cloud-projects.web.id` → Render (CNAME targets shown in each dashboard).
- **Automatic deploys:** every push to `main` triggers a Vercel production deployment (root `apps/web`) and two Render deploys (root `apps/api`, root `apps/worker`). Render uses build filters by root directory, so a change in `apps/web` does not rebuild the API.
- **GitHub Actions CI** ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)): on every push/PR to `main` it runs `api` (typecheck, 21 vitest tests, build), `worker` (typecheck, 6 vitest tests, build), `web` (typecheck, Next production build) and builds both Docker images (`docker build`). Deployments themselves are performed by Vercel and Render’s Git integrations.

---

## Testing & QA

| Layer | Tool | What it covers |
| --- | --- | --- |
| API unit/integration | `vitest` (`apps/api`) — **21 tests** | validation, server-side pricing, order creation, state machine, ETA, CSV export, dev register/login/me, customer order history, staff allow-list (fail closed), PNG upload validation + local fallback, health, SSE snapshot, admin routes |
| Worker unit | `vitest` (`apps/worker`) — **6 tests** | ETA computation, message parsing, job processing, failure path, health server |
| End-to-end UI smoke | Playwright (`tools/e2e.mjs`) | register (customer) → empty `/akun` → admin gate → sign out/in → add items → order attached to account → `/akun` + `GET /api/orders/mine` → live SSE tracking → staff register-before-login → admin board status moves → CSV export → availability toggle → PNG upload + new dish → lookup + missing state |
| Visual QA & screenshots | Playwright (`tools/screenshots.mjs`, `tools/preview.mjs`) | final screenshots for the report and responsive checks |
| CI | GitHub Actions | typecheck + tests + production builds + Docker builds |

```bash
npm run typecheck                        # all three apps
npm test                                 # API + worker vitest suites
npm run build                            # api, worker, web production builds
# with demo API (8080) and web (3000) running:
node tools/e2e.mjs                       # full browser flow (needs tools: npm --prefix tools install)
```

During the last local run, every test passed and the browser flow finished with no console or page errors.

---

## Project guide requirements checklist

| # | Guide requirement | Where it is satisfied |
| --- | --- | --- |
| 1 | **Live over HTTPS** at `g5.cloud-projects.web.id` until grades are announced | Vercel Hobby + custom domain (attached by the lecturer via the portal); all services HTTPS only |
| 2 | **Source on GitHub** in `klaud-ubbg` repo `grup-5-…` | `github.com/klaud-ubbg/grup-5-kantin-online`, branch `main` |
| 3 | **Automatic deployment** on push to `main` | Vercel Git integration (`apps/web`), Render auto-deploy (`apps/api`, `apps/worker`), CI workflow |
| 4 | **Managed cloud database** | Supabase Postgres (`supabase/migrations/0001_init.sql`, `seed.sql`) + Supabase Auth accounts + Storage bucket `menu-images` |
| 5 | **Secrets in env vars**, `.env.example` with names only | `.env.example` files + dashboard env vars; `.gitignore` excludes `.env*`; repository scanned for secrets |
| 6 | **Architecture diagram** (users, domain, each service, database, external APIs) | [`docs/architecture.png`](docs/architecture.png) + [`docs/architecture.md`](docs/architecture.md) (+ Mermaid in this README) |
| 7 | **Cloud mapping & cost estimate** with official calculator | [`docs/cloud-mapping.md`](docs/cloud-mapping.md) |
| 8 | **README** — what it does, local run, deploy, variables | this file |
| 9 | **Contribution log** tied to commit history | [`docs/CONTRIBUTION_LOG.md`](docs/CONTRIBUTION_LOG.md) (completed from `git log` before submission) |
| G5 | **3+ separately deployed parts** (Vercel frontend, Render API, worker) | `apps/web`, `apps/api`, `apps/worker` |
| G5 | **Upstash Redis as the queue** between them | Stream `kantin:orders:jobs` + consumer group `kitchen-workers` + Pub/Sub |
| G5 | **Order status Received → Preparing → Ready** | `/track/[code]`, `/admin` order board, `order_events` audit trail |
| G5 | **`/health` endpoint on every service** | `g5…/health` (Next route handler), `api-g5…/health`, `worker-g5…/health` |
| Bonus | **Stretch goals** | CSV export (`GET /api/admin/orders/export.csv` + System tab) and optional Telegram alerts (worker) |
| Rules | Free tiers only, dummy data, no credit card | Render free plan ×2, Vercel Hobby, Supabase Free, Upstash Free; invented names only; no payments |

Deliverables for SPADA (group leader): report PDF ≤ 12 pages, slides PDF, live URL and repository link — see [`docs/report/`](docs/report/).

---

## Team, contribution log & docs

| Member | Student ID | Role | GitHub |
| --- | --- | --- | --- |
| _«Name of member 1»_ | _«NIM»_ | Team lead · backend & cloud | _«@github»_ |
| _«Name of member 2»_ | _«NIM»_ | Frontend & UI/UX | _«@github»_ |
| _«Name of member 3»_ | _«NIM»_ | Worker, QA & docs | _«@github»_ |
| _«Name of member 4»_ | _«NIM»_ | Report, slides & demo | _«@github»_ |

> Fill in the real names in `tools/report-config.mjs` and re-run the PDF builders (see [`docs/PANDUAN-GRUP-5.md`](docs/PANDUAN-GRUP-5.md)). Record real work in [`docs/CONTRIBUTION_LOG.md`](docs/CONTRIBUTION_LOG.md) — the individual score is based on each member’s commits and answers during Q&A.

**Documentation index**

| Document | Language | What it is for |
| --- | --- | --- |
| [`README.md`](README.md) | English | Project overview (this file) |
| [`docs/architecture.md`](docs/architecture.md) | English | Architecture deep dive, flows, data model, failure handling |
| [`docs/architecture.png`](docs/architecture.png) | — | Architecture diagram (report & slides) |
| [`docs/cloud-mapping.md`](docs/cloud-mapping.md) | English | AWS / GCP / Azure equivalents + cost estimate |
| [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) | English | Deployment runbook + portal checklist |
| [`docs/CONTRIBUTION_LOG.md`](docs/CONTRIBUTION_LOG.md) | English | Contribution log template tied to commits |
| [`docs/DEMO_SCRIPT.md`](docs/DEMO_SCRIPT.md) | English | 15-minute presentation plan (8′ demo · 4′ architecture · 3′ Q&A) |
| [`docs/report/`](docs/report/) | English | Final report PDF (≤ 12 pages) and slides PDF |
| [`docs/PANDUAN-GRUP-5.md`](docs/PANDUAN-GRUP-5.md) | Indonesian | Complete practical guide: local run, Supabase, Upstash, Render, Vercel, domain, demo & troubleshooting |
| [`brand/README.md`](brand/README.md) | English | Logo files, colour palette, typography, usage rules |

**License:** [MIT](LICENSE) — created for the Cloud Computing final project, ILKOM REG-01, Universitas Bina Bangsa Getsempena (December 2026).
