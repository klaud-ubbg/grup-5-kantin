# Deployment runbook — Kantin Online (Group 5)

> **Panduan berbahasa Indonesia untuk tim:** lihat [`docs/PANDUAN-GRUP-5.md`](PANDUAN-GRUP-5.md)
> (cara menjalankan di localhost, langkah Supabase/Upstash/Render/Vercel, domain, demo, dan solusi masalah).

This is the complete, repeatable procedure that turns the repository into the live system at
`https://g5.cloud-projects.web.id`. Everything runs on **free plans only** and every account is
created with **“Continue with GitHub”** — no credit card is required.

| Piece | Platform | Plan | Live address | Root directory |
| --- | --- | --- | --- | --- |
| Storefront + Kitchen Console (`apps/web`) | Vercel | Hobby (free) | `https://g5.cloud-projects.web.id` | `apps/web` |
| Orders API (`apps/api`) | Render — Web Service, Docker | Free | `https://api-g5.cloud-projects.web.id` *(onrender: `kantin-api-g5.onrender.com`)* | `apps/api` |
| Kitchen Worker (`apps/worker`) | Render — Web Service, Docker | Free | `https://worker-g5.cloud-projects.web.id` *(onrender: `kantin-worker-g5.onrender.com`)* | `apps/worker` |
| PostgreSQL + Auth | Supabase | Free | private (TLS) | — |
| Uploaded dish photos | Supabase Storage | Free · 1 GB | public bucket `menu-images` | — |
| Redis Streams + Pub/Sub | Upstash Redis | Free | private (`rediss://`) | — |
| Source, CI, registry | GitHub · `klaud-ubbg` | Free | `https://github.com/klaud-ubbg/grup-5-kantin-online` | — |

> **Names:** every helper service follows the guide's `name-gN` pattern: `api-g5` → Render
> `kantin-api-g5`, worker → `kantin-worker-g5`, storefront → Vercel project `kantin-web-g5`.

---

## 0. Before you start

- [ ] GitHub account accepted the invitation to the **`klaud-ubbg`** organisation (Write access). The
      team leader owns/creates the repository **`grup-5-kantin-online`** (or whatever name the
      lecturer created — everywhere below we assume `grup-5-kantin-online`).
- [ ] Code pushed to the **`main`** branch.
- [ ] Accounts (all “Continue with GitHub”, no credit card): **Render**, **Vercel**, **Supabase**,
      **Upstash**, and the course portal **cloud-projects.web.id**.
- [ ] One person is the “cloud admin” at a time for the dashboards; never paste a secret into Git,
      chat, or screenshots.

Secrets used in this runbook come from two places only:

| Secret / value | Where it comes from | Used as |
| --- | --- | --- |
| `DATABASE_URL` | Supabase → Connect → **Session pooler** URI | API + Worker |
| `REDIS_URL` | Upstash → database → **ioredis / TLS URL** (`rediss://…`) | API + Worker |
| `SUPABASE_URL`, `SUPABASE_ANON_KEY` | Supabase → Project Settings → API | API + Web (public anon key only) |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase → Project Settings → API → `service_role` key (**server-only**) | API (PNG uploads to Storage) |
| `SUPABASE_STORAGE_BUCKET` | Bucket name, default `menu-images` | API |
| `STAFF_EMAILS` | Verified emails of kitchen staff accounts (empty = **nobody** is staff) | API |
| `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` *(optional)* | @BotFather / kitchen group | Worker |

The repository's `.env.example` files list every variable name; they contain no real values.

---

## 1. Database — Supabase Postgres

1. Go to <https://supabase.com> → **New project**.
   - Name: `kantin-online-g5` · Database password: generate and save it in a password manager.
   - Region: **Southeast Asia (Singapore)** — closest low-latency region to Indonesia and to Render
     Singapore.
   - Plan: **Free** (no card).
