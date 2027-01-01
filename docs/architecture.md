# Architecture deep dive — Kantin Online (Group 5)

![Kantin Online cloud architecture](architecture.png)

*The diagram above (`docs/architecture.png`, editable source in `tools/diagrams/architecture.html`)
is the canonical picture for the report and slides. This document explains every box, arrow and
failure mode behind it.*

---

## 1. Design goals

| Goal | How the architecture achieves it |
| --- | --- |
| **Three separately deployed parts** (G5 must-have) | `apps/web` (Vercel), `apps/api` (Render Docker), `apps/worker` (Render Docker) — three independent build pipelines, each with its own `package.json`, `Dockerfile` or Vercel project, and `/health` endpoint |
| **Upstash Redis as the queue between them** | Redis Streams (`kantin:orders:jobs`) with consumer group `kitchen-workers`; Redis Pub/Sub (`kantin:orders:events`) fans order events out to SSE connections |
| **Order status Received → Preparing → Ready** | Explicit state machine enforced server-side, audit trail in `order_events`, live updates on `/track/[code]` and the Kitchen Console |
| **Free-tier only, no credit card** | Vercel Hobby, Render Free (2 web services), Supabase Free, Upstash Free |
| **Resilience without a paid broker** | Transactional-outbox sweeper in Postgres if Redis is temporarily down; `XAUTOCLAIM` pending reclaim if a worker crashes; idempotent processing via `queue_state` |
| **Security by default** | Customer and staff accounts via Supabase Auth bearer tokens; staff are limited by a fail-closed `STAFF_EMAILS` allow-list; PNG uploads are staff-only, size-capped and magic-byte checked; CORS allow-list; server-side price recomputation; RLS with no anonymous policies on order data; secrets only in env vars |
| **Demo-friendly** | Zero-setup local demo (`npm run demo:api`) with in-memory adapters + an in-process worker; production adapters are selected by configuration (`DATABASE_URL` / `REDIS_URL`) |

---

## 2. System context (C4 level 1)

```mermaid
flowchart LR
    student([Student / customer<br/>mobile / desktop browser])
    staff([Kitchen staff<br/>Kitchen Console])
    lecturer([Lecturer / demo audience])
    tg[[Telegram Bot API<br/>optional stretch goal]]

    subgraph klaud["Klaud Platform — cloud-projects.web.id"]
        web["Storefront + Accounts + Kitchen Console<br/>Next.js 16 · Vercel Hobby<br/>g5.cloud-projects.web.id"]
        api["Orders API<br/>Express 5 · Render Docker<br/>api-g5.cloud-projects.web.id"]
        worker["Kitchen Worker<br/>Redis Streams consumer · Render Docker<br/>worker-g5.cloud-projects.web.id"]
        db[("Supabase Postgres<br/>managed, TLS")]
        auth["Supabase Auth<br/>customer + staff accounts"]
        storage["Supabase Storage<br/>public menu-images bucket"]
        redis[("Upstash Redis<br/>Streams + Pub/Sub, TLS")]
    end

    student -->|HTTPS: browse, register/login, order, track| web
    staff -->|HTTPS: staff register → sign in| web
    lecturer -->|HTTPS /health on every service| web
    web -->|"REST + SSE (CORS allow-list, optional Bearer)"| api
    web -->|"signUp / signIn (anon key)"| auth
    api -->|"verify Bearer via /auth/v1/user"| auth
    api -->|"SQL over TLS (session pooler)"| db
    api -->|"XADD job · PUBLISH event"| redis
    api -->|"upload PNG (service-role key)"| storage
    redis -->|"XREADGROUP kitchen-workers"| worker
    worker -->|"UPDATE order / INSERT events, notifications"| db
    worker -->|"Telegram sendMessage (if configured)"| tg
    worker -->|"PUBLISH processed event"| redis
```

**Trust boundaries**

