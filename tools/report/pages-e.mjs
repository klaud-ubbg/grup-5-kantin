// Report page 07: Deployment runbook, domains, environment variables, CI/CD.
import { frame, eyebrow, flow, pill } from './kit.mjs';

function deployment() {
  const steps = [
    ['Database + Auth + Storage', 'Supabase', 'Create a free project in Singapore. Run <span class="code">supabase/migrations/0001_init.sql</span>, then <span class="code">supabase/seed.sql</span> in the SQL Editor. Keep e-mail sign-ups on, create a <b>public</b> bucket <span class="code">menu-images</span>, and copy the <b>session pooler</b> URI, anon key and service-role key. Staff register at <span class="code">/register?role=staff</span>, then their e-mail goes into <span class="code">STAFF_EMAILS</span>.'],
    ['Queue', 'Upstash', 'Create a free Redis database in the same region and copy the TLS connection URL — it starts with <span class="code">rediss://</span> and is only ever stored as an environment variable.'],
    ['Containers', 'Render Blueprint', 'New → Blueprint → pick the repository; Render reads <span class="code">render.yaml</span> and asks for the <span class="code">sync:false</span> secrets. Applying creates <b>kantin-api-g5</b> and <b>kantin-worker-g5</b> — Docker web services, free plan, Singapore, health check <span class="code">/health</span>, auto-deploy on every push to <span class="code">main</span>.'],
    ['Frontend', 'Vercel', 'Import the repository, set <b>Root Directory</b> to <span class="code">apps/web</span> (Next.js 16, detected automatically) and add the <span class="code">NEXT_PUBLIC_*</span> variables listed on the right. Every push to <span class="code">main</span> produces a production deploy; pull requests get preview URLs.'],
    ['Domains', 'Course portal', 'Request the CNAME records in the cloud-projects portal (table on the right), then add each custom domain in Vercel / Render. TLS certificates are issued automatically once DNS resolves.'],
    ['Verify', 'Smoke test', '<span class="code">/health</span> on all three hosts returns 200; register/login works, a customer order appears under <span class="code">/akun</span>, staff can sign in and move it through Received → Preparing → Ready, admin PNG upload lands in Storage, CSV downloads, and Telegram alerts if configured.'],
    ['Submit', 'Milestones', 'Paste the repository URL, live URL, CNAME targets and notes in the portal at each milestone. Keep all three services alive — a scheduled <span class="code">/health</span> ping every 10 minutes prevents Render from sleeping — until grades are announced.'],
  ];
  const body = `
    <div class="head">
      ${eyebrow('06 · Deployment &amp; CI/CD')}
      <h1 class="title">Push to <em>main</em> — three services ship themselves.</h1>
      <p class="sub">Deployment is configuration-as-code: one Blueprint file describes both Docker services on Render, Vercel builds the storefront from the same repository, and GitHub Actions checks every app before anything reaches <span class="code">main</span>. The full step-by-step runbook, including troubleshooting, is in <span class="code">docs/DEPLOYMENT.md</span>.</p>
    </div>

    ${flow([
      { k: 'Developer', t: 'git push main', d: 'Small conventional commits; each member authors their own commits.' },
      { k: 'GitHub Actions · CI', t: '4 jobs, every push', d: 'api: typecheck · 21 tests · build · worker: typecheck · 6 tests · build · web: typecheck · next build · docker: build both images.' },
      { k: 'Vercel · auto-deploy', t: 'Storefront + Console', d: 'Root apps/web → g5.cloud-projects.web.id' },
      { k: 'Render · auto-deploy', t: 'API + worker', d: 'Docker services from render.yaml → api-g5 / worker-g5' },
      { k: 'Live over HTTPS', t: 'portal CNAMEs', d: 'Managed TLS certificates on all three hosts; /health verified.', cls: 'flow__box--ember' },
    ])}

    <div class="g2" style="grid-template-columns:1.04fr 0.96fr;align-items:start">
      <div class="card">
        <div class="row between" style="margin-bottom:1.8mm"><h2 class="h2">Deployment runbook — seven stages</h2><span class="pill pill--ghost">Supabase → Upstash → Render → Vercel</span></div>
        <div class="stack" style="gap:1.7mm">
          ${steps.map(([name, where, d], i) => `<div class="row row--top" style="gap:2.4mm"><div class="step__dot" style="width:5.4mm;height:5.4mm;font-size:7.4pt;background:${i === 5 ? '#1F5D42' : i === 6 ? '#F0B24A' : '#17221C'};color:${i === 6 ? '#17221C' : '#FFFCF5'}">${i + 1}</div><div style="flex:1"><div class="row" style="gap:1.6mm"><b class="h3">${name}</b><span class="pill pill--amber">${where}</span></div><div class="tiny muted" style="margin-top:0.4mm">${d}</div></div></div>`).join('')}
        </div>
      </div>

      <div class="stack">
        <div class="card card--tight">
          <div class="row between" style="margin-bottom:1.2mm"><h2 class="h2">Domains &amp; CNAME targets</h2><span class="tiny mono muted">HTTPS · AUTO TLS</span></div>
          <table class="tbl tbl--compact">
            <thead><tr><th>Host</th><th>CNAME target</th><th>Terminated by</th></tr></thead>
            <tbody>
              <tr><td><span class="code">g5.cloud-projects.web.id</span></td><td><span class="code">cname.vercel-dns.com</span></td><td>Vercel</td></tr>
              <tr><td><span class="code">api-g5.cloud-projects.web.id</span></td><td><span class="code">kantin-api-g5.onrender.com</span></td><td>Render</td></tr>
              <tr><td><span class="code">worker-g5.cloud-projects.web.id</span></td><td><span class="code">kantin-worker-g5.onrender.com</span></td><td>Render</td></tr>
            </tbody>
          </table>
        </div>
        <div class="card card--tight">
          <div class="row between" style="margin-bottom:1.2mm"><h2 class="h2">Environment variables — names only</h2><span class="tiny mono muted">.env.example COMMITTED</span></div>
          <table class="tbl tbl--compact">
            <thead><tr><th style="width:23%">Where</th><th>Names</th></tr></thead>
            <tbody>
              <tr><td><b>Render</b><br><span class="tiny muted">env group <span class="code">kantin-shared-g5</span></span></td><td><span class="code">DATABASE_URL</span> <span class="code">DATABASE_SSL</span> <span class="code">REDIS_URL</span> <span class="code">SUPABASE_URL</span> <span class="code">SUPABASE_ANON_KEY</span> <span class="code">SUPABASE_SERVICE_ROLE_KEY</span> <span class="code">SUPABASE_STORAGE_BUCKET=menu-images</span> <span class="code">STAFF_EMAILS</span> <span class="code">TELEGRAM_BOT_TOKEN</span> <span class="code">TELEGRAM_CHAT_ID</span> <span class="code">AUTH_MODE=supabase</span> <span class="code">CORS_ORIGINS</span></td></tr>
              <tr><td><b>Vercel</b><br><span class="tiny muted">apps/web</span></td><td><span class="code">NEXT_PUBLIC_API_URL</span> <span class="code">NEXT_PUBLIC_AUTH_MODE=supabase</span> <span class="code">NEXT_PUBLIC_SUPABASE_URL</span> <span class="code">NEXT_PUBLIC_SUPABASE_ANON_KEY</span> <span class="code">NEXT_PUBLIC_SITE_URL</span> <span class="code">NEXT_PUBLIC_WORKER_URL</span></td></tr>
              <tr><td><b>Local</b><br><span class="tiny muted">never committed</span></td><td><span class="code">apps/api/.env</span> <span class="code">apps/worker/.env</span> <span class="code">apps/web/.env.local</span> — copied from each app’s <span class="code">.env.example</span> and listed in <span class="code">.gitignore</span>.</td></tr>
            </tbody>
          </table>
        </div>
        <div class="callout" style="padding:1.8mm 2.6mm"><div class="tiny"><b>Secret hygiene.</b> Database URL, Redis URL, Telegram token, the staff allow-list and the Supabase <i>service-role</i> key exist only in Render’s encrypted environment — the service-role key is used only by the API for Storage uploads. The browser bundle carries only the public API origin, Supabase URL and Supabase <i>anon</i> key, which is designed to be public and constrained by row-level security.</div></div>
      </div>
    </div>

    <div class="g3">
      <div class="card card--tight card--cream"><div class="kpi-label">Local · zero setup</div><div class="h3">One-command demo</div><div class="tiny muted" style="margin-top:0.8mm"><span class="code">npm run demo:api</span> starts the API on <b>:8080</b> with an in-memory repository and queue, seeded menu and sample tickets. <span class="code">npm run dev:web</span> serves the UI on <b>:3000</b> with <span class="code">NEXT_PUBLIC_AUTH_MODE=dev</span>.</div></div>
      <div class="card card--tight"><div class="kpi-label">Local · full stack</div><div class="h3">Real Postgres + Redis</div><div class="tiny muted" style="margin-top:0.8mm">Fill <span class="code">apps/api/.env</span> and <span class="code">apps/worker/.env</span>, run <span class="code">npm run dev:api</span> and <span class="code">npm run dev:worker</span>; the Docker appendix in <span class="code">docs/DEPLOYMENT.md</span> shows a local Postgres + Redis pair.</div></div>
      <div class="card card--tight"><div class="kpi-label">Checks we ran</div><div class="h3">Tests before every push</div><div class="tiny muted" style="margin-top:0.8mm"><span class="code">npm run typecheck</span> · <span class="code">npm test</span> (21 API + 6 worker tests) · <span class="code">npm run build</span> (all three apps) · <span class="code">npm run e2e</span> — Playwright smoke against the production build on <b>:3000</b> with the demo API.</div></div>
    </div>`;
  return frame(7, body);
}

export function pagesE() {
  return [deployment()];
}