2. Wait until the project finishes provisioning (~1 minute).
3. Open **SQL Editor → New query** and run the two SQL files **in order**:
   1. paste the entire contents of [`supabase/migrations/0001_init.sql`](../supabase/migrations/0001_init.sql) → **Run**;
   2. paste the entire contents of [`supabase/seed.sql`](../supabase/seed.sql) → **Run**.
   - This creates `categories`, `menu_items`, `orders`, `order_items`, `order_events`,
     `notifications`, the indexes and seeds **4 categories + 19 menu
     items** (Martabak Mini starts *sold out* so the availability toggle can be demonstrated).
4. **Auth for customers and staff** — keep **Authentication → Providers → Email** →
   *Allow new users to sign up* **enabled**, because `/register` lets customers and kitchen staff
   create their own accounts. Staff register on `/register?role=staff` first; their account is
   **not** staff yet. After they confirm their email (email confirmation is optional; if enabled,
   the register page asks them to check their inbox), copy the verified email into `STAFF_EMAILS`
   on the API service (step 3.5).
   - Prefer manual confirmation? You can also add a user in **Authentication → Users → Add user**
     with *Auto Confirm User* ticked, then still add that email to `STAFF_EMAILS`.
   - The API grants staff access **only** when the verified token email is listed in
     `STAFF_EMAILS`; an empty list means nobody is staff (fail closed).
5. Create the **Storage bucket** for admin PNG uploads:
   - **Storage → New bucket** → name `menu-images`, tick **Public bucket** → **Create**.
   - No further policies are needed: the browser never uploads directly; the API uses the
     server-only `service_role` key. Uploaded files live under `menu/<uuid>.png` and are served at
     `https://<project-ref>.supabase.co/storage/v1/object/public/menu-images/menu/<uuid>.png`.
   - The 19 seeded dish photos are served from the web app itself (`apps/web/public/menu/`), so the
     bucket can start empty.
6. Copy the project values from **Project Settings → API**:
   - `SUPABASE_URL` — `https://<project-ref>.supabase.co`
   - `SUPABASE_ANON_KEY` — the `anon` `public` key (safe for the browser; RLS stays on with no
     anonymous policies, so it cannot read tables directly)
   - `SUPABASE_SERVICE_ROLE_KEY` — the `service_role` secret key. **Never** expose this in a
     `NEXT_PUBLIC_*` variable, Git, chat or screenshots; only the Render API service uses it.
   - `SUPABASE_STORAGE_BUCKET` — `menu-images`
7. Copy the Postgres connection string: **Connect** (top bar) → **Connection string** →
   **Session pooler** → URI tab. Replace `[YOUR-PASSWORD]` with the database password:

   ```text
   postgresql://postgres.<project-ref>:<DB_PASSWORD>@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres
   ```

   Use the **session pooler** (port `5432`) for both Render services: it is IPv4-reachable and
   supports long-lived clients. Do **not** use the transaction pooler (port `6543`) for this app.

> **Free tier caution:** Supabase pauses a Free project after about one week without activity.
> Open the project dashboard (or simply load the app) at least once a week and before the demo.
> A paused database makes `/health` return `503` — the API reports it honestly.

---

## 2. Queue — Upstash Redis

1. Go to <https://console.upstash.com> → **Create Database**.
   - Name: `kantin-redis-g5` · Type: **Regional** · Region: **ap-southeast-1 (Singapore)** ·
     TLS: **enabled**.
   - Plan: **Free** (no card).
2. Open the database → **Connect** → choose **ioredis** (or “TLS URL”) and copy the URL:

   ```text
   rediss://default:<UPSTASH_PASSWORD>@<endpoint>.upstash.io:6379
   ```

   The `rediss://` scheme is required (TLS).
3. Nothing needs to be created inside Redis. The API creates the stream (`kantin:orders:jobs`) and
   the worker creates the consumer group (`kitchen-workers`), heartbeat and counters on first use.

---

## 3. API + Worker — Render Blueprint (Docker)

Render reads [`render.yaml`](../render.yaml) and creates both services and the shared env group in
one go.

1. Sign in at <https://dashboard.render.com> with GitHub.
2. **New + → Blueprint** → connect GitHub → pick `klaud-ubbg/grup-5-kantin-online` → branch
   **`main`** → **Connect**.