- The browser only ever talks to the **public API** (`NEXT_PUBLIC_API_URL`) and **Supabase Auth**
  directly. It never receives DB or Redis credentials and never receives the Supabase **service-role**
  key. The Supabase **anon** key is public by design; RLS is enabled on every table, and the only
  anonymous policies are **read-only** on `categories` and `menu_items`. Orders, order items, events
  and notifications have **no** anonymous policies, so the anon key cannot read or write them — the
  API and worker use the Postgres connection string instead.
- **Accounts** live in Supabase Auth. The browser registers/signs in (email + password) and sends the
  access token as `Authorization: Bearer …`. The API verifies it with `GET /auth/v1/user`; a signed-in
  customer can attach orders to their account and read `/api/orders/mine`, while staff routes also
  require the verified email to be listed in `STAFF_EMAILS` (empty list = nobody is staff).
- The API and worker share **one env group** (`kantin-shared-g5`) on Render for `DATABASE_URL`,
  `DATABASE_SSL` and `REDIS_URL`. Only the API holds `SUPABASE_ANON_KEY`,
  `SUPABASE_SERVICE_ROLE_KEY` and `STAFF_EMAILS`; the worker does not need auth or storage.
- **Uploaded dish photos** go through `POST /api/admin/uploads` (staff Bearer, `image/png`, max 5 MB,
  PNG magic bytes). The API writes them to the public Supabase Storage bucket `menu-images` with the
  server-only service-role key (or to `UPLOAD_DIR` with a warning when that key is absent, e.g. the
  local demo). The browser never uploads directly to Storage.
- Telegram is an external, optional egress. If credentials are absent, the worker records a
  `skipped` notification and moves on.

---

## 3. Container view (C4 level 2)

```mermaid
flowchart TB
    subgraph browser["Browser"]
        ui["Storefront / · /register · /login · /akun<br/>/track · /track/[code]"]
        admin["Kitchen Console /admin<br/>Orders · Menu · System"]
    end

    subgraph vercel["Vercel Hobby — apps/web"]
        next["Next.js App Router<br/>SSR · /health route handler"]
        supaauth["Supabase Auth client<br/>(signUp / signIn → access token)"]
    end

    subgraph render["Render Free (Singapore) — Docker"]
        api["kantin-api-g5 :8080<br/>Express 5<br/>zod validation · OrderService<br/>auth · uploads · SSE · CSV export"]
        worker["kantin-worker-g5 :8081<br/>Stream consumer loop<br/>Sweepers · /health server"]
    end

    subgraph data["Managed data services (TLS)"]
        pg[("Supabase Postgres<br/>categories · menu_items<br/>orders · order_items<br/>order_events · notifications")]
        auth["Supabase Auth<br/>registered customer + staff accounts"]
        bucket[("Supabase Storage<br/>public bucket menu-images")]
        up[("Upstash Redis<br/>kantin:orders:jobs (stream)<br/>kantin:orders:events (pub/sub)<br/>heartbeat + counters")]
    end

    ui -->|REST JSON / EventSource SSE| api
    admin --> supaauth
    ui --> supaauth
    supaauth -->|Bearer access_token| api
    supaauth -->|email + password| auth
    api -->|"GET /auth/v1/user"| auth
    next -->|proxy /api calls by browser| api
    api -->|"pg Pool"| pg
    api -->|"ioredis"| up
    api -->|"service-role upload PNG"| bucket
    up -->|"XREADGROUP · XAUTOCLAIM"| worker
    worker -->|"pg Pool"| pg
    worker -->|"PUBLISH · XACK · SET EX · INCR"| up
```

### Responsibilities of each service

