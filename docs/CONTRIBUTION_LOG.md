# Contribution log — Kantin Online (Group 5)

> **Guide requirement 9:** *“A contribution log tied to commit history.”*
>
> Individual score (15%) is based on evidence of each member's work and their answers during Q&A.
> This file must reflect **real** work. Commit early, commit often, and keep each commit focused so
> `git log` tells the same story as this table.

## How to use this template

1. Replace the placeholders in the table below with the real names, NIMs and GitHub usernames
   (same values go into `tools/report-config.mjs`).
2. For every row, write **what the member actually did** and link the commit(s). Use the short hash
   from `git log --oneline` and push links like
   `[a1b2c3d](https://github.com/klaud-ubbg/grup-5-kantin-online/commit/a1b2c3d…)`.
3. Generate an evidence appendix with the real history before submitting:

   ```bash
   git log --reverse --pretty=format:"| %h | %ad | %an | %s |" --date=short
   git shortlog -sne --all
   git log --stat --author="<github username or e-mail>"
   ```

4. Make sure every member has **authored commits under their own GitHub identity** (set
   `git config user.name` / `user.email` per machine, or commit via GitHub). A member with no
   commits loses individual marks.

---

## Team

| # | Full name | Student ID (NIM) | GitHub username | Primary role | Commits (approx.) |
| --- | --- | --- | --- | --- | --- |
| 1 | _«Member 1»_ | _«NIM»_ | _«@username»_ | Team lead · backend & cloud (API, Supabase, Render, Redis, CI) | _«N»_ |
| 2 | _«Member 2»_ | _«NIM»_ | _«@username»_ | Frontend & UI/UX (storefront, cart, live tracking, Kitchen Console) | _«N»_ |
| 3 | _«Member 3»_ | _«NIM»_ | _«@username»_ | Worker service, queue & resilience, automated tests | _«N»_ |
| 4 | _«Member 4»_ | _«NIM»_ | _«@username»_ | Cloud mapping & cost, deployment runbook, report, slides, demo | _«N»_ |

---

## Work breakdown by area

Fill the “Commit evidence” column with real hashes after the final push. Areas marked with a
suggested owner can be reassigned — what matters is that the table is **true**.