3. Render parses `render.yaml` and shows the blueprint form. Fill in the values marked
   `sync: false` in the file:

   | Env group / service | Variable | Value |
   | --- | --- | --- |
   | `kantin-shared-g5` | `DATABASE_URL` | Supabase session-pooler URI (step 1.7) |
   | `kantin-shared-g5` | `DATABASE_SSL` | `true` (already set in `render.yaml`) |
   | `kantin-shared-g5` | `REDIS_URL` | Upstash `rediss://…` URL (step 2.2) |
   | `kantin-api-g5` | `SUPABASE_URL` | `https://<project-ref>.supabase.co` |
   | `kantin-api-g5` | `SUPABASE_ANON_KEY` | Supabase `anon` public key |
   | `kantin-api-g5` | `SUPABASE_SERVICE_ROLE_KEY` | Supabase `service_role` key (server-only) |
   | `kantin-api-g5` | `SUPABASE_STORAGE_BUCKET` | `menu-images` (already set by `render.yaml`) |
   | `kantin-api-g5` | `STAFF_EMAILS` | Comma-separated staff emails (can be added after their first registration) |

   Already set by the blueprint: `NODE_ENV=production`, `PORT=8080` (API) / `8081` (worker),
   `AUTH_MODE=supabase`, `SUPABASE_STORAGE_BUCKET=menu-images`, `CORS_ORIGINS=https://g5.cloud-projects.web.id`,
   `ALLOW_VERCEL_PREVIEWS=true`, `LOG_LEVEL=info`, `APP_VERSION=1.0.0`.

4. Click **Apply**. Render creates:
   - **`kantin-api-g5`** — Docker Web Service, free plan, region Singapore, root directory
     `apps/api`, health check `/health`, auto-deploy on commit.
   - **`kantin-worker-g5`** — Docker Web Service, free plan, region Singapore, root directory
     `apps/worker`, health check `/health`, auto-deploy on commit.

   The first Docker builds take roughly 3–6 minutes each.
5. After the first deploy, finish the staff flow and optional variables (**Environment** tab):
   - **Staff must register first.** Open the live site → **Register** → choose **Kitchen staff**
     (or go directly to `/register?role=staff`) and create the account. Copy the email address.
   - `kantin-api-g5` → `STAFF_EMAILS` = comma-separated staff e-mails, e.g.
     `chef@kantin.ubbg.ac.id,staff2@kantin.ubbg.ac.id`. The API checks the **verified** email on
     every staff request. Leaving it empty means **nobody** is staff (fail closed) — `/admin` will
     show “This account isn't kitchen staff yet”.
   - `kantin-api-g5` → uploads: `SUPABASE_SERVICE_ROLE_KEY` (from step 1.6) and
     `SUPABASE_STORAGE_BUCKET=menu-images`. Without the service-role key the API falls back to
     local disk (`UPLOAD_DIR`), which is lost when the Render instance restarts — so set the key
     in production.
   - `kantin-worker-g5` → `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` (optional stretch goal, see
     §6). Leaving them empty is fine: the worker still writes the `notifications` row with status
     `skipped` and logs the alert.
   - Saving environment variables triggers a redeploy automatically.

6. Verify both services (first request may take ~50 s if the free instance was asleep):

   ```bash
   curl -s https://kantin-api-g5.onrender.com/health
   curl -s https://kantin-worker-g5.onrender.com/health
   ```

   API response looks like
   `{"status":"ok","service":"kantin-api-g5",...,"checks":{"database":{"ok":true,...},"redis":{"ok":true,...}}}`.
   Worker response includes `"worker":{"running":true,...}`. If a check is `ok:false`, the HTTP
   status is `503` — fix `DATABASE_URL` / `REDIS_URL` before continuing.

7. **Custom domains** (optional until the portal sets DNS): on each service → **Settings → Custom
   Domains → Add Custom Domain**:
   - `kantin-api-g5` → `api-g5.cloud-projects.web.id` → Render shows a CNAME target
     (normally `kantin-api-g5.onrender.com`).
   - `kantin-worker-g5` → `worker-g5.cloud-projects.web.id` → CNAME target
     `kantin-worker-g5.onrender.com`.

   Write down exactly what Render displays — that is the CNAME target you request from the portal.
   TLS is issued automatically once DNS is in place.