| Service | Owns | Does **not** do |
| --- | --- | --- |
| **Web** (`apps/web`) | UI/UX, routing, cart state (localStorage), SSE client with polling fallback, CSV download trigger, `/register` + `/login` + `/akun`, Supabase Auth sign-in, `/health` | Never touches Postgres or Redis; never computes authoritative prices; never holds the service-role key |
| **API** (`apps/api`) | Public REST, SSE endpoint, admin endpoints, validation, price recomputation from DB, order creation transaction, state-machine enforcement, enqueue + event publishing, CSV export, queue/worker status, auth verification, customer order history, PNG uploads to Storage | Does not compute the ETA or send notifications — that is the worker's job |
| **Worker** (`apps/worker`) | Consumes the Redis Stream, computes ETA, writes notifications (Telegram optional), publishes processed events, outbox/overdue sweepers, `XAUTOCLAIM` reclaim, heartbeat + counters, own HTTP `/health` | Never serves public traffic; never transitions status to `preparing`/`ready` — staff do that |
| **Postgres** | Source of truth for menu, orders, audit events, notifications | — |
| **Redis** | Transport: job stream, pub/sub events, heartbeat and counters. Not a source of truth | — |

---

## 4. The main journey — placing and tracking an order

```mermaid
sequenceDiagram
    autonumber
    actor S as Student (browser)
    participant W as Web · Vercel
    participant A as API · Render
    participant DB as Supabase Postgres
    participant R as Upstash Redis
    participant K as Worker · Render
    actor C as Kitchen staff

    Note over S,W: Optional: /register + /login (Supabase Auth) → order history at /akun
    S->>W: Add dishes, enter name, choose Pickup / Dine-in
    W->>A: POST /api/orders {customerName, orderType, note, items[]} (+ optional Bearer)
    A->>A: zod validate · optional token → verified email · load menu_items · recompute unit prices & total
    A->>DB: BEGIN · INSERT orders (status=received, queue_state=pending, customer_email?) · INSERT order_items (price + image snapshot) · INSERT order_events (actor=customer) · COMMIT
    A->>R: XADD kantin:orders:jobs * {orderId, orderCode, enqueuedAt}
    A->>R: PUBLISH kantin:orders:events order.created
    A-->>W: 201 { order: { orderCode: "K5-XXXX", ... } }
    W-->>S: Pickup ticket + link to /track/K5-XXXX

    K->>R: XREADGROUP GROUP kitchen-workers BLOCK 5000 STREAMS kantin:orders:jobs >
    R-->>K: job {orderId, orderCode}
    K->>DB: load order + items · count active orders ahead · compute ETA = clamp(5, 45, maxPrep + 2 × ahead)
    K->>DB: UPDATE orders SET eta_minutes, estimated_ready_at, queue_state=processed · INSERT order_events (actor=worker) · INSERT notifications (sent / skipped / failed)
    K-->>C: Telegram alert (optional)
    K->>R: XACK · PUBLISH order.processed · SET heartbeat EX 45 · INCR processed
    K->>R: (if processing failed) INCR failed, leave entry for XAUTOCLAIM retry

    S->>W: Opens /track/K5-XXXX
    W->>A: GET /api/orders/K5-XXXX/stream (EventSource)
    A->>A: send "snapshot" event (current public order)
    A->>R: SUBSCRIBE kantin:orders:events
    R-->>A: order.processed / order.updated
    A-->>W: SSE event "order" → ETA, status, timeline update live
    Note over A,W: If EventSource fails, the page polls GET /api/orders/K5-XXXX every few seconds

    Note over C,W: Staff register once at /register?role=staff → admin adds verified e-mail to STAFF_EMAILS
    C->>W: Sign in at /admin (Supabase Auth e-mail + password)
    W->>A: PATCH /api/admin/orders/K5-XXXX/status {status:"preparing"} · Authorization: Bearer <access_token>
    A->>A: verify token (Supabase /auth/v1/user) · require email ∈ STAFF_EMAILS · check allowed transition
    A->>DB: UPDATE status · INSERT order_events (actor=staff email)
    A->>R: PUBLISH order.updated
    A-->>W: 200 { order }
    R-->>A: subscription receives order.updated
    A-->>W: SSE event "order" → tracking page moves to Preparing
    C->>W: Mark as ready
    W->>A: PATCH status {status:"ready"}
    A->>DB: UPDATE · INSERT event
    A->>R: PUBLISH order.updated
    A-->>W: SSE → tracking page celebrates "Ready for pickup!"
    C->>W: Complete pickup
    W->>A: PATCH status {status:"completed"}
```

