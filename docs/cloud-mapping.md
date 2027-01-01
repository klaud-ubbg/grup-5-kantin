# Cloud mapping & cost estimate — Kantin Online (Group 5)

> Global requirement 7: *“Explain which AWS / GCP / Azure services would replace each part of your
> stack, and give a cost estimate using the official pricing calculator.”*
>
> Kantin Online runs on the course's **Klaud Platform** — free managed services that follow the same
> managed-service model as hyperscalers, without a credit card. This document maps every part to
> AWS, Google Cloud and Azure, then prices a production-grade **AWS-native** equivalent, and shows
> why the real project costs **$0 / month** on free tiers.

Last checked: **22 December 2026**. Prices are public on-demand list prices in USD, before tax and
credits; they change over time — re-run them in the official calculators before submission.

---

## 1. Capability-by-capability mapping

| Capability | Kantin Online today (free) | AWS | Google Cloud | Azure |
| --- | --- | --- | --- | --- |
| Storefront + Kitchen Console (SSR/CDN) | **Vercel Hobby** (`apps/web`, Next.js 16) | **AWS Amplify Hosting** (or S3 + CloudFront + Lambda@Edge for SSR) | **Firebase App Hosting / Cloud Run** (or Firebase Hosting static export) | **Azure Static Web Apps** (or App Service + Front Door) |
| Orders API container | **Render Web Service (Docker, free)** — `kantin-api-g5` | **Amazon ECS on Fargate** behind an **Application Load Balancer** (simpler: **AWS App Runner**) | **Cloud Run** (serverless containers, scale to zero) | **Azure Container Apps** |
| Kitchen worker container (stream consumer + `/health`) | **Render Web Service (Docker, free)** — `kantin-worker-g5` | **ECS Fargate service** (no public LB; different scaling policy) or **AWS App Runner** | **Cloud Run** worker pool / service | **Azure Container Apps** (worker app, no ingress) |
| Container image registry | Render builds from GitHub (`Dockerfile` per app) | **Amazon ECR** | **Artifact Registry** | **Azure Container Registry** |
| Managed PostgreSQL | **Supabase Postgres** (Free, PostgreSQL 15) | **Amazon RDS for PostgreSQL** (`db.t4g.micro`, gp3) or **Aurora Serverless v2** | **Cloud SQL for PostgreSQL** or **AlloyDB** | **Azure Database for PostgreSQL — Flexible Server** |
| Queue between API and worker | **Upstash Redis Streams** (`XADD` / `XREADGROUP` / `XAUTOCLAIM`) | **Amazon ElastiCache for Redis** (Streams supported) or **Amazon SQS** (FIFO) + DLQ | **Memorystore for Redis** (Streams) or **Cloud Tasks / Pub/Sub** | **Azure Cache for Redis** (Streams) or **Azure Service Bus / Queue Storage** |
| Live tracking fan-out (Pub/Sub → SSE) | **Upstash Redis Pub/Sub** (`kantin:orders:events`) | **Amazon SNS** (or ElastiCache Pub/Sub; API instances subscribe via a fan-out queue) | **Cloud Pub/Sub** | **Azure Service Bus topics** / **Event Grid** |
| Customer & staff accounts (auth) | **Supabase Auth** (email + password for `/register` · `/login`; bearer token verified by API; staff restricted by the `STAFF_EMAILS` allow-list) | **Amazon Cognito** user pool + groups | **Identity Platform** (Firebase Auth) + custom claims | **Microsoft Entra External ID** (formerly Azure AD B2C) + app roles |
| Dish photo storage (admin PNG uploads) | **Supabase Storage** — public bucket `menu-images`, files under `menu/<uuid>.png`, written by the API with a server-only service-role key | **Amazon S3** (private write, public read via bucket policy) + **CloudFront** | **Cloud Storage** bucket + **Cloud CDN** | **Azure Blob Storage** container + **Azure Front Door** |
| Seeded dish photos | Static PNGs in the web app (`apps/web/public/menu/`) | S3 + CloudFront | Cloud Storage + Cloud CDN | Blob Storage + Front Door |
| Secrets | Render / Vercel environment variables | **AWS Secrets Manager** + **SSM Parameter Store** | **Secret Manager** | **Azure Key Vault** |
| CI/CD | **GitHub Actions** + Vercel/Render Git auto-deploy | **GitHub Actions** (or CodePipeline + CodeBuild + CodeDeploy) | **Cloud Build** + **Cloud Deploy** | **Azure Pipelines** / GitHub Actions |
| Logs, metrics, health | Structured JSON logs, `/health` on all 3 services, worker heartbeat, queue counters | **CloudWatch Logs + Metrics + Alarms**, ALB & Route 53 health checks, **X-Ray** traces | **Cloud Logging**, **Cloud Monitoring**, **Cloud Trace** | **Azure Monitor**, **Application Insights**, **Log Analytics** |
| DNS + TLS | Portal-managed `cloud-projects.web.id` + Vercel/Render certificates | **Amazon Route 53** + **ACM** | **Cloud DNS** + managed certificates | **Azure DNS** + App Service/Front Door certificates |
| Telegram alerts (stretch) | **Telegram Bot API** called by worker | **Amazon SNS** (HTTP/HTTPS subscription to Telegram, or SNS → AWS Chatbot for Slack) — Telegram itself is external | **Cloud Pub/Sub push** → Cloud Function → Telegram, or Cloud Scheduler | **Azure Logic Apps / Functions** → Telegram, or Event Grid webhook |
| Scheduled / sweeper tasks (outbox, overdue, reclaim) | In-worker interval loops (Redis Streams `XAUTOCLAIM`, Postgres sweep) | **EventBridge Scheduler** → ECS task / Lambda, or in-task loops (same design) | **Cloud Scheduler** → Cloud Run Job | **Azure Logic Apps** / Container Apps Jobs |
| Cost & billing guardrails | Free plans, no card | **AWS Budgets** + Cost Anomaly Detection | **Cloud Billing budgets & alerts** | **Microsoft Cost Management budgets** |