> **Why is the worker a Web Service?** Render's free plan covers Web Services only, and the
> project brief requires `/health` on every service. The worker container therefore runs the Redis
> Streams consumer **and** a tiny HTTP health server (`apps/worker/src/health.ts`) on `PORT=8081`.

---

## 4. Storefront + Kitchen Console — Vercel

1. Go to <https://vercel.com/new> → **Import Git Repository** → `klaud-ubbg/grup-5-kantin-online`.
2. On the configuration screen:
   - **Root Directory** → **Edit** → `apps/web` (important — the repo root is not a Next.js app).
   - Framework Preset: **Next.js** (auto-detected). Build command `next build`, install command
     `npm install` — keep the defaults.
   - **Environment Variables** (add to *Production* and *Preview*):

     | Variable | Value |
     | --- | --- |
     | `NEXT_PUBLIC_API_URL` | `https://api-g5.cloud-projects.web.id` *(or `https://kantin-api-g5.onrender.com` until the DNS record exists)* |
     | `NEXT_PUBLIC_AUTH_MODE` | `supabase` |
     | `NEXT_PUBLIC_WORKER_URL` | `https://worker-g5.cloud-projects.web.id` *(or `https://kantin-worker-g5.onrender.com`)* |
     | `NEXT_PUBLIC_SUPABASE_URL` | `https://<project-ref>.supabase.co` |
     | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase `anon` public key |
     | `NEXT_PUBLIC_SITE_URL` | `https://g5.cloud-projects.web.id` |

     > `NEXT_PUBLIC_*` variables are baked into the browser bundle at build time. Never put the
     > Supabase `service_role` key, a database URL or a password there. Changing a
     > `NEXT_PUBLIC_*` value requires a **redeploy** to take effect.

3. Click **Deploy**. You get a working `https://<project>.vercel.app` URL after ~1–2 minutes.
4. Open it and check:
   - `/` renders the menu (`GET /api/menu` succeeds — if the menu is empty, check
     `NEXT_PUBLIC_API_URL` and `CORS_ORIGINS`).
   - `/health` returns `{"status":"ok","service":"kantin-web-g5",...}`.
   - `/admin` shows the **Staff sign in** gate (`NEXT_PUBLIC_AUTH_MODE=supabase`) with a
     “Register a staff account first” link — no auto-entered demo console.
   - `/register` creates customer and staff accounts through Supabase Auth; after confirming the
     email, sign in at `/login` and check `/akun` shows the account’s orders.
5. **Custom domain:** Project → **Settings → Domains → Add** → `g5.cloud-projects.web.id`. Vercel
   shows the CNAME target to use — normally `cname.vercel-dns.com` (always use what the dashboard
   displays for your project). Request that record from the portal (§5).

> **CORS:** the API only accepts browser calls from `https://g5.cloud-projects.web.id` and (because
> `ALLOW_VERCEL_PREVIEWS=true`) from `*.vercel.app`. If you add another origin, append it to
> `CORS_ORIGINS` in the Render dashboard (comma-separated, no trailing slash) and let the API
> redeploy.

---

## 5. Domains through the Klaud portal

The `cloud-projects.web.id` DNS zone is managed by the lecturer through the portal
<https://cloud-projects.web.id> (sign in with GitHub, open team world **G5**).

1. In the portal, submit the milestone information:
   - Repository URL: `https://github.com/klaud-ubbg/grup-5-kantin-online`
   - Live URL: `https://g5.cloud-projects.web.id` (works once the record is created)
   - **CNAME targets you need** (replace with exactly what each dashboard shows):

     | Hostname | Type | Target | Points to |
     | --- | --- | --- | --- |
     | `g5` | CNAME | `cname.vercel-dns.com` | Vercel storefront |
     | `api-g5` | CNAME | `kantin-api-g5.onrender.com` | Render API |
     | `worker-g5` | CNAME | `kantin-worker-g5.onrender.com` | Render worker |

   - Notes: “Kantin Online — Next.js on Vercel, Express API + worker on Render, Supabase Postgres,
     Upstash Redis; health endpoints at `/health` on all three.”