### Public vs private views of an order

- **Public** (`GET /api/orders/:code`, SSE): the order as a customer holding the pickup code sees
  it — `customerName`, `orderType`, `note`, `status`, totals, ETA, estimated ready time, queue
  state, flag, items with price and image snapshots, and the event timeline. Notification rows,
  `customerEmail` and admin aggregates are never included. Possession of the 4-character code is the
  access capability — there is no public listing of orders, and codes are single-use random values.
- **Account** (`GET /api/orders/mine`, Bearer): only the signed-in user's own orders, matched by the
  verified e-mail stored as `orders.customer_email`; CSV export also omits e-mail addresses.
- **Admin** (`/api/admin/*`): full board data, customer names, notes, flags, queue state, KPIs,
  history and CSV export.

---

## 5. Kitchen workflow & state machine

```mermaid
stateDiagram-v2
    [*] --> received: Customer places order
    received --> preparing: Staff "Start preparing"
    received --> cancelled: Staff cancel
    preparing --> ready: Staff "Mark as ready"
    preparing --> cancelled: Staff cancel
    ready --> completed: Staff "Complete pickup"
    completed --> [*]
    cancelled --> [*]
```

| Transition | Trigger | Audit actor | Side effects |
| --- | --- | --- | --- |
| *(new)* → `received` | `POST /api/orders` | `customer` | `orders` + `order_items` + `order_events` in one transaction; Redis `XADD`; `order.created` published |
| `received` → `preparing` | Staff action | `kitchen` | `PATCH /api/admin/orders/:code/status` → event row + `order.updated` |
| `preparing` → `ready` | Staff “Mark as ready” | `kitchen` | Event row + live SSE update + celebration on tracking page |
| `ready` → `completed` | Staff “Complete pickup” | `kitchen` | Event row; order leaves the active board into history |
| `received` / `preparing` → `cancelled` | Staff cancel (optional note) | `kitchen` | Event row; frees queue position for later orders |
| anything else | — | — | **`409 Conflict` `invalid_transition`** — no row changes |

The transition table lives in `apps/api/src/lib/status.ts` and is enforced inside
`OrderService.updateStatus()` before any write, so the UI cannot bypass it. The worker never moves
an order to `preparing`/`ready`; it only enriches the order (`eta_minutes`,
`estimated_ready_at`, `queue_state`) and sends notifications.

### ETA formula

```text
etaMinutes = clamp(5, 45, max(prep_time_minutes of ordered items) + 2 × ordersAhead)
estimated_ready_at = processed_at + etaMinutes minutes
```

- `ordersAhead` = active orders (`received` or `preparing`) created **before** this order.
- `maxPrep` reflects the slowest dish in the basket (each menu item stores `prep_time_minutes`).
- The `+2 × ahead` term models limited kitchen parallelism: every earlier active order adds two
  minutes of waiting. The clamp keeps promises realistic (never under 5 or over 45 minutes).
- Units are tested in `apps/worker/src/__tests__` (ETA boundary cases, ahead count, clamping).

---

## 6. Data model

