# G5 Kantin Online

A canteen pre-order web application built for the Cloud Computing final project (Group 5, Klaud Platform).

## Live URLs
- Frontend: https://g5.cloud-projects.web.id
- Staging / Preview: https://grup-5-kantin.vercel.app
- API & Worker (planned): configure Render / Upstash Redis URLs here

## Planned Architecture
- Frontend: Vercel (static / web UI)
- API: Render (with `/health` endpoint)
- Queue & Worker: Upstash Redis + background worker
- Database / Auth: Managed cloud database (e.g., Supabase Postgres)
- Order status flow: `Received` -> `Preparing` -> `Ready`

## Local Setup
1. Clone the repository from `klaud-ubbg/grup-5-kantin`.
2. Copy `.env.example` to `.env` and fill in environment variable names/values locally (never commit secrets).
3. Open `index.html` or run your local dev server.

## Environment Variables
See `.env.example` for required variable names (no real API keys or passwords in Git).
```[cite: 21, 25, 26, 27, 30, 31, 37]