### Why the managed-service pattern matters

Kantin Online deliberately separates three concerns that scale and fail independently:

1. **Stateless request/response** (API) — reads and writes Postgres, pushes jobs to Redis, streams
   updates over SSE.
2. **Asynchronous background work** (worker) — consumes the Redis Stream, calculates ETAs, sends
   notifications, sweeps stuck orders, reclaims abandoned jobs.
3. **Edge-delivered UI** (web) — cached static assets on Vercel's CDN, dynamic tracking and admin
   pages calling the API.

That is exactly the shape of a cloud-native application on any hyperscaler: a frontend/CDN, a
container platform, a managed relational database, a managed message broker and a managed identity
provider. Porting to AWS/GCP/Azure is a matter of replacing adapters, not rewriting the domain.

---

## 2. Request flow mapped to cloud primitives

```text
Student browser
  │ HTTPS
  ▼
CDN / edge (Vercel) ──── SSR + static assets
  │ fetch / EventSource (HTTPS, CORS allow-list)
  │  signUp / signIn (anon key) ──► Managed Auth (accounts)
  ▼
Orders API container ──► Managed PostgreSQL  (orders, order_items, order_events, menu_items)
  │  XADD job            ▲
  │  PUBLISH event       │ UPDATE status/ETA, INSERT audit + notification
  │  upload PNG          │
  ├──► Object Storage ──┘ (public bucket menu-images; served to the browser via public URL)
  ▼
Managed Redis ◄──── Kitchen worker container ──► Telegram Bot API (optional alert)
  │  Stream + Pub/Sub
  └──► API subscriber ──► SSE push to /track/[code] and /admin
```

| Hop | On Klaud today | On AWS |
| --- | --- | --- |
| Browser → frontend | Vercel Edge Network (HTTPS, HSTS) | CloudFront + Amplify Hosting |
| Browser → API | Render HTTPS endpoint, CORS allow-list | ALB (HTTPS 443, ACM cert) → ECS Fargate |
| API → DB | `pg` Pool over TLS → Supabase session pooler | `pg` over TLS → RDS endpoint in private subnets |
| API → queue | `ioredis` → Upstash (`rediss://`) | `ioredis` → ElastiCache (in-VPC, TLS + AUTH token) |
| Worker → DB / queue | Same Postgres + Redis as API | Same RDS + ElastiCache in private subnets |
| API → browser live updates | Redis Pub/Sub → SSE (with polling fallback) | SNS topic → SQS per API instance → SSE (or API polling) |
| Customer / staff register & login | Supabase Auth (browser) → JWT verified by API (`/auth/v1/user`); staff e-mail must be in `STAFF_EMAILS` | Cognito user pool JWT verified by API (JWKS) + Cognito groups |
| Logs & health | stdout JSON + GET `/health` (Render health checks) | CloudWatch Logs + Container Insights + ALB/Route 53 health checks |