```mermaid
erDiagram
    CATEGORIES ||--o{ MENU_ITEMS : groups
    ORDERS ||--|{ ORDER_ITEMS : contains
    ORDERS ||--o{ ORDER_EVENTS : audit
    ORDERS ||--o{ NOTIFICATIONS : notifies
    MENU_ITEMS ||--o{ ORDER_ITEMS : "snapshot of"

    CATEGORIES {
        uuid id PK
        text slug UK
        text name
        int sort_order
    }
    MENU_ITEMS {
        uuid id PK
        uuid category_id FK
        text name
        text description
        int price "whole IDR"
        int prep_minutes
        text image_url "real dish PNG or Storage URL"
        text badge
        boolean is_available
        boolean is_featured
        timestamptz created_at
        timestamptz updated_at
    }
    ORDERS {
        uuid id PK
        text order_code UK "K5-XXXX"
        text customer_name
        text customer_email "nullable · signed-in account"
        text order_type "pickup | dine_in"
        text note
        text status "received | preparing | ready | completed | cancelled"
        int subtotal
        int total
        int eta_minutes
        timestamptz estimated_ready_at
        text queue_state "pending | queued | processed | failed"
        boolean is_flagged
        timestamptz preparing_at
        timestamptz ready_at
        timestamptz completed_at
        timestamptz cancelled_at
        timestamptz created_at
        timestamptz updated_at
    }
    ORDER_ITEMS {
        uuid id PK
        uuid order_id FK
        uuid menu_item_id FK
        text name "snapshot"
        text image_url "snapshot"
        int unit_price
        int quantity
        int line_total
        text note
    }
    ORDER_EVENTS {
        bigserial id PK
        uuid order_id FK
        text from_status
        text to_status
        text actor "customer | worker | kitchen | system"
        text note
        timestamptz created_at
    }
    NOTIFICATIONS {
        bigserial id PK
        uuid order_id FK
        text channel "telegram | log"
        text status "sent | skipped | failed"
        text detail
        timestamptz created_at
    }
```

Key schema decisions (see `supabase/migrations/0001_init.sql`):

- **Price + image snapshot** on `order_items` (`name`, `image_url`, `unit_price`, `line_total`) so
  later menu edits never rewrite history.
- **Whole-rupiah integers** for money (`integer`), avoiding floating-point rounding.
- **`order_code`** has a `UNIQUE` constraint and a format check for `K5-XXXX`; generation retries on
  collision using a 32-character unambiguous alphabet (no `0/O`, `1/I`).
- **Check constraints** on `status`, `order_type`, `queue_state`, quantities and prices.
- **`customer_email`** on `orders` is nullable (guest checkout keeps working); it is set only from a
  verified Bearer token on `POST /api/orders` and never exposes passwords — credentials live in
  Supabase Auth.
- **Eight indexes** cover the hot paths: `menu_items(category_id)`, `orders(status)`,
  `orders(created_at desc)`, `orders(queue_state)`, `orders(customer_email)`,
  `order_items(order_id)`, `order_events(order_id, created_at)`, `notifications(order_id)`.
- **`updated_at` columns** on `menu_items` and `orders` are set explicitly by the API on every update.
- **RLS enabled on all six tables**: anonymous read-only policies on `categories` and `menu_items`;
  `orders`, `order_items`, `order_events`, `notifications` have RLS enabled and **no** policies, so
  only the API/worker Postgres role (via `DATABASE_URL`) can access them.
- **Dish photos** are plain URLs in `image_url`: seeded dishes use static `/menu/<slug>.png` files
  in the web app, admin uploads use the public Supabase Storage object URL
  (`/storage/v1/object/public/menu-images/menu/<uuid>.png`) or `/uploads/<uuid>.png` in the local
  fallback.

### Redis key map

| Key / channel | Type | Written by | Read by | Notes |
| --- | --- | --- | --- | --- |
| `kantin:orders:jobs` | Stream | API `XADD` (on order creation), worker outbox sweeper (re-enqueue fallback) | Worker `XREADGROUP` | One entry per order job: `orderId`, `orderCode`, `enqueuedAt` |
| `kitchen-workers` | Consumer group on the stream | Worker `XGROUP CREATE … MKSTREAM` | Worker | At-least-once; pending entries reclaimed with `XAUTOCLAIM` after `PENDING_IDLE_MS` (60 s) |
| `kantin:orders:events` | Pub/Sub channel | API, Worker | API subscriber (per SSE connection) | `{type, orderCode, status, at}` — drives live tracking and the admin board |
| `kantin:worker:heartbeat` | String with TTL 45 s | Worker `SET EX` every 15 s | API `/api/admin/queue`, worker status card | Stale/missing heartbeat = worker down |
| `kantin:worker:processed` | Counter | Worker `INCR` | API System tab | Lifetime processed jobs |
| `kantin:worker:failed` | Counter | Worker `INCR` after final failure | API System tab | Lifetime failed jobs |