| Area | Deliverables | Files / paths | Suggested owner | Commit evidence |
| --- | --- | --- | --- | --- |
| Brand & design system | Flat editorial logo (bowl + steam + amber dot), no-gradient palette, typography, favicons, OG image, brand guide | `brand/`, `apps/web/public/brand/`, `tools/render-brand.mjs`, `tools/render-og.mjs` | Member 2 | _«hash»_ |
| Database design | Schema migration, seed data (4 categories, 19 items with `image_url`), `customer_email` link, 8 indexes, RLS | `supabase/migrations/0001_init.sql`, `supabase/seed.sql` | Member 1 | _«hash»_ |
| Orders API | Express 5 app, routes, zod validation, pricing, state machine, CSV export, SSE, customer/staff auth (dev register/login/me + Supabase token verification), `/orders/mine`, PNG uploads (Supabase Storage + local fallback), Postgres & Redis adapters, demo stack, 21 tests | `apps/api/**` | Member 1 | _«hash»_ |
| Kitchen worker | Redis Streams consumer group, ETA processor, Telegram notifier, outbox/overdue sweepers, `XAUTOCLAIM` reclaim, heartbeat & counters, `/health` server, 6 tests | `apps/worker/**` | Member 3 | _«hash»_ |
| Storefront | Flat editorial landing hero with real dish photos, menu with search/categories, cart drawer, checkout, order confirmation ticket, `/track` lookup, `/track/[code]` live tracking (SSE + polling fallback + celebration), `/register` + `/login` + `/akun` accounts | `apps/web/app/**`, `apps/web/components/**`, `apps/web/lib/**`, `apps/web/public/menu/**` | Member 2 | _«hash»_ |
| Kitchen Console | Staff register-before-login gate, Supabase Auth sign-in, Orders board, Menu management with PNG upload + new dishes, System health tab, CSV download | `apps/web/components/admin/**`, `apps/web/app/admin/**` | Member 2 · Member 1 | _«hash»_ |
| Cloud configuration | Render Blueprint (env group + 2 Docker services), Vercel project env, custom domains, Supabase Postgres + Auth + Storage bucket `menu-images`, `STAFF_EMAILS` allow-list, Upstash database | `render.yaml`, `.env.example`, dashboards | Member 1 | _«hash»_ |
| CI/CD & Git | GitHub Actions workflow (typecheck · tests · builds · Docker), branch/commit hygiene, README badges | `.github/workflows/ci.yml`, `README.md` | Member 1 · Member 4 | _«hash»_ |
| Architecture diagram | HTML/SVG diagram source, renderer, `docs/architecture.png`, written architecture deep dive | `tools/diagrams/architecture.html`, `tools/render-architecture.mjs`, `docs/architecture.png`, `docs/architecture.md` | Member 3 | _«hash»_ |
| Cloud mapping & cost | AWS/GCP/Azure equivalents, AWS cost arithmetic and calculator inputs, free-tier accounting | `docs/cloud-mapping.md` | Member 4 | _«hash»_ |
| Deployment runbook | Step-by-step Supabase → Upstash → Render → Vercel → domains → portal; troubleshooting; Docker appendix | `docs/DEPLOYMENT.md`, `docs/PANDUAN-GRUP-5.md` | Member 4 · Member 1 | _«hash»_ |
| QA & E2E | Playwright end-to-end smoke (`tools/e2e.mjs`: register, `/akun`, staff gate, PNG upload, order flow, CSV), 27 unit tests (21 API + 6 worker), 23 production screenshots (`docs/screenshots/`), visual QA | `tools/e2e.mjs`, `tools/screenshots.mjs`, `tools/preview.mjs` | Member 3 · Member 2 | _«hash»_ |
| Documentation & report | README, demo script, report PDF (≤ 12 pages), slides PDF, contribution log | `README.md`, `docs/report/**`, `tools/report-config.mjs`, `tools/build-report.mjs`, `tools/build-slides.mjs` | Member 4 | _«hash»_ |
| Live demo & presentation | Warm-up checklist, live walkthrough, architecture & cost pitch, Q&A preparation | `docs/DEMO_SCRIPT.md` | All members | — |

---

## Commit history (evidence)

Paste the output of `git log --reverse --pretty=format:"| %h | %ad | %an | %s |" --date=short` here
after the final push to `main`. Example format:

| Commit | Date | Author | Message |
| --- | --- | --- | --- |
| _«hash»_ | _«YYYY-MM-DD»_ | _«Name»_ | _«feat: …»_ |
| _«hash»_ | _«YYYY-MM-DD»_ | _«Name»_ | _«feat: …»_ |

### Per-member evidence

| Member | `git log --author` summary | Main pull requests / reviews |
| --- | --- | --- |
| _«Member 1»_ | _«paste `git shortlog -sne` line»_ | _«links»_ |
| _«Member 2»_ | _«…»_ | _«links»_ |
| _«Member 3»_ | _«…»_ | _«links»_ |
| _«Member 4»_ | _«…»_ | _«links»_ |

---

## Declaration

> We declare that this contribution log reflects our real work. Every member contributed to the
> code, deployment and/or documentation, can explain their part during the Q&A, and authored the
> commits listed above.

| Member | Signature / initials | Date |
| --- | --- | --- |
| _«Member 1»_ | | |
| _«Member 2»_ | | |
| _«Member 3»_ | | |
| _«Member 4»_ | | |

---

## Notes for the team

- **Do not invent commits.** If a member helped during a pair-programming session, they should still
  make their own follow-up commit (docs, tests, small improvement) so the history shows it.
- **Never commit** `.env`, `.env.local`, access tokens, bot tokens, Supabase service keys, or
  screenshots of dashboards that show secrets. Run `git status` and inspect the diff before every
  commit.
- **Conventional commit messages** make the log readable: `feat(web): …`, `fix(api): …`,
  `docs: …`, `chore(ci): …`, `test(worker): …`.
- Update this file with real hashes **after** the final push and regenerate the report PDF
  (`npm run docs:report`) so the contribution-log section in the report matches the repository.