**Note on Redis Streams vs SQS:** the worker uses consumer groups, `XACK` and `XAUTOCLAIM` (60 s
idle reclaim), plus a transactional-outbox sweeper in Postgres. On AWS one could either keep
ElastiCache for Redis (smallest code change — the `OrderQueue` adapter stays Redis) or rewrite the
`OrderQueue` adapter to SQS FIFO + a dead-letter queue and rely on SQS visibility timeouts for
reclaim. Both are valid; the estimate below keeps ElastiCache to match the current design.

---

## 3. Free-tier accounting — what the deployed project actually costs

| Service | Free plan used | Limit relevant to Kantin Online | Overage |
| --- | --- | --- | --- |
| **Vercel Hobby** | Personal, non-commercial | 100 GB fast data transfer / month, 1,000,000 edge requests, 100 deployments/day, 6,000 build minutes | Not billed on Hobby; project pauses/limits |
| **Render Free** (×2 web services) | 750 instance-hours / month across free services (one service running 24/7 ≈ 744 h) · sleeps after 15 idle min · cold start ~1 min | Two services each spinning down when idle share the 750 h pool comfortably for a campus pilot | No paid overage unless upgraded |
| **Supabase Free** | 500 MB database, 5 GB egress, 50,000 monthly active users, 1 GB file storage | 19 menu items + hundreds of orders are far below 500 MB; admin-uploaded dish PNGs (≈ 0.3–1 MB each, 5 MB cap) fit in the 1 GB Storage allowance; Auth handles customer + staff accounts | Project pauses after ~1 week inactivity |
| **Upstash Redis Free** | 10,000 commands/day, 256 MB max storage, 500 MB monthly bandwidth | Typical order ≈ 10–15 Redis commands; demo uses a few hundred/day | Requests fail or are throttled after the daily cap |
| **GitHub** (`klaud-ubbg`) | Free org repo, Actions 2,000 min/month on private repos (unlimited on public repos) | CI takes ~3–5 min per push | Actions disabled after quota on private repos |
| **Telegram Bot API** | Free | — | — |
| **Total** | | | **$0 / month** |

**Trade-offs accepted for $0:** cold starts after idle periods on Render, no SLA, limited CPU/RAM on
free containers, single-region (Singapore) deployments, shared Redis/Postgres free quotas and
Supabase inactivity pausing. For a real canteen serving lunch rush every day, the first upgrade
would be Render's paid instance (always-on API + worker) and Supabase Pro (no pausing, backups).

---

## 4. AWS-native cost estimate (official AWS Pricing Calculator inputs)

Region: **US East (N. Virginia) — `us-east-1`** (cheapest region with full service coverage and the
prices quoted in the AWS pricing pages / Price List API; a Singapore deployment would cost roughly
10–15% more for ALB and NAT). Period: **730 hours** = average month. Currency: **USD**, on-demand,
Linux, no Savings Plans, no credits. Data transfer out: first 100 GB/month free; a campus pilot
uses far less.

Assumed scale: **one canteen**, ~300–600 orders/day, < 20 requests/second at lunch peak, two
containers (API + worker), single-AZ database.

### 4.1 Line items and arithmetic

| # | AWS service | Sizing | Unit price (us-east-1) | Calculation | Monthly (USD) |
| --- | --- | --- | --- | --- | --- |
| 1 | **Amazon ECS on Fargate** — API task | 0.25 vCPU, 0.5 GB, x86, 24/7 | $0.04048 / vCPU-h · $0.004445 / GB-h | 730 × (0.25 × 0.04048 + 0.5 × 0.004445) = 730 × 0.0123425 | **$9.01** |
| 2 | **Amazon ECS on Fargate** — worker task | 0.25 vCPU, 0.5 GB, x86, 24/7 | same | same | **$9.01** |
| 3 | **Application Load Balancer** (API) | 1 ALB, ~1 LCU average | $0.0225 / h + $0.008 / LCU-h | 730 × (0.0225 + 0.008) | **$22.27** |
| 4 | **NAT Gateway** (private subnets → Supabase/Upstash/Telegram egress) | 1 NAT, 10 GB processed | $0.045 / h + $0.045 / GB | 730 × 0.045 + 10 × 0.045 | **$33.30** |
| 5 | **Amazon RDS for PostgreSQL** | `db.t4g.micro`, Single-AZ, 20 GB gp3 | $0.016 / h + $0.115 / GB-month | 730 × 0.016 + 20 × 0.115 | **$13.98** |
| 6 | **Amazon ElastiCache for Redis** | `cache.t4g.micro`, Redis OSS, 1 node | $0.016 / h | 730 × 0.016 | **$11.68** |
| 7 | **AWS Secrets Manager** | 2 secrets (DB URL/credentials, Redis auth) | $0.40 / secret-month | 2 × 0.40 | **$0.80** |
| 8 | **Amazon Route 53** | 1 hosted zone + ~1M queries | $0.50 / zone + $0.40 / million | 0.50 + 0.40 | **$0.90** |
| 9 | **Amazon CloudWatch Logs** | 5 GB ingested (no retention add-on) | $0.50 / GB | 5 × 0.50 | **$2.50** |
| 10 | **Amazon ECR** | 0.5 GB image storage | $0.10 / GB-month | 0.5 × 0.10 | **$0.05** |
| | **Total — Variant A: fully AWS-native, private subnets** | | | | **≈ $103.50 / month** |