---

## 7. Reliability & failure modes

| Failure | What happens | Recovery |
| --- | --- | --- |
| **Redis is down when an order is placed** | Order is committed to Postgres with `queue_state = pending`; `XADD` fails and is logged as a warning; the API still returns `201` so the customer is not blocked | The worker's **outbox sweeper** (every 10 s, `OUTBOX_DELAY_SECONDS=8`) finds `pending` orders older than 8 s, processes them directly (re-enqueue + complete) |
| **Worker is down / asleep** | Orders stay `received` with no ETA; the staff can still move them through the board; the System tab shows a stale heartbeat and `503` on worker `/health` | Render restarts the service or it wakes on request; pending stream entries are consumed or reclaimed on start |
| **Worker crashes mid-job** | Stream entry stays in the consumer group's Pending Entries List (not `XACK`ed) | On restart/another worker, **`XAUTOCLAIM`** takes entries idle longer than 60 s and processes them |
| **Job processing throws** | Worker logs the error, increments `kantin:worker:failed` and does **not** `XACK` the entry, so it stays pending for retry (a partly processed order may already be marked processed and is skipped on retry) | Fix the root cause (e.g. database outage) and the next `XAUTOCLAIM` retry handles it; orders are never lost because Postgres is the source of truth |
| **Duplicate delivery** | Worker checks `queue_state`; already-processed orders are acknowledged and skipped | Idempotent — ETA/notifications are not duplicated |
| **Order waits too long in `received`** | Overdue sweeper (every 30 s) flags orders older than `OVERDUE_MINUTES=10` with `is_flagged = true` and appends an audit event | Staff sees the “overdue” chip on the board and can prioritise or cancel |
| **SSE connection drops** | Tracking page shows “Reconnecting…”, EventSource auto-retries; if SSE is unavailable the page **polls** `GET /api/orders/:code` | Automatic; heartbeat comments keep proxies from timing out the stream |
| **API can't reach Supabase or Redis** | `/health` returns `503` with per-dependency `checks` (`ok:false`, error message, latency) | Render marks the deploy unhealthy; System tab shows which dependency is failing; fix env or wait for Supabase to resume |
| **Supabase free project paused (inactivity)** | Database calls fail; API `/health` → `503` | Restore the project in Supabase dashboard; open the app weekly to prevent pausing |
| **Render free instance asleep** | First request waits ~50 s for cold start; Vercel shows loading states, then succeeds | Warm up API and worker `/health` before the demo |
| **Staff token expires** | Admin API returns `401`; the console signs out and asks to sign in again | Sign in again via Supabase Auth |
| **Vercel preview origin calls API** | Allowed only when `ALLOW_VERCEL_PREVIEWS=true` (`*.vercel.app`); any other origin gets a CORS rejection | Add the origin to `CORS_ORIGINS` explicitly |
| **Telegram API fails or is unconfigured** | Notification row `failed` or `skipped`; order processing still succeeds | Check token/chat id; leaves audit trail in `notifications` |

---

## 8. Security model

