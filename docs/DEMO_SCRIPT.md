# Demo & presentation script — 15 minutes

> **Format from the guide:** 15 minutes per group — **8 min live demo from the real URL** (never
> `localhost`), **4 min architecture & cloud mapping**, **3 min Q&A**. **Every member must speak and
> answer questions.** Use dummy data only. Warm up the services 5 minutes before you start (Render
> Free sleeps after 15 idle minutes).

## Before you join the Zoom (T-10 minutes)

- [ ] Open and refresh **`https://g5.cloud-projects.web.id`**, **`https://api-g5.cloud-projects.web.id/health`**
      and **`https://worker-g5.cloud-projects.web.id/health`** — this wakes both Render services
      (~50 s cold start) and proves they are healthy.
- [ ] Open the **Kitchen Console** `https://g5.cloud-projects.web.id/admin` in a second tab and sign
      in with the staff account so the board is loaded. The staff account must already exist in
      **Supabase Auth** (registered via `/register?role=staff`) **and** its verified email must be in
      `STAFF_EMAILS` on Render; otherwise `/admin` answers “This account isn't kitchen staff yet”.
- [ ] Check the Supabase **Storage** bucket `menu-images` exists and is **public**; the API has
      `SUPABASE_SERVICE_ROLE_KEY` so PNG uploads land in Storage, not on Render's ephemeral disk.
- [ ] Prepare two browser profiles/windows (or one normal + one incognito) so the **student view**
      and the **kitchen view** are visible side by side and live updates can be shown without
      switching tabs.
- [ ] Place one test order so the board is not empty, and keep one sold-out item (*Martabak Mini*)
      ready to toggle.
- [ ] Zoom: share the **browser window**, 100% zoom, notifications off, speaker notes in
      `docs/PANDUAN-GRUP-5.md`.
- [ ] Have the architecture slide/PNG (`docs/architecture.png`), the report and the slides PDF open
      in another window ready to share.

## Role split (adjust names once the team is final)

| Member | Speaks for | Minutes |
| --- | --- | --- |
| Member 1 (lead) | Opening, problem, what Kantin Online does, demo part 1 (order + live tracking) | ~3.5 |
| Member 2 (frontend) | Demo part 2: Kitchen Console — order board, menu, System tab, CSV export | ~2.5 |
| Member 3 (backend/worker) | Architecture: 3 services, Postgres, Redis Streams/Pub-Sub, state machine, failure handling | ~2.5 |
| Member 4 (cloud/docs) | Cloud mapping, cost estimate, CI/CD & Git workflow, contribution log, close | ~2.5 |
| All four | Q&A — each answers at least one question | 3.0 |

> Rule of thumb: **nobody stays silent** — every member must speak during the 12 minutes and answer
> at least one question in Q&A. Rehearse once end-to-end with a timer.

---

## 0. Opening (Member 1, ~45 s)

*“Good morning everyone, we are Group 5 — Kantin Online. Our cloud topic is Containers and
Microservices. At UBBG, canteen queues waste students' lunch break: you queue to ask what's
available, then wait without knowing when the food is ready. Kantin Online lets students pre-order
from their phone and follow the order live — Received, Preparing, Ready — while the kitchen manages
everything from one console. We built it as three separately deployed services on free cloud
tiers: a Next.js storefront on Vercel, an Express API and a Redis Streams worker on Render Docker,
backed by Supabase Postgres and Upstash Redis. Here is the live demo from
`g5.cloud-projects.web.id`.”*

## 1. Live demo (8 minutes) — **always use the real URLs**

### Part A — Student journey (Member 1, ~3.5 min)

