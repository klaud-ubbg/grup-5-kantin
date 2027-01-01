// Report page 09: Security, reliability, QA and stretch goals.
import { frame, eyebrow, pill } from './kit.mjs';

function security() {
  const reliability = [
    ['Health on all three services', 'Web route handler, API <span class="code">/health</span> with database + Redis latency (503 if a dependency is down), worker HTTP server with heartbeat, queue depth and counters.'],
    ['Heartbeat with TTL', 'Worker refreshes <span class="code">kantin:worker:heartbeat</span> every 15 s with a 45 s TTL; the API reports the age so a silent worker shows as offline.'],
    ['At-least-once + idempotent', 'Failures are never acknowledged; <span class="code">XAUTOCLAIM</span> retries idle pending entries, and the processor can safely run twice for the same order.'],
    ['Outbox sweeper', 'If Redis is down at checkout the order still commits as <span class="code">pending</span>; the worker re-enqueues it within 10 s once Redis is reachable.'],
    ['Overdue flag', 'Orders still in <b>Received</b> after 10 minutes get <span class="code">is_flagged = true</span>, so a busy kitchen can spot forgotten tickets.'],
    ['Live updates that degrade', 'SSE keep-alive every 15 s, a clean <span class="code">unavailable</span> event, and a polling fallback so tracking still works when the stream drops.'],
  ];
  const qa = [
    ['API tests', 'Vitest + HTTP', '21 / 21', 'Order codes, health, menu, validation, pricing, dev register/login/me, staff gate, orders/mine, state machine + cancel, menu admin, PNG upload, summary, CSV, SSE.'],
    ['Worker tests', 'Vitest', '6 / 6', 'ETA rule (longest prep time, +2 min per order ahead, clamp at 45) and Telegram formatting (Rupiah, HTML escaping, truncation).'],
    ['Typecheck + build', 'tsc · next build', '3 apps', '<span class="code">tsc --noEmit</span> + Next.js 16 <span class="code">next build</span> succeed for api, worker and web.'],
    ['End-to-end smoke', 'Playwright', 'Passed', 'Production build + demo API: register/login, /akun history, staff gate, PNG upload + new dish, order flow, board moves, CSV export, mobile.'],
    ['CI', 'GitHub Actions', '4 jobs', '<span class="code">api</span> · <span class="code">worker</span> · <span class="code">web</span> · <span class="code">docker</span> build of both images, Node 22.'],
  ];
  const body = `
    <div class="head">
      ${eyebrow('08 · Security, reliability &amp; quality')}
      <h1 class="title">Public where it must be, <em>locked down where it matters.</em></h1>
      <p class="sub">A public ordering page and a staff console share one API, so the boundary between them is enforced in depth: Supabase Auth for optional customer accounts and staff, a fail-closed staff allow-list, staff-only PNG uploads, row-level security in PostgreSQL, strict schemas at the API edge, and a worker that tolerates crashes, duplicates and a Redis outage without losing an order.</p>
    </div>

    <div class="g3">
      <div class="card card--cream">
        <div class="row" style="gap:1.6mm;margin-bottom:1.6mm"><span class="pill pill--live">01</span><h2 class="h2">Accounts &amp; staff gate</h2></div>
        <ul class="clean tiny">
          <li>Customer accounts are optional: the browser registers/signs in with Supabase Auth and sends <span class="code">Authorization: Bearer &lt;access_token&gt;</span>. The API verifies it via <span class="code">GET {SUPABASE_URL}/auth/v1/user</span>; customers can attach orders and read only <span class="code">GET /api/orders/mine</span>.</li>
          <li>Staff routes need that valid token <b>and</b> a verified e-mail listed in <span class="code">STAFF_EMAILS</span>; the list is <b>fail closed</b> — empty means nobody is staff. Staff register first at <span class="code">/register?role=staff</span>, then an admin adds the e-mail in Render.</li>
          <li><span class="code">AUTH_MODE=dev</span> keeps accounts in API memory (scrypt-hashed passwords, opaque random tokens, <i>Kitchen staff</i> role on register) for local demos only; <span class="code">render.yaml</span> pins production to <span class="code">AUTH_MODE=supabase</span>. No cookies or server sessions → no CSRF surface.</li>
        </ul>
      </div>
      <div class="card card--cream">
        <div class="row" style="gap:1.6mm;margin-bottom:1.6mm"><span class="pill pill--live">02</span><h2 class="h2">Row-level security</h2></div>
        <ul class="clean tiny">
          <li>RLS is enabled on <b>all six tables</b>. Only <span class="code">categories</span> and <span class="code">menu_items</span> carry <span class="code">SELECT</span> policies for <span class="code">anon</span> / <span class="code">authenticated</span> — the menu is public, nothing else is.</li>
          <li><span class="code">orders</span>, <span class="code">order_items</span>, <span class="code">order_events</span> and <span class="code">notifications</span> have no public policy, so default-deny protects them even if the anon key is used directly against Supabase.</li>
          <li>All writes go through the API, which connects to PostgreSQL with a server-only connection string over TLS (session pooler, port 5432).</li>
        </ul>
      </div>
      <div class="card card--cream">
        <div class="row" style="gap:1.6mm;margin-bottom:1.6mm"><span class="pill pill--live">03</span><h2 class="h2">Input, uploads &amp; transport</h2></div>
        <ul class="clean tiny">
          <li>zod schemas bound every payload: name ≤ 50, note ≤ 200 characters, quantity 1–20, ≤ 20 distinct items, menu prices Rp 500–500,000, JSON body ≤ 64 KB. Prices, totals and sold-out checks are always recomputed from <span class="code">menu_items</span>.</li>
          <li><b>Uploads:</b> <span class="code">POST /api/admin/uploads</span> is staff-only, accepts raw <span class="code">image/png</span> up to <b>5 MB</b>, checks the 8 PNG magic bytes, writes a UUID name to the public <span class="code">menu-images</span> bucket with the server-only service-role key. No SVG, no HTML, no direct browser-to-Storage writes.</li>
          <li>CORS is an explicit allow-list (<span class="code">CORS_ORIGINS</span> + optional Vercel previews); every hop is HTTPS/TLS, and Telegram HTML is escaped before sending. E-mail addresses are never exposed in public order DTOs or the CSV export.</li>
        </ul>
      </div>
    </div>

    <div class="g2" style="grid-template-columns:1.05fr 0.95fr;align-items:start">
      <div class="card">
        <div class="row between" style="margin-bottom:1.8mm"><h2 class="h2">Reliability by construction</h2><span class="pill pill--amber">Designed for free-tier reality</span></div>
        <div class="g2" style="gap:2mm 3.4mm">
          ${reliability.map(([t, d]) => `<div><div class="row" style="gap:1.4mm;margin-bottom:0.4mm"><span class="swatch swatch--orange"></span><b class="small">${t}</b></div><div class="tiny muted">${d}</div></div>`).join('')}
        </div>
      </div>
      <div class="card card--flat">
        <div class="row between" style="margin-bottom:1mm"><h2 class="h2">Quality gates</h2><span class="tiny mono muted">RUN LOCALLY + IN CI</span></div>
        <table class="tbl tbl--compact">
          <thead><tr><th style="width:23%">Check</th><th style="width:17%">Tool</th><th style="width:15%">Result</th><th style="width:45%">What it covers</th></tr></thead>
          <tbody>${qa.map(([a, b, c, d]) => `<tr><td><b>${a}</b></td><td class="tiny">${b}</td><td>${pill(c, 'done')}</td><td class="tiny">${d}</td></tr>`).join('')}</tbody>
        </table>
      </div>
    </div>

    <div>
      <div class="row between" style="margin-bottom:1.6mm"><h2 class="h2">Stretch goals — delivered, not just listed</h2><span class="pill pill--live">Bonus marks</span></div>
      <div class="g2">
        <div class="card card--ink">
          <div class="row between" style="margin-bottom:1.2mm"><div class="row" style="gap:2mm"><span class="avatar">CSV</span><div><div class="h2" style="color:#F7F1E4">Operational reporting</div><div class="tiny" style="color:#F0B24A">GET /api/admin/orders/export.csv · System tab</div></div></div><span class="pill pill--dark">Stretch 01</span></div>
          <div class="small" style="color:#F7F1E4">One row per order with totals, status and WIB timestamps for <b>today</b>, the <b>last 7 days</b> or <b>all time</b>. RFC 4180 escaping, a UTF-8 BOM so Excel opens it without a mangled import, and a <span class="code">Content-Disposition</span> filename exposed through CORS. Staff token required; account e-mails are not exported.</div>
        </div>
        <div class="card card--ink">
          <div class="row between" style="margin-bottom:1.2mm"><div class="row" style="gap:2mm"><span class="avatar avatar--green">TG</span><div><div class="h2" style="color:#F7F1E4">Kitchen alerts on Telegram</div><div class="tiny" style="color:#F0B24A">Worker notifier · notifications table</div></div></div><span class="pill pill--dark">Stretch 02</span></div>
          <div class="small" style="color:#F7F1E4">When <span class="code">TELEGRAM_BOT_TOKEN</span> and <span class="code">TELEGRAM_CHAT_ID</span> are configured, the worker sends an HTML-escaped alert for each new order — items, total, ETA and note — and records every attempt as <span class="code">sent</span>, <span class="code">failed</span> or <span class="code">skipped</span>. Without tokens, orders still flow and the notification is logged as skipped.</div>
        </div>
      </div>
    </div>`;
  return frame(9, body);
}

export function pagesG() {
  return [security()];
}