| Area | Control |
| --- | --- |
| **Accounts** | Supabase Auth e-mail + password → JWT access token sent as `Authorization: Bearer …`; API verifies with `GET {SUPABASE_URL}/auth/v1/user` (`apikey: anon`, `Authorization: Bearer <token>`). Public sign-ups are **enabled** so customers and staff can self-register on `/register`; staff choose the *Kitchen staff* role option there. |
| **Staff authorisation** | Staff routes require **both** a valid token and a verified e-mail listed in `STAFF_EMAILS` (comma-separated, case-insensitive). The list is **fail closed**: when it is empty, nobody is staff (`403`). Staff register first, then an admin adds their e-mail to the Render env var. |
| **Customer authorisation** | Signed-in customers can attach orders to their account (`POST /api/orders` with Bearer) and list only their own orders (`GET /api/orders/mine`); the pickup code remains sufficient for public tracking. |
| **Local demo mode** | `AUTH_MODE=dev` keeps accounts in API memory (scrypt-hashed passwords, opaque random tokens created via `/register` or `POST /api/auth/register`; role *Kitchen staff* grants staff access until the API restarts; `/api/auth/register` and `/api/auth/login` return `400 use_supabase_auth` in Supabase mode). It is never used in production — `render.yaml` pins `AUTH_MODE=supabase`. |
| **Authorisation** | Every `/api/admin/*` route runs the `requireStaff` middleware; public routes only expose the menu, status, pickup-code lookup and order creation; `/api/orders/mine` and `/api/auth/me` require a user token |
| **Input validation** | `zod` schemas for order creation, status changes, menu items, query parameters; unknown fields rejected; string length limits on names/notes/passwords |
| **File uploads** | `POST /api/admin/uploads` is staff-only; raw body `Content-Type: image/png`, max **5 MB**, PNG magic bytes (`89 50 4E 47 0D 0A 1A 0A`) verified server-side; generated UUID filename under `menu/`; the `service_role` key is used only server-side to write to the public `menu-images` bucket; browsers never upload directly to Storage |
| **Price integrity** | Server loads menu rows, ignores client prices, checks availability, recomputes line totals and total inside the transaction |
| **Order codes** | 4 characters from a 32-symbol alphabet (~1M combinations per prefix, single-use, regenerated on collision); lookup needs the exact code; rate-limiting can be added at the edge if needed |
| **CORS** | Explicit origin allow-list (`CORS_ORIGINS`), preview wildcard optional; `Content-Disposition` exposed so the browser can read the CSV filename |
| **Secrets** | Only in Render/Vercel env vars (and local ignored `.env`); `.env.example` files list names only; `.gitignore` blocks `.env*`; the Supabase anon key is the only browser-visible credential and RLS denies anonymous table access; `SUPABASE_SERVICE_ROLE_KEY` and `DATABASE_URL` never reach the browser |
| **Transport** | HTTPS everywhere; TLS to Postgres (`DATABASE_SSL=true`) and Redis (`rediss://`) |
| **Data minimisation** | Accounts are optional (guest checkout still works); the database stores a display name, e-mail and order history only — no phone numbers, NIK, real payments or plaintext passwords; dummy customer names in demos |
| **Logging** | Structured JSON logs; tokens, passwords and full connection strings are never logged |

**What we would add for a real campus deployment:** rate limiting on `POST /api/orders`, login and
upload endpoints (Upstash Ratelimit or Vercel WAF), CAPTCHA/bot protection, finer-grained staff
roles (admin vs kitchen), SSE token scoping, image re-encoding/virus scanning before Storage,
audit retention policies, automated backups (Supabase Pro), and monitoring alerts.

---

## 9. Observability & operations