2. Wait for the lecturer/admin to create the records (DNS propagation is usually quick; TLS
   certificates are issued automatically by Vercel and Render).
3. Verify all three custom domains:

   ```bash
   curl -sI https://g5.cloud-projects.web.id/health | head -n 1
   curl -s  https://api-g5.cloud-projects.web.id/health
   curl -s  https://worker-g5.cloud-projects.web.id/health
   ```

4. If you deployed before the DNS existed, update Vercel's `NEXT_PUBLIC_API_URL`,
   `NEXT_PUBLIC_WORKER_URL` (and `NEXT_PUBLIC_SITE_URL`) to the custom domains and **redeploy**.
   Render's `CORS_ORIGINS` already contains `https://g5.cloud-projects.web.id`, but add the
   `.vercel.app` URL if you want to test from the default Vercel domain.

---

## 6. Optional: Telegram alerts (stretch goal)

Without Telegram the worker still creates a `notifications` row (`status = 'skipped'`) and writes
the alert to its structured log for every new order. To enable real alerts:

1. In Telegram, message **@BotFather** → `/newbot` → choose a name and username → copy the token
   (`123456789:AA…`).
2. Create a Telegram group for the kitchen (e.g. “Kantin G5 Kitchen”), add the bot to the group,
   and send one message in the group.
3. Read the group chat id (group ids are negative, e.g. `-1001234567890`):

   ```bash
   curl -s "https://api.telegram.org/bot<TELEGRAM_BOT_TOKEN>/getUpdates"
   ```

   Look for `"chat":{"id":-100…,"title":"Kantin G5 Kitchen",…}`.
4. In Render → `kantin-worker-g5` → **Environment** → add `TELEGRAM_BOT_TOKEN` and
   `TELEGRAM_CHAT_ID` → save (redeploy).
5. Place a test order. The kitchen group receives a message with the pickup code, items and note;
   the new order appears in the System tab with `notifications` status `sent`.

---

## 7. Seed data, demo accounts and what to check

| Account / data | Value |
| --- | --- |
| Customer account | Register on `/register` (role *Customer*) → sign in → history at `/akun`; guest checkout still works |
| Staff account | Register on `/register?role=staff` first, then add the verified email to `STAFF_EMAILS` on Render (step 3.5); sign in at `/admin` |
| Seeded dish photos | Static PNGs in `apps/web/public/menu/`; uploads from the Menu tab go to Supabase Storage `menu-images` |
| Demo orders on the real stack | Create them live: place an order, then move it in `/admin` |
| Sample codes in the in-memory local demo | `K5-7Q2M` received · `K5-9XK4` preparing · `K5-3HTR` ready · `K5-8WFD` completed |

> The real stack starts with **no orders** (only the menu is seeded). The sample orders exist only
> in the local `npm run demo:api` memory stack. Create at least one order in each state before the
> presentation so the order board looks alive.

Post-deploy smoke test (also see `docs/DEMO_SCRIPT.md`):

1. `GET /health` on all three services → `200` with `status: "ok"`.
2. Open the storefront → **Register** a customer account → sign in → add *Mie Aceh Daging* → place
   an order as “Demo Student” → receive `K5-XXXX` → **Track my order live** → ETA appears (worker
   processed the Redis Stream job) and the connection pill shows *Live*. Open `/akun`: the order
   is listed for that account.
3. `/admin` → shows the **Staff sign in** gate while signed out. Register a staff account, add its
   verified email to `STAFF_EMAILS`, sign in → the new order is in **New orders** → **Start
   preparing** → the tracking tab updates by itself → **Mark as ready** → the tracking page
   celebrates → **Complete pickup**.
4. `/admin` → **System**: API, Postgres, Redis and worker cards are green; processed counter > 0;
   heartbeat is a few seconds old. Download today's CSV.