Items **not** included (assumed negligible or free at this scale): SNS notifications to Telegram
(pennies at this volume and within the SNS monthly free request allowance), CloudWatch alarms
(first 10 standard-resolution alarms free),
KMS CMK for Secrets Manager ($1/month + request fees — skip by using the AWS-managed key), data
transfer out beyond 100 GB, ACM certificates (free), S3 for uploaded dish photos (well inside the
5 GB S3 free tier for a canteen menu — pennies at pilot scale), and Route 53 domain registration
(the real domain `cloud-projects.web.id` is provided by the course).

### 4.2 Variants

| Variant | Description | Monthly |
| --- | --- | --- |
| **A — Fully AWS-native** | Everything above: Fargate + ALB + NAT + RDS + ElastiCache + Secrets Manager + Route 53 + CloudWatch + ECR | **≈ $103.50** |
| **B — Public subnets, no NAT** | Containers in public subnets with security groups; saves NAT Gateway ($33.30) and its data processing, at the cost of tighter security-group hygiene | **≈ $70.20** |
| **C — Hybrid** | Fargate + ALB + Secrets Manager + Route 53 + CloudWatch + ECR (~$44.54), but keep **Supabase Postgres + Upstash Redis free tiers** instead of RDS/ElastiCache | **≈ $44.50** |
| **D — What Kantin Online actually pays** | Vercel Hobby + Render Free ×2 + Supabase Free + Upstash Free + GitHub | **$0.00** |

> **Why not AWS App Runner?** App Runner used to be the simplest AWS container option
> (≈ $0.064/vCPU-hour + $0.007/GB-hour in us-east-1), but AWS has **closed App Runner to new
> customers since 31 March 2026**. For a new deployment on AWS today the supported path is
> **Amazon ECS on Fargate** (as priced in Variant A/B/C) or a container service on another
> provider. Mention this in Q&A if asked about App Runner — it shows the estimate is current.

### 4.3 How to reproduce the estimate in the official calculator

1. Open **AWS Pricing Calculator** → <https://calculator.aws/#/createCalculator>.
2. Set the region to **US East (N. Virginia)**.
3. Add each service and enter the monthly usage from the table above:
   - **Amazon ECS on Fargate**: 2 tasks, 0.25 vCPU, 0.5 GB, 730 hours/month.
   - **Elastic Load Balancing → Application Load Balancer**: 1 ALB, 730 hours, 1 LCU average.
   - **Amazon VPC → NAT Gateway**: 1 gateway, 730 hours, 10 GB data processed.
   - **Amazon RDS for PostgreSQL**: `db.t4g.micro`, Single-AZ, 20 GB gp3, 730 hours.
   - **Amazon ElastiCache for Redis**: `cache.t4g.micro`, Redis OSS, 1 node, 730 hours.
   - **AWS Secrets Manager**: 2 secrets.
   - **Amazon Route 53**: 1 hosted zone, 1 million standard queries.
   - **Amazon CloudWatch**: 5 GB logs ingested, 0 GB archived (or 7-day retention).
   - **Amazon ECR**: 0.5 GB/month stored.
4. Save the estimate and export the **shareable link / PDF** (the calculator provides
   “Share” and “Export”). Paste that link into the report submission note so the lecturer can check
   the line items.
5. **Important:** the pricing pages and the calculator can differ slightly by the day; the table
   above is our own arithmetic from the public us-east-1 Price List values checked on 22 Dec 2026.
   If the calculator shows a different total, use the calculator's number in the report and update
   the table.

**Unit-price sources (us-east-1, checked 22 Dec 2026):** AWS Fargate pricing page and Price List
API (`$0.04048/vCPU-h`, `$0.004445/GB-h` x86); Elastic Load Balancing pricing (`$0.0225/ALB-h`,
`$0.008/LCU-h`); Amazon VPC pricing (`NAT $0.045/h`, `$0.045/GB`); RDS PostgreSQL `db.t4g.micro`
(`$0.016/h`) and gp3 (`$0.115/GB-month`); ElastiCache Redis `cache.t4g.micro` (`$0.016/h`);
Secrets Manager (`$0.40/secret-month`); Route 53 (`$0.50/zone-month`, `$0.40/million queries`);
CloudWatch Logs (`$0.50/GB ingested`); ECR (`$0.10/GB-month`).