| Signal | Where to see it |
| --- | --- |
| `GET /health` on web, API, worker | JSON with `status`, `service`, `version`, `uptimeSeconds`, timestamp; API and worker include dependency `checks` with latency (`database`, `redis`), worker adds `worker.running`, consumer name, heartbeat age |
| Worker heartbeat | `kantin:worker:heartbeat` (TTL 45 s) — System tab shows “alive X s ago” |
| Job counters | `kantin:worker:processed`, `kantin:worker:failed` — System tab |
| Queue depth & consumers | `GET /api/admin/queue` → stream length, pending count, consumer info |
| Request pipeline | System tab shows the live request path (Browser → Vercel → API → Postgres / Redis → Worker) with health status per hop |
| Structured logs | Render Logs (API, worker), Vercel Runtime Logs (web); JSON with level, time, service, msg and request fields |
| Audit trail | `order_events` (every status change with actor + timestamps), `notifications` (Telegram outcome) |
| CSV export | `GET /api/admin/orders/export.csv?range=today\|7d\|all` — UTF-8 BOM, WIB timestamps, filename `kantin-orders-<range>-<YYYYMMDDHHmm>.csv` |

**Health endpoint summary**

| Service | URL | `200` when | `503` when |
| --- | --- | --- | --- |
| Web | `https://g5.cloud-projects.web.id/health` | Next.js route handler is serving | — |
| API | `https://api-g5.cloud-projects.web.id/health` | Postgres `SELECT 1` and Redis `PING` succeed | either dependency fails |
| Worker | `https://worker-g5.cloud-projects.web.id/health` | DB + Redis checks succeed **and** the consumer loop is running | dependency down or consumer stopped |

---

## 10. Scalability path

Kantin Online easily serves a single canteen on free tiers (hundreds of orders/day). If it grew
to a campus-wide service:

1. **API**: stateless Express containers → scale horizontally behind Render/ALB. SSE fan-out works
   across instances because every instance subscribes to the same Redis Pub/Sub channel.
2. **Worker**: multiple consumers in the same `kitchen-workers` group share the stream; the
   heartbeat/counters are aggregate signals; `XAUTOCLAIM` redistributes crashed consumers' work.
   (For strict single-writer sweepers, add a Redis lock—cheap to do with `SET NX PX`.)
3. **Database**: add read replicas / connection pooler; partition `orders` by month if history
   grows; archive old orders to object storage.
4. **Frontend**: static menu/hero are already prerendered/edge-cached; tracking/admin are dynamic.
5. **Queue at cloud scale**: replace the `OrderQueue` adapter with SQS/Pub/Sub (see
   `docs/cloud-mapping.md`); the domain service depends on the interface, not Redis specifics.

---

## 11. Code map (where to look in the repo)

| Concern | File |
| --- | --- |
| API routes (public, SSE, admin) | `apps/api/src/app.ts` |
| Pricing, order creation, state machine, CSV | `apps/api/src/services/orderService.ts`, `apps/api/src/lib/{status,dto,csv,validate}.ts` |
| Auth (Supabase / dev in-memory accounts) | `apps/api/src/auth/authService.ts` |
| PNG uploads (Supabase Storage / local fallback) | `apps/api/src/storage/uploads.ts` |
| Postgres adapter & SQL | `apps/api/src/repositories/postgres.ts` |
| Redis Streams + Pub/Sub adapter | `apps/api/src/queue/redis.ts` |
| In-memory demo stack | `apps/api/src/demo/*`, `apps/api/src/demo.ts` |
| Worker consumer, sweepers, heartbeat | `apps/worker/src/worker.ts` |
| ETA + Telegram notification | `apps/worker/src/processor.ts` |
| Worker HTTP `/health` | `apps/worker/src/health.ts` |
| Web pages & components (`/`, `/track`, `/admin`, `/register`, `/login`, `/akun`, `/health`) | `apps/web/app/**`, `apps/web/components/**` (incl. `components/auth/**`) |
| API client, Supabase browser client, image URL resolver | `apps/web/lib/api.ts`, `apps/web/lib/supabase.ts`, `apps/web/lib/images.ts` |
| SSE & polling fallback | `apps/web/components/TrackClient.tsx`, `components/admin/AdminClient.tsx` |
| Schema & seed | `supabase/migrations/0001_init.sql`, `supabase/seed.sql` |
| Architecture diagram source | `tools/diagrams/architecture.html`, rendered by `tools/render-architecture.mjs` |
