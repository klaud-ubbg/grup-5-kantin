// Report pages 01–02: Cover + Executive summary & requirement compliance.
import config from '../report-config.mjs';
import { esc, members, frame, eyebrow, done, live, pill } from './kit.mjs';

function cover() {
  const inits = members.map((m, i) => {
    const mm = m.name.match(/Member\s*(\d)/i);
    return mm ? 'M' + mm[1] : m.name.replace(/[^A-Za-z ]/g, '').split(/\s+/).filter(Boolean).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
  });
  const stats = [
    ['3', 'independently deployed services', 'Next.js on Vercel · Express API on Render · Node worker on Render — each with its own <b>/health</b>.'],
    ['1', 'managed Redis Stream between them', 'Orders are appended to <b>kantin:orders:jobs</b> and consumed by the <b>kitchen-workers</b> group on Upstash.'],
    ['4 + 1', 'order states, every move events-logged', '<b>Received → Preparing → Ready → Completed</b>, plus <b>Cancelled</b>; each transition is stored and pushed live.'],
    ['$0', 'monthly bill on free tiers', 'Supabase Free · Upstash Free · Vercel Hobby · Render Free. AWS reference architecture: <b>≈ $103.50/mo</b>.'],
  ];
  return `<section class="page cover">
  <div class="cover__inner">
    <div class="cover__top">
      <img src="img/logo-horizontal-light.png" alt="Kantin Online" style="height:12.5mm;width:auto">
      <div class="course">Final Project Report<br>Cloud Computing · ILKOM REG-01<br>Universitas Bina Bangsa Getsempena · ${esc(config.period)}</div>
    </div>
    <div class="cover__hero">
      <div>
        <div class="cover__kicker"><span class="swatch swatch--orange"></span> Group 5 · Containers &amp; Microservices</div>
        <h1 class="cover__title">Kantin<br>Online<em>.</em></h1>
        <div class="cover__tag">Skip the queue — pre-order the canteen,<br>track it live, pick it up when it’s ready.</div>
        <p class="cover__desc">A cloud-native canteen ordering system built from three independently deployed services: a Next.js storefront and Kitchen Console on Vercel, an Express REST + SSE API on Render, and a Redis Streams kitchen worker that prepares orders asynchronously. Supabase PostgreSQL stores the data, Supabase Auth handles optional customer and staff accounts, Supabase Storage holds uploaded dish photos, and Upstash Redis carries the queue between the services.</p>
      </div>
      <div class="cover__art">
        <img src="img/logo-mark.png" class="cover__mark" alt="Kantin Online logo">
      </div>
    </div>
    <div class="cover__stats">
      ${stats.map(([n, l, d]) => `<div class="cover__stat"><div class="n">${n}</div><div class="l"><b>${l}</b><br>${d}</div></div>`).join('')}
    </div>
    <div class="cover__band">
      <div>
        <div class="label">Prepared by · Group 5</div>
        <div class="cover__team">
          ${members.map((m, i) => `<div class="cover__member"><div class="avatar">${esc(inits[i])}</div><div><div class="nm">${m.name}</div><div class="rl">${m.role} · NIM ${m.nim}</div></div></div>`).join('')}
        </div>
      </div>
      <div>
        <div class="label">Live deployment &amp; source code</div>
        <div class="cover__meta">
          <div><div class="k">Live app</div><a href="${config.liveUrl}">${esc(config.liveUrl.replace(/^https?:\/\//, ''))}</a></div>
          <div class="row" style="gap:5mm"><div><div class="k">Orders API</div><a>${esc(config.apiUrl.replace(/^https?:\/\//, ''))}</a></div><div><div class="k">Kitchen worker</div><a>${esc(config.workerUrl.replace(/^https?:\/\//, ''))}</a></div></div>
          <div><div class="k">Repository</div><a>${esc(config.repoUrl.replace(/^https?:\/\//, ''))}</a></div>
        </div>
      </div>
    </div>
    <div class="cover__foot"><span>Final Project Report · Group 5 · ${esc(config.period)}</span><span>${esc(config.liveUrl.replace(/^https?:\/\//, ''))}</span></div>
  </div>
</section>`;
}