### 4.4 Official calculator links for other providers

- **AWS Pricing Calculator** — <https://calculator.aws/>
- **Google Cloud Pricing Calculator** — <https://cloud.google.com/products/calculator>
- **Azure Pricing Calculator** — <https://azure.microsoft.com/en-us/pricing/calculator/>

A quick GCP/Azure reading at the same small scale (for the Q&A — verify in the calculators):
GCP Cloud Run scales to zero and is usually the cheapest container option (two services at
~0.25 vCPU/512 MB with min-instances 0 can be **under $20/month** compute), Cloud SQL
`db-f1-micro`/`db-g1-small` adds roughly **$10–$30/month**, Memorystore Basic 1 GB ≈ **$40/month**
(or replace with Upstash/Memorystore Valkey tier), plus Cloud Logging and Pub/Sub (pennies at this
volume). Azure Container Apps consumption pricing plus Azure Database for PostgreSQL Flexible
Server `B1ms` (~$12–$15/month) and Azure Cache for Redis Basic C0 (~$16–$20/month) lands in a
similar range. The **order of magnitude is $50–$110/month** on any hyperscaler — which is exactly
why the course's free-tier stack is a great deal for a student project.

---

## 5. Cost optimisation levers (what we would do with a real budget)

1. **Scale-to-zero container platforms** — Cloud Run, Azure Container Apps and AWS App Runner
   avoid paying for idle containers; our worker is event-driven, so it could also run as a
   queue-triggered Lambda / Cloud Function / Azure Function (pay per invocation) instead of a
   always-on container.
2. **Keep managed free tiers for queue, auth & object storage** — Upstash Redis, Supabase Auth and
   Supabase Storage (or Auth0/Clerk + S3/R2) have generous free tiers; paying RDS + ElastiCache for
   a canteen is 50%+ of the bill.
3. **Private subnets without NAT** — use VPC endpoints / public subnets with tight security groups
   (Variant B) or Supabase/Upstash over the public internet saves ~$33/month.
4. **Savings Plans / Reserved Instances** — Fargate Compute Savings Plans (~20–30% off) and RDS
   1-year reserved (`db.t4g.micro` ≈ $0.0116/h instead of $0.016/h) once usage is predictable.
5. **Budgets and alarms** — AWS Budgets alert at $25/$50/$100, CloudWatch billing alarm, and
   provider budget alerts on GCP/Azure, so a misconfiguration never surprises a student team.
6. **Right-size the database** — a single-AZ `db.t4g.micro` is plenty for hundreds of orders/day;
   scale reads/Aurora Serverless v2 only when the canteen network grows.

---

## 6. Summary table for the report

| Item | Free stack (actual) | AWS equivalent (Variant A) |
| --- | --- | --- |
| Frontend | Vercel Hobby — $0 | Amplify Hosting + CloudFront (free tier / ~$1–$5) |
| API + worker | Render Free (2 Docker web services) — $0 | ECS Fargate ×2 + ALB + NAT — $83.60 |
| Database | Supabase Free Postgres — $0 | RDS PostgreSQL `db.t4g.micro` — $13.98 |
| Queue / Pub/Sub | Upstash Redis Free — $0 | ElastiCache Redis `cache.t4g.micro` (+ SNS free tier) — $11.68 |
| Auth | Supabase Auth (customer + staff accounts) — $0 | Cognito (10,000 MAU free tier; a campus canteen has far fewer) — $0 |
| Dish photo storage | Supabase Storage, public bucket `menu-images` — $0 | S3 (within 5 GB free tier) + CloudFront — ≈ $0 |
| Seeded dish photos | Static PNGs in the Next.js app — $0 | S3 + CloudFront (same bucket as uploads) — ≈ $0 |
| Secrets | Platform env vars — $0 | Secrets Manager — $0.80 |
| CI/CD | GitHub Actions — $0 | GitHub Actions — $0 |
| DNS / TLS | Portal + platform certs — $0 | Route 53 — $0.90 |
| Observability | JSON logs + `/health` + heartbeat — $0 | CloudWatch Logs — $2.50 |
| Registry | Render build — $0 | ECR — $0.05 |
| **Total** | **$0 / month** | **≈ $103.50 / month** |