5. `/admin` → **Menu**: toggle *Martabak Mini* available → it appears on the storefront; toggle
   it back. Click **Add menu item** → upload a PNG photo (`apps/web/public/menu/pisang-goreng-keju.png`)
   → the preview and `/uploads/…` or `…/storage/v1/object/public/menu-images/…` URL appear → add
   the dish → it shows on the storefront with the uploaded photo.
6. `GET https://api-g5.cloud-projects.web.id/api/admin/summary` without a token → `401`; with a
   signed-in customer token → `403` (not kitchen staff).

---

## 8. Automatic deployment (CI/CD)

- **Vercel**: every push to `main` that touches `apps/web` (plus `apps/web` lockfile changes)
  triggers a production deployment. Pull requests get preview URLs.
- **Render**: every push to `main` triggers both services unless you add build filters
  (Settings → Build & Deploy → Build Filters → *Ignore* changes outside `apps/api` and
  `apps/worker`). Builds are Docker builds from each `Dockerfile`.
- **GitHub Actions** (`.github/workflows/ci.yml`): on every push/PR to `main` it runs four jobs:
  `api` (typecheck, 21 vitest tests, build), `worker` (typecheck, 6 tests, build), `web`
  (typecheck, `next build`) and `docker` (`docker build` for both images). Check the **Actions**
  tab after each push.
- **Code freeze:** the guide's code freeze is **Monday 21 December 2026, 23:59 WIB**. After that,
  do not change application code — only environment variables / DNS if something is broken.

---

## 9. Portal milestones (what to submit when)

| Moment | Submit in the portal |
| --- | --- |
| Repo ready | Repository URL, `main` branch, short description |
| Services deployed | Live `.vercel.app` / `.onrender.com` URLs as notes |
| Domain needed | Live URL `https://g5.cloud-projects.web.id` + CNAME targets table above |
| Before SPADA upload | Live URL, repo URL, README/.env.example confirmed, report + slides uploaded to SPADA |
| Until grades are announced | Keep the domain and deployments live |

---

## 10. Troubleshooting

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| API `/health` → `503`, `checks.database.ok=false` | Wrong `DATABASE_URL`, password not URL-encoded, or Supabase paused | Use the **session pooler** URI, reset the DB password if unsure, restore the Supabase project, check `DATABASE_SSL=true` |
| API `/health` → `503`, `checks.redis.ok=false` | Using `redis://` instead of `rediss://`, or wrong password | Re-copy the Upstash TLS URL |
| Menu empty / network errors in browser console | `NEXT_PUBLIC_API_URL` wrong or origin not in `CORS_ORIGINS` | Fix env, redeploy; `CORS_ORIGINS=https://g5.cloud-projects.web.id` (no trailing slash) |
| `/admin` shows the console without sign-in | Built with `NEXT_PUBLIC_AUTH_MODE=dev` | Set `NEXT_PUBLIC_AUTH_MODE=supabase` in Vercel **and redeploy** |
| `401` after signing in | Token rejected by the API; `SUPABASE_URL`/`SUPABASE_ANON_KEY` wrong on Render, or the Supabase user is not confirmed | Fix Render env; confirm the account email / tick *Auto Confirm User* in Supabase Auth |
| `/admin` says “This account isn't kitchen staff yet” (`403`) | The signed-in email is not in `STAFF_EMAILS` (or the list is empty — fail closed), or the staff account was never registered | Register the staff account first, then add that verified email to `STAFF_EMAILS` on `kantin-api-g5` and let it redeploy |
| Register says “check your email” and sign-in fails | Supabase email confirmation is enabled | Open the confirmation link, then sign in; or disable *Confirm email* in Supabase → Authentication → Providers → Email |
| PNG upload returns `400` / `413` | File is not a real PNG or is larger than 5 MB | Upload a `.png` under 5 MB; JPG/WebP are rejected by design |
| Upload works but image disappears after restart | `SUPABASE_SERVICE_ROLE_KEY` missing → local disk fallback on Render | Set the service-role key on `kantin-api-g5` and create the public `menu-images` bucket |
| Pre-uploaded images return 404 / no menu photos | `menu_items.image_url` pointing at `/menu/...` requires the web app, or bucket is private | Keep seeded paths `/menu/<slug>.png`; uploads must use a **public** bucket `menu-images` |
| First request takes ~50 seconds | Render Free spins down after 15 idle minutes | Wait; open `/health` on API and worker a few minutes before the demo |
| Vercel build fails with “No Next.js version detected” | Root Directory not set | Project Settings → Root Directory = `apps/web`, redeploy |
| Vercel build fails on `npm ci`/lockfile | Lockfile mismatch after manual edit | Run `npm install` inside `apps/web` and commit the updated `package-lock.json` |
| Worker `/health` is `503` `worker.running=false` | Worker crashed during start (bad Redis URL) or is still starting | Read Render logs; fix `REDIS_URL` |
| Orders stay `pending` forever | Worker is down (or Redis URL wrong) | Open worker `/health`; when it is back, the outbox sweeper processes `pending` orders older than 8 s automatically |
| Domain shows 404 / no certificate yet | DNS record not created yet | Submit the CNAME target through the portal; wait for propagation |
| Supabase project paused | Free-tier inactivity (~1 week) | Restore from the Supabase dashboard |