1. **Storefront** `https://g5.cloud-projects.web.id` — scroll the hero and menu. Point out the real
   dish photos, search, category chips, badges (*Signature*, *Chef's pick*), prices in Rupiah, and
   that *Martabak Mini* is sold out. Mention it is responsive (optional: show phone-sized window /
   the mobile screenshot).
   - Optional 20 s: open `/register`, create a *Customer* account → `/login` → show the empty
     “My account” page at `/akun`. (Or show it already signed in and explain guest checkout still
     works without an account.)
2. **Add to cart** — add *Mie Aceh Daging* ×2 and *Es Teh Tarik* ×1. Open the cart drawer.
   - Name: `Nadia Rahma` (dummy), order type **Pickup** (or Dine-in), note:
     “Less spicy, extra crackers please”.
   - *“Prices and totals are recomputed on the server from the menu table — the browser cannot
     change the price.”*
3. **Place order** → the ticket shows the pickup code `K5-XXXX`. Copy it.
4. Click **Track my order live** → `/track/K5-XXXX`.
   - Show the stepper (**Received → Preparing → Ready**), the **ETA** and estimated ready time
     appearing shortly after (that is the worker consuming the Redis Stream job and computing
     `max(prep) + 2 × orders ahead`, clamped 5–45 min), the **Live** pill (SSE connection) and the
     timeline.
   - *“The page is connected with Server-Sent Events, with automatic polling as a fallback.”*
   - Optionally open a new tab at `/track`, paste the code in lowercase without `K5-` → shows lookup
     is forgiving.
   - If signed in, open `/akun`: the new order is listed there because the API linked it to the
     account's verified email (`GET /api/orders/mine`).

### Part B — Kitchen Console (Member 2, ~2.5 min)

5. Switch to the `/admin` window already signed in via **Supabase Auth**. Mention the staff gate:
   signed-out visitors see **Staff sign in** with a “Register a staff account first” link; staff
   register at `/register?role=staff`, then an admin adds their verified email to `STAFF_EMAILS`
   (empty list = nobody is staff). Show the **Orders** tab:
   the new order appears automatically in the **New orders** column (the board refreshes itself);
   point out today's KPIs and the ETA chip on the card.
6. Click **Start preparing** on Nadia's order. Switch to the student's tracking tab for a second:
   it has already changed to **“The kitchen is on it”** without a refresh. Back to admin → **Mark
   as ready** → tracking shows **“Ready for pickup!”** with a celebration. → **Complete pickup**.
   - Mention: every transition is validated by a state machine (e.g. Received → Completed would be
     rejected with `409 Conflict`) and written to `order_events` as an audit trail.
   - Optionally show **Cancel** on another order.
7. **Menu** tab: search, toggle *Martabak Mini* **Available** → the storefront menu updates; toggle
   it back to sold out. Then **Add menu item** → upload a PNG photo (e.g. a dish PNG under 5 MB) →
   show the preview and stored URL (Supabase Storage `…/storage/v1/object/public/menu-images/menu/…`)
   → save → the new dish with its photo appears on the storefront. Mention editing price/prep time
   and that the endpoint rejects non-PNG files and files over 5 MB, for staff tokens only.
8. **System** tab:
   - Show the **request pipeline** and health cards for **API, Postgres, Redis and worker**; the
     worker heartbeat and processed/failed counters; every service exposes `/health`.
   - Click **Export CSV** (today) → downloads `kantin-orders-today-<timestamp>.csv`; open it briefly
     or mention it is UTF-8 with WIB timestamps. *“CSV export is one of the two stretch goals.”*
   - Mention the second stretch goal: Telegram alerts — the worker sends each new order to the
     kitchen group (if configured; the `notifications` table records `sent`/`skipped`).

### Part C — One-line local/health check (optional, 15 s)

- *“Health checks are on every service: `/health` on the storefront, the API and the worker.”*
  Briefly show `https://api-g5.cloud-projects.web.id/health` JSON with `database` and `redis`
  checks — **not** localhost.

## 2. Architecture & cloud mapping (4 minutes)

### Member 3 — Architecture (~2.5 min) — share `docs/architecture.png`

- *“Three separately deployed parts — the Group 5 must-have.”*
  1. **Vercel** — Next.js 16 storefront + Kitchen Console (`g5.cloud-projects.web.id`), static
     assets on the edge, `/health` route handler.
  2. **Render Docker — Orders API** (`api-g5…`): Express 5, validates with zod, recomputes prices,
     writes the order + items + event in **one Postgres transaction**, pushes a job to **Upstash
     Redis Streams** `XADD kantin:orders:jobs`, publishes `order.created`, serves REST, SSE and
     staff admin endpoints, exports CSV.
  3. **Render Docker — Kitchen Worker** (`worker-g5…`): consumes the stream with consumer group
     `kitchen-workers`, calculates the ETA, writes the notification (Telegram optional), publishes
     `order.processed` for SSE, refreshes a heartbeat with TTL, and exposes its own `/health`.
- *“Redis is the glue between API and worker:”* Stream with consumer group for jobs + Pub/Sub
  channel for live events + heartbeat + counters.
- **Resilience (name-drop these, they score well):**
  - transactional **outbox sweeper** — if Redis is down at order time, the order stays `pending` in
    Postgres and the worker picks it up after 8 seconds;
  - **`XAUTOCLAIM`** — if a worker crashes mid-job, the unacknowledged entry is reclaimed after 60 s;
  - **overdue sweeper** — orders waiting > 10 min in `received` get flagged;
  - **idempotent processing** — `queue_state = processed` prevents double ETA/notifications;
  - **SSE with polling fallback** for live tracking; `/health` returns `503` with the failing
    dependency on API and worker.
- **Security:** customer and staff accounts use Supabase Auth bearer tokens verified against
  Supabase (`/auth/v1/user`); staff routes additionally require the verified email to be in
  `STAFF_EMAILS` (fail closed when empty); public sign-ups are enabled so customers and staff can
  register themselves; PNG uploads are staff-only, capped at 5 MB and checked for PNG magic bytes
  with a server-only service-role key; CORS allow-list; prices always server-side; RLS on all
  tables; secrets only in dashboard env vars; `.env.example` lists names only; accounts are optional
  and no phone numbers, NIK, real payments or plaintext passwords are stored.

### Member 4 — Cloud mapping, cost & CI/CD (~1.5 min)

- Share the cloud mapping slide/table (`docs/cloud-mapping.md`):
  - Vercel → **AWS Amplify/CloudFront**, **Firebase Hosting/Cloud Run**, **Azure Static Web Apps**.
  - Render Docker services → **ECS Fargate behind ALB**, **Cloud Run**, **Azure Container Apps**.
  - Supabase Postgres → **RDS for PostgreSQL**, **Cloud SQL**, **Azure Database for PostgreSQL**.
  - Upstash Redis Streams/PubSub → **ElastiCache for Redis** (or **SQS/SNS**), **Memorystore + Pub/Sub**,
    **Azure Cache for Redis + Service Bus**.
  - Supabase Auth (customer + staff accounts) → **Cognito**, **Identity Platform**, **Entra
    External ID**; Supabase Storage (public `menu-images` bucket) → **S3 + CloudFront**, **Cloud
    Storage + CDN**, **Blob Storage + Front Door**; secrets → **Secrets Manager**, **Secret
    Manager**, **Key Vault**.
- **Cost:** *“Our actual bill is $0/month — all free tiers, no credit card. On AWS we priced a
  fully native small pilot in us-east-1 at about $103.50/month: two Fargate tasks $18.02, ALB
  $22.27, NAT $33.30, RDS db.t4g.micro $13.98, ElastiCache cache.t4g.micro $11.68, plus secrets, DNS,
  logs and registry. Without NAT it is about $70.20; a hybrid keeping Supabase + Upstash is about
  $44.50. The breakdown and calculator inputs are in `docs/cloud-mapping.md`.”*
- **CI/CD & Git:** monorepo with three independent apps; GitHub Actions on every push/PR to `main`
  runs typecheck, 21 API tests, 6 worker tests, production builds and `docker build` for both images;
  Vercel and Render auto-deploy `main` (Blueprint `render.yaml`); custom domains
  `g5 / api-g5 / worker-g5.cloud-projects.web.id`; contribution log tied to commits
  (`docs/CONTRIBUTION_LOG.md`).
- **Close:** *“Kantin Online removes the canteen queue with a clean three-service microservice
  design, real queueing semantics and a zero-dollar cloud bill. Thank you — we are happy to take
  questions.”*

## 3. Q&A (3 minutes) — likely questions and who answers

| Question | Short answer | Owner |
| --- | --- | --- |
| Why three services instead of one monolith? | Independent deploy/scale: frontend on Vercel CDN, API scales with requests, worker scales with queue depth; matches the Containers & Microservices topic; each has its own `/health` and pipeline | Member 3 |
| What exactly is in Upstash Redis? | Stream `kantin:orders:jobs` + consumer group `kitchen-workers` + pending reclaim; Pub/Sub `kantin:orders:events`; heartbeat key with TTL 45 s; processed/failed counters | Member 3 |
| What happens if Redis is down when an order is placed? | Order is saved in Postgres as `pending`; API still returns 201; worker outbox sweeper processes orders older than 8 s directly | Member 3 |
| What if the worker crashes mid-job? | Entry is not XACKed → stays pending → `XAUTOCLAIM` after 60 s idle reclaims and reprocesses; `queue_state` makes it idempotent | Member 3 |
| How is the ETA calculated? | `clamp(5, 45, max(prep_minutes) + 2 × active orders ahead)`; written by worker, shown via SSE | Member 3 |
| How do you prevent a customer from changing prices? | API ignores client prices and recomputes from `menu_items` inside a transaction; order items store a price snapshot | Member 3 |
| How is the Kitchen Console protected? | Supabase Auth email+password → JWT → `Authorization: Bearer`; API verifies token and checks the verified email against `STAFF_EMAILS` (empty list = nobody staff, fail closed); staff register first, then admin adds the email; RLS on tables | Member 3 / 4 |
| How do registration and login work? | `/register` and `/login` use Supabase Auth in the browser (`signUp` stores name + requested role in metadata); the API verifies the Bearer token via `/auth/v1/user`. In local dev `AUTH_MODE=dev` keeps accounts in API memory with scrypt hashes and opaque tokens. Guest checkout still works. | Member 2 / 3 |
| Where are uploaded dish photos stored? | `POST /api/admin/uploads` (staff Bearer, raw `image/png`, max 5 MB, magic bytes checked) → Supabase Storage public bucket `menu-images` under `menu/<uuid>.png` using a server-only service-role key; local fallback is `UPLOAD_DIR` served at `/uploads`. Seeded dishes are static PNGs in the web app. | Member 1 / 3 |
| What is the CORS policy? | API allows only `https://g5.cloud-projects.web.id` (+ optional `*.vercel.app` previews) | Member 3 |
| Why is the worker a web service? | Render free tier only covers web services and the brief wants `/health` on every service — so the worker container hosts both consumer and tiny health server | Member 3 |
| Render free sleeps — doesn't that break the demo? | Cold start ~50 s; we warm up `/health` before presenting; production would use a paid always-on instance | Member 4 |
| How does live tracking work? | SSE stream from API; API subscribes to Redis Pub/Sub and pushes `order` events; EventSource reconnect + polling fallback | Member 2 or 3 |
| What are the stretch goals? | CSV export of orders (UTF-8 BOM, WIB timestamps) and Telegram alert per new order (optional env vars; `notifications` audit row) | Member 2 or 4 |
| How does auto-deploy work? | Push to `main` → GitHub Actions CI (typecheck, tests, builds, docker build) + Vercel (root `apps/web`) + Render Blueprint (Docker, root `apps/api` and `apps/worker`) auto-deploy | Member 4 |
| How much does it cost on AWS/GCP/Azure? | $0 actual (free tiers). AWS-native ≈ $103.50/month us-east-1 (or $70.20 without NAT, $44.50 hybrid). GCP/Azure same order of magnitude; see `docs/cloud-mapping.md` | Member 4 |
| Where are the secrets? | Only Render/Vercel env vars; repo has `.env.example` with names only; `.env*` git-ignored | Member 4 |
| Is any real personal data stored? | Demo data only — dummy names; accounts (optional) store a display name and email in Supabase Auth, passwords are hashed by Supabase (never in our database); no phone/NIK/payment data | Member 2 or 4 |
| What would you improve next? | Rate limiting, granular staff roles (admin vs kitchen), paid always-on instances/backups, image re-encoding/scanning, queue adapter to SQS/Pub/Sub, observability dashboards | Member 4 |