function executive() {
  const must = [
    ['3+ independently deployed parts', 'Next.js 16 <b>storefront + Kitchen Console</b> on Vercel Hobby; Express 5 <b>Orders API</b> and Node 22 <b>Kitchen worker</b> as two Docker web services on Render (Singapore, free plan). Each part has its own <span class="code">package.json</span> and lockfile.', '<span class="code">apps/web</span> · <span class="code">apps/api</span> · <span class="code">apps/worker</span> · <span class="code">render.yaml</span>'],
    ['Redis used as the queue between parts', 'On checkout the API validates the order, writes it to PostgreSQL, then <span class="code">XADD</span>s a job to stream <span class="code">kantin:orders:jobs</span>. The worker consumes through group <span class="code">kitchen-workers</span>, computes the ETA and <span class="code">XACK</span>s on success. Pub/sub <span class="code">kantin:orders:events</span> feeds SSE.', '<span class="code">apps/api/src/queue/redis.ts</span> · <span class="code">apps/worker/src/processor.ts</span>'],
    ['Order status Received → Preparing → Ready', 'Staff move tickets on the Kitchen Console board. The API enforces the transition table, appends an <span class="code">order_events</span> row, stamps the timestamp and publishes the change; the customer’s <span class="code">/track/&lt;code&gt;</span> page updates without a refresh.', '<span class="code">apps/api/src/lib/status.ts</span> · <span class="code">services/orderService.ts</span>'],
    ['<span class="code">/health</span> endpoint on every service', 'Web: <span class="code">/health</span> route handler on Vercel. API: <span class="code">GET /health</span> checks PostgreSQL and Redis latency, returns <b>503</b> if a dependency is down. Worker: its own HTTP server on :8081 with heartbeat age, queue depth and processed / failed counters.', '<span class="code">apps/web/app/health/route.ts</span> · <span class="code">apps/api/src/app.ts</span> · <span class="code">apps/worker/src/health.ts</span>'],
    ['Stretch goals: CSV export + Telegram alerts', '<b>CSV export</b> for today / last 7 days / all time (UTF-8 BOM, WIB timestamps) from the System tab and <span class="code">GET /api/admin/orders/export.csv</span>. <b>Telegram alerts</b>: with <span class="code">TELEGRAM_BOT_TOKEN</span> and <span class="code">TELEGRAM_CHAT_ID</span> set, the worker notifies the kitchen group of new orders; otherwise it logs <span class="code">skipped</span>.', '<span class="code">apps/api/src/lib/csv.ts</span> · <span class="code">apps/worker/src/processor.ts</span>'],
  ];
  const global = [
    ['01', 'Live over HTTPS', 'g5, api-g5 and worker-g5 on <span class="code">cloud-projects.web.id</span>; CNAME targets in docs; stay live until grades are announced.'],
    ['02', 'GitHub source (klaud-ubbg)', 'Monorepo <span class="code">grup-5-kantin-online</span>: three apps, Supabase SQL, brand, docs, tools; MIT licensed.'],
    ['03', 'Auto-deploy on push to main', 'Vercel Git integration for <span class="code">apps/web</span>; Render Blueprint with auto-deploy for both Docker services; GitHub Actions CI gates every push.'],
    ['04', 'Managed cloud database', 'Supabase PostgreSQL 15 with migration + seed, eight indexes, RLS on all six tables, TLS via the session pooler; Supabase Auth + Storage round out the same project.'],
    ['05', 'Secrets only in env variables', 'Committed <span class="code">.env.example</span> files list names only; real values live in Vercel / Render / Supabase / Upstash; local env files are git-ignored.'],
    ['06', 'Architecture diagram', '<span class="code">docs/architecture.png</span> + Mermaid in README + written deep dive in <span class="code">docs/architecture.md</span> (page 04).'],
    ['07', 'Cloud mapping &amp; estimate', 'Capability-by-capability mapping to AWS / GCP / Azure, AWS list-price arithmetic and calculator inputs in <span class="code">docs/cloud-mapping.md</span> (page 06).'],
    ['08', 'Complete README', 'What it does, features, local run, deploy, API reference, environment variable tables, troubleshooting, screenshots.'],
    ['09', 'Contribution log &amp; commits', '<span class="code">docs/CONTRIBUTION_LOG.md</span> + the report table on page 11; every member authors commits under their own GitHub identity.'],
  ];
  const body = `
    <div class="head">
      ${eyebrow('01 · Executive summary')}
      <h1 class="title">A canteen queue, replaced by <em>a live order.</em></h1>
      <p class="sub">Kantin Online is Group 5’s final project for Cloud Computing: UBBG students pre-order canteen food from their phone, the kitchen works from one live board, and every customer follows the order from <b>Received</b> to <b>Ready</b>. Three small, separately deployed services coordinate through a managed Redis queue — the containers &amp; microservices topic in practice.</p>
    </div>

    <div class="g2 g2--wide">
      <div class="card card--cream">
        <div class="row between" style="margin-bottom:1.6mm"><h3 class="h2">The problem → our answer</h3>${pill('Cloud Computing · REG-01', 'ghost')}</div>
        <div class="g2" style="gap:3.6mm">
          <div class="small"><b>The problem.</b> The canteen break is short and the queue is long. Students cannot see menus before arriving, the kitchen cannot see demand until someone is standing at the counter, and orders get lost in the noise. A single web app would work — but it would not exercise the cloud topics of this course.</div>
          <div class="small"><b>Our answer.</b> Pre-order and pay at the counter: browse the menu, build a cart, get a pickup code like <span class="code">K5-7Q2M</span>, and watch a live ETA. Behind the screen, the API only accepts the order and queues the work; a separate worker container does the asynchronous processing and notifications.</div>
        </div>
        <div class="row wrap" style="gap:1.6mm;margin-top:2.8mm">
          ${['Orders API', 'Kitchen worker', 'Redis Streams', 'SSE live tracking', 'Accounts &amp; auth', 'PNG uploads', 'Supabase RLS', 'CSV export', 'Telegram alerts', 'Docker', 'GitHub Actions'].map((t) => `<span class="chip"><span class="dot"></span>${t}</span>`).join('')}
        </div>
      </div>
      <div class="card card--ink">
        <div class="kpi-label" style="color:#F0B24A">At a glance</div>
        <div class="g2" style="gap:3mm 4mm">
          <div><div class="num" style="color:#F0B24A">3</div><div class="small muted" style="margin-top:1mm">separately deployed services + managed PostgreSQL, Auth, Storage and Redis</div></div>
          <div><div class="num" style="color:#F0B24A">27</div><div class="small muted" style="margin-top:1mm">automated tests (21 API · 6 worker) + Playwright E2E smoke run</div></div>
          <div><div class="num" style="color:#F0B24A">6</div><div class="small muted" style="margin-top:1mm">tables, RLS enabled on all; 4 categories and 19 seeded menu items with real photos</div></div>
          <div><div class="num" style="color:#F0B24A">$0</div><div class="small muted" style="margin-top:1mm">actual run rate — free tiers only, no credit card on any service</div></div>
        </div>
        <div class="small" style="margin-top:3mm;padding-top:2.4mm;border-top:0.3mm solid #33443A;color:#F7F1E4"><b>Deployed live at</b> <span style="color:#F0B24A">g5.cloud-projects.web.id</span> — Vercel Hobby (web), Render Free (api + worker, Singapore), Supabase Free (Postgres + Auth + Storage), Upstash Free.</div>
      </div>
    </div>

    <div>
      <div class="row between" style="margin-bottom:1.6mm"><h2 class="h2">Group 5 must-haves — how each one is satisfied</h2><span class="tiny mono muted">PPT SLIDES 4–6 · 8–9</span></div>
      <div class="card card--flat" style="padding:1.2mm 3.2mm 1.6mm">
        <table class="tbl tbl--compact">
          <thead><tr><th style="width:20%">Requirement</th><th style="width:48%">Implementation</th><th style="width:23%">Where to look</th><th style="width:9%">Status</th></tr></thead>
          <tbody>${must.map(([req, how, where]) => `<tr><td><b>${req}</b></td><td>${how}</td><td class="tiny">${where}</td><td>${done}</td></tr>`).join('')}</tbody>
        </table>
      </div>
    </div>

    <div>
      <div class="row between" style="margin-bottom:1.6mm"><h2 class="h2">The nine global requirements — evidence at a glance</h2><span class="tiny mono muted">README.MD § SUBMISSION CHECKLIST</span></div>
      <div class="g3" style="gap:2.2mm">
        ${global.map(([n, t, d]) => `<div class="card card--tight" style="padding:2.2mm 2.8mm"><div class="row" style="gap:1.6mm;margin-bottom:0.8mm"><span class="pill pill--live">${n}</span><span class="h3">${t}</span><span class="grow"></span><span class="dot"></span></div><div class="tiny muted">${d}</div></div>`).join('')}
      </div>
    </div>`;
  return frame(2, body, { cls: 'page--cream' });
}

export function pagesA() {
  return [cover(), executive()];
}