---

## Appendix: local Postgres + Redis with Docker (optional)

You do **not** need Docker for the in-memory demo (`npm run demo:api`). If you want to exercise the
real Postgres + Redis code paths locally, create `docker-compose.yml`:

```yaml
services:
  postgres:
    image: postgres:16-alpine
    environment:
      POSTGRES_USER: kantin
      POSTGRES_PASSWORD: kantin
      POSTGRES_DB: kantin
    ports: ["5432:5432"]
    volumes: ["./supabase/migrations/0001_init.sql:/docker-entrypoint-initdb.d/0001_init.sql:ro",
              "./supabase/seed.sql:/docker-entrypoint-initdb.d/0002_seed.sql:ro"]
  redis:
    image: redis:7-alpine
    ports: ["6379:6379"]
```

Then in both `apps/api/.env` and `apps/worker/.env` set:

```env
DATABASE_URL=postgresql://kantin:kantin@localhost:5432/kantin
DATABASE_SSL=false
REDIS_URL=redis://localhost:6379
AUTH_MODE=dev
```

and run `npm run dev:api`, `npm run dev:worker`, `npm run dev:web` in three terminals.

---

## Appendix: quick reference — production environment

**Render env group `kantin-shared-g5`**

```env
DATABASE_URL=postgresql://postgres.<ref>:<password>@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres
DATABASE_SSL=true
REDIS_URL=rediss://default:<password>@<endpoint>.upstash.io:6379
```

**`kantin-api-g5` (additional)**

```env
NODE_ENV=production
PORT=8080
AUTH_MODE=supabase
SUPABASE_URL=https://<ref>.supabase.co
SUPABASE_ANON_KEY=<anon-key>
SUPABASE_SERVICE_ROLE_KEY=<service-role-key>
SUPABASE_STORAGE_BUCKET=menu-images
STAFF_EMAILS=chef@example.com,staff2@example.com
CORS_ORIGINS=https://g5.cloud-projects.web.id
ALLOW_VERCEL_PREVIEWS=true
```

**`kantin-worker-g5` (additional)**

```env
NODE_ENV=production
PORT=8081
TELEGRAM_BOT_TOKEN=
TELEGRAM_CHAT_ID=
```

**Vercel project `kantin-web-g5` (Root Directory `apps/web`)**

```env
NEXT_PUBLIC_API_URL=https://api-g5.cloud-projects.web.id
NEXT_PUBLIC_AUTH_MODE=supabase
NEXT_PUBLIC_WORKER_URL=https://worker-g5.cloud-projects.web.id
NEXT_PUBLIC_SUPABASE_URL=https://<ref>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon-key>
NEXT_PUBLIC_SITE_URL=https://g5.cloud-projects.web.id
```
