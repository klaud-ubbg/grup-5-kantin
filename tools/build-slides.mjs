// Builds the final presentation deck (16:9, English, 14 slides):
//   docs/report/Kantin-Online-Group5-Slides.pdf
// Team names live in tools/report-config.mjs. Usage:  node tools/build-slides.mjs
// Optional env: PREVIEW=0 to skip per-slide PNG previews, CHROME_PATH to override Chrome.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { PDFDocument } from 'pdf-lib';
import config from './report-config.mjs';
import { ROOT, BUILD_DIR, prepareAssets } from './doc-assets.mjs';
import { REPORT_CSS } from './report/styles.mjs';
import { FONTS, esc, members } from './report/kit.mjs';

const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const OUT_DIR = path.join(ROOT, 'docs', 'report');
const OUT_PDF = path.join(OUT_DIR, 'Kantin-Online-Group5-Slides.pdf');
const HTML_PATH = path.join(BUILD_DIR, 'slides.html');
const PREVIEW_DIR = path.join(BUILD_DIR, 'preview');
const WANT_PREVIEW = process.env.PREVIEW !== '0';
const TOTAL_SLIDES = 14;

const initials = members.map((m) => {
  const mm = m.name.match(/Member\s*(\d)/i);
  return mm ? 'M' + mm[1] : m.name.replace(/[^A-Za-z ]/g, '').split(/\s+/).filter(Boolean).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
});

const SLIDE_CSS = `
@page { size: 1280px 720px; margin: 0; }
body { background: #EFE6D3; }
.slide { margin: 0 auto; font-size: 14px; line-height: 1.45; }
.slide__body { gap: 14px; }
.slide__body > * { flex-shrink: 0; }
.slide--dark .slide__top { color: #8E9B93; }
.slide--dark .s-eyebrow { color: #F0B24A; }
.slide--dark .s-h2, .slide--dark .s-h3 { color: #F7F1E4; }
.slide--dark .s-small, .slide--dark .s-tiny { color: #B8C4BC; }
.slide--dark .s-label { color: #B8C4BC; }
.s-head { flex: none; display: flex; flex-direction: column; gap: 7px; }
.s-head .s-title { font-size: 37px; }
.s-head .s-sub { font-size: 14.5px; line-height: 1.42; max-width: 1090px; }
.s-shot { margin: 0; min-width: 0; }
.s-shot img { display: block; width: 100%; object-fit: cover; object-position: top; }
.s-cap { margin-top: 8px; font-size: 11.4px; line-height: 1.4; color: #5D665F; }
.s-cap b { color: #17221C; font-weight: 700; }
.slide--dark .s-cap { color: #B8C4BC; }
.slide--dark .s-cap b { color: #F7F1E4; }
.s-panel-dark { background: #1E2B24; border: 1px solid #33443A; border-radius: 16px; padding: 14px 18px 12px; }
.s-tbl--tight { font-size: 12px; line-height: 1.35; }
.s-tbl--tight th { padding: 5px 8px; }
.s-tbl--tight td { padding: 6px 8px; }
.s-cost-row { display: grid; grid-template-columns: 1.35fr 1fr 64px; gap: 11px; align-items: center; }
.s-cost-label { font-size: 12px; line-height: 1.25; }
.s-cost-val { font-family: 'JetBrains Mono', monospace; font-weight: 700; font-size: 12px; text-align: right; }
.s-flow-card { flex: 1; min-width: 0; background: #FFF; border: 1px solid #E3D8C6; border-radius: 14px; padding: 11px 13px; box-shadow: 0 4px 14px rgba(23,34,28,0.04); }
.s-flow-num { font-family: 'JetBrains Mono', monospace; font-size: 10px; font-weight: 700; letter-spacing: 1px; color: #A5350F; }
.s-mono-code { font-family: 'JetBrains Mono', monospace; font-size: 10px; line-height: 1.4; color: #A5350F; overflow-wrap: anywhere; }
.slide--dark .s-mono-code { color: #F0B24A; }
.s-flow-box { flex: 1; min-width: 0; background: #FFF; border: 1px solid #E3D8C6; border-radius: 16px; padding: 14px 15px; display: flex; flex-direction: column; gap: 7px; }
.s-flow-box--ember { background: #C8451B; color: #FFFCF5; border-color: #C8451B; }
.s-flow-box--ember .s-mono-code { color: #F9E4DA; }
.s-id { min-width: 0; background: #1E2B24; border: 1px solid #33443A; border-radius: 12px; padding: 8px 12px 9px; display: flex; flex-direction: column; gap: 2px; }
.s-id span { font-family: 'JetBrains Mono', monospace; font-size: 8.6px; font-weight: 700; letter-spacing: 0.11em; text-transform: uppercase; color: #A9B5AC; }
.s-id b { font-size: 14.5px; font-weight: 700; line-height: 1.25; color: #F7F1E4; }
.s-id--addr b { font-family: 'JetBrains Mono', monospace; font-size: 13.5px; color: #F0B24A; overflow-wrap: anywhere; }
@media screen { body { padding: 24px 0; } .slide { margin: 0 auto 24px; box-shadow: 0 10px 30px rgba(0,0,0,.18); } }
@media print { body { background: #FFFCF5; } }
`;

const top = (label) => `<div class="slide__top"><span class="b"><img src="img/logo-mark.png" alt="">Kantin Online · Group 5</span><span>${label}</span></div>`;
const foot = (n, label) => `<div class="slide__foot"><span>Cloud Computing · ILKOM REG-01 · UBBG</span><span>${String(n).padStart(2, '0')} / ${TOTAL_SLIDES} · ${label}</span></div>`;
const slide = (n, label, body, cls = '') => `<section class="slide ${cls}">\n  ${top(label)}\n  <div class="slide__body">${body}</div>\n  ${foot(n, label)}\n</section>`;
const head = (eyebrow, title, sub = '') => `<div class="s-head"><div class="s-eyebrow">${eyebrow}</div><h1 class="s-title">${title}</h1>${sub ? `<p class="s-sub">${sub}</p>` : ''}</div>`;

const shot = (src, url, cap, imgStyle = '') => `<figure class="s-shot"><div class="s-browser"><div class="s-browser__bar"><i></i><i></i><i></i><span class="s-browser__url">${esc(url)}</span></div><img src="img/${esc(src)}" alt="" style="${imgStyle}"></div><figcaption class="s-cap">${cap}</figcaption></figure>`;
const sBar = (label, pct, value, cls = '') => `<div class="s-cost-row"><div class="s-cost-label">${label}</div><div class="s-bar ${cls}"><span style="width:${pct}%"></span></div><div class="s-cost-val">${value}</div></div>`;

// ============================================================================
// 01 — Title
// ============================================================================
function s1() {
  return `<section class="slide slide--dark">
  ${top('Final Project · Cloud Computing · ILKOM REG-01')}
  <div class="slide__body" style="flex-direction:row;align-items:center;gap:46px">
    <div style="flex:1.12;min-width:0;display:flex;flex-direction:column;gap:15px">
      <div class="s-eyebrow">Group 5 · Final Project · Cloud Computing</div>
      <h1 style="font-family:'Bricolage Grotesque',sans-serif;font-weight:800;font-size:98px;line-height:0.9;letter-spacing:-0.045em;margin:0;color:#F7F1E4">Kantin<br>Online<em style="font-style:normal;color:#C8451B">.</em></h1>
      <div style="font-size:21px;font-weight:600;color:#F3D2C4;line-height:1.35;max-width:560px">Skip the queue — pre-order the canteen, track it live, pick it up when it’s ready.</div>
      <div style="display:grid;grid-template-columns:0.5fr 1fr;gap:7px;margin-top:2px">
        <div class="s-id"><span>Group</span><b>5</b></div>
        <div class="s-id"><span>Project</span><b>Kantin Online</b></div>
        <div class="s-id"><span>Cloud topic it practises</span><b>Containers and microservices</b></div>
        <div class="s-id s-id--addr"><span>Address</span><b>g5.cloud-projects.web.id</b></div>
      </div>
      <div class="s-row s-wrap" style="gap:7px;margin-top:1px">
        <span class="s-pill s-pill--dark">3 deployed services</span>
        <span class="s-pill s-pill--dark">Redis Streams queue</span>
        <span class="s-pill s-pill--dark">Received → Preparing → Ready</span>
        <span class="s-pill s-pill--dark">$0 on free tiers</span>
      </div>
      <div style="font-size:12.5px;line-height:1.55;color:#B8C4BC;margin-top:2px">API <b style="color:#F7F1E4">api-g5.cloud-projects.web.id</b> · Worker <b style="color:#F7F1E4">worker-g5.cloud-projects.web.id</b><br>Source <b style="color:#F7F1E4">github.com/klaud-ubbg/grup-5-kantin-online</b></div>
    </div>
    <div style="flex:0.88;min-width:0;display:flex;flex-direction:column;gap:11px">
      <div class="s-row" style="gap:18px;margin-bottom:6px">
        <img src="img/logo-mark.png" alt="" style="width:108px;height:108px;border-radius:26px;box-shadow:0 18px 40px rgba(31,93,66,0.35)">
        <div>
          <div class="s-label" style="margin-bottom:3px">Prepared by</div>
          <div style="font-family:'Bricolage Grotesque',sans-serif;font-weight:800;font-size:24px;color:#F7F1E4;line-height:1.1">Group 5</div>
          <div style="font-size:11.5px;color:#B8C4BC;margin-top:4px">Universitas Bina Bangsa Getsempena<br>Cloud Computing · ILKOM REG-01 · ${esc(config.period)}</div>
        </div>
      </div>
      ${members.map((m, i) => `<div style="display:flex;gap:12px;align-items:center;background:#1E2B24;border:1px solid #33443A;border-radius:14px;padding:11px 14px"><div class="s-avatar">${esc(initials[i])}</div><div style="min-width:0"><div style="font-weight:700;font-size:14px;line-height:1.2;color:#F7F1E4">${m.name}</div><div style="font-size:10.5px;color:#F0B24A;margin-top:2px">${m.role} · NIM ${m.nim} · ${m.github}</div></div></div>`).join('')}
    </div>
  </div>
  <div class="slide__foot"><span>Final Project · Group 5 · ${esc(config.period)}</span><span>g5.cloud-projects.web.id</span></div>
</section>`;
}

// ============================================================================
// 02 — Problem → solution
// ============================================================================
function s2() {
  const before = [
    ['01', 'Queue just to see what is left on the menu'],
    ['02', 'Wait without knowing when the food will be ready'],
    ['03', 'Kitchen juggles shouted orders and paper tickets'],
  ];
  const after = [
    ['01', 'Pre-order from a phone — real dish photos, menu, cart, note, pickup or dine-in'],
    ['02', 'Pickup code like <b>K5-7Q2M</b> with an automatic ETA'],
    ['03', 'Live tracking <b>Received → Preparing → Ready</b> and one kitchen board'],
  ];
  const cards = [
    ['Guest or account', 'A name and a pickup code are enough. Registering is optional and adds order history under /akun — no payments or phone numbers in the app.'],
    ['No double entry', 'Every order lands on one live board with New / Preparing / Ready lanes and one-tap moves.'],
    ['No blind waiting', 'The worker computes the ETA; the tracking page updates over SSE without a refresh.'],
    ['No monolith', 'Web, API and worker deploy and scale on their own — the Containers &amp; Microservices topic in practice.'],
  ];
  const body = `
    ${head('01 · Problem &amp; product', 'The canteen queue, replaced by <em>a live order.</em>', 'UBBG’s lunch break is short and the queue is long. Kantin Online turns a pre-order into a live ticket that the student, the kitchen and the cloud all see at the same moment.')}
    <div class="s-grid s-grid-2" style="gap:16px">
      <div class="s-card s-card--cream" style="padding:17px 22px 18px">
        <div class="s-row s-between" style="margin-bottom:11px"><h2 class="s-h2">Before — the lunch rush</h2><span class="s-pill s-pill--red">Pain</span></div>
        <div class="s-col s-gap-10">
          ${before.map(([n, t]) => `<div class="s-row" style="gap:12px"><span class="s-mono-code" style="color:#B4360A;flex:none">${n}</span><span class="s-body" style="font-size:14.5px">${t}</span></div>`).join('')}
        </div>
      </div>
      <div class="s-card s-card--ink" style="padding:17px 22px 18px">
        <div class="s-row s-between" style="margin-bottom:11px"><h2 class="s-h2" style="color:#F7F1E4">After — Kantin Online</h2><span class="s-pill s-pill--dark">Live product</span></div>
        <div class="s-col s-gap-10">
          ${after.map(([n, t]) => `<div class="s-row" style="gap:12px"><span class="s-mono-code" style="color:#F0B24A;flex:none">${n}</span><span class="s-body" style="font-size:14.5px;color:#F7F1E4">${t}</span></div>`).join('')}
        </div>
      </div>
    </div>
    <div class="s-grid s-grid-4" style="gap:14px">
      ${cards.map(([t, d]) => `<div class="s-card" style="padding:14px 16px"><div class="s-h3" style="font-size:16px">${t}</div><div class="s-small" style="margin-top:5px">${d}</div></div>`).join('')}
    </div>
    <div class="s-callout" style="padding:12px 16px;align-items:center">
      <span class="s-pill s-pill--live">Cloud angle</span>
      <div class="s-small" style="flex:1;color:#2F3D35"><b>Three separately deployed parts + one managed queue:</b> Next.js 16 on Vercel Hobby · Express 5 API and Node 22 worker as Docker web services on Render Free · Supabase Postgres + Auth + Storage and Upstash Redis between them — live at <b>g5.cloud-projects.web.id</b>.</div>
    </div>`;
  return slide(2, 'Problem &amp; product', body, 'slide--cream');
}

// ============================================================================
// 03 — Storefront
// ============================================================================
function s3() {
  const feats = [
    ['Real photos', 'Every seeded dish uses a real dish PNG; admin uploads add new photos at runtime'],
    ['Search &amp; chips', '19 dishes · 4 categories · badges, prep-time chips and featured dishes from GET /api/menu'],
    ['Sold-out state', 'Martabak Mini stays visible and cannot be added to the cart'],
    ['Cart &amp; accounts', 'Live subtotal, optional register/login and order history under /akun'],
    ['Mobile-first', 'Thumb-friendly from 360 px up — the same page on every screen'],
  ];
  const body = `
    ${head('02 · Student storefront', 'A storefront that feels like a canteen, <em>not a form.</em>', 'Next.js 16 on Vercel: flat editorial design, real dish photos, optional accounts and a live menu from GET /api/menu.')}
    <div class="s-grid s-grid-2" style="gap:16px">
      ${shot('hero.jpg', 'https://g5.cloud-projects.web.id/', '<b>Hero</b> — flat editorial brand with a real dish photo, today’s canteen status and one primary action: <b>Order now</b>.', 'height:270px')}
      ${shot('menu.jpg', 'https://g5.cloud-projects.web.id/#menu', '<b>Menu</b> — real photos, category chips, search, badges, prep-time chips and rupiah prices; every card has one <b>Add</b> action.', 'height:270px')}
    </div>
    <div class="s-grid s-grid-5" style="gap:11px">
      ${feats.map(([t, d]) => `<div class="s-card" style="padding:11px 13px"><div class="s-h3" style="font-size:14px">${t}</div><div class="s-tiny" style="font-size:10.5px;margin-top:4px">${d}</div></div>`).join('')}
    </div>`;
  return slide(3, 'Student storefront', body);
}

// ============================================================================
// 04 — Checkout & live tracking
// ============================================================================
function s4() {
  const body = `
    ${head('03 · Order &amp; live tracking', 'Order in seconds. <em>Watch it cook live.</em>', 'Guest checkout works in seconds — registering is optional and links the order to your account. Checkout recomputes every price on the server, returns a pickup code and opens /track/[code], live over SSE with polling as the fallback.')}
    <div class="s-grid s-grid-3" style="gap:16px">
      ${shot('cart.jpg', 'https://g5.cloud-projects.web.id/', '<b>Cart</b> — quantity controls, pickup or dine-in, a name and an optional kitchen note; totals are previewed, then recomputed by the API.', 'height:228px')}
      ${shot('confirmed.jpg', 'https://g5.cloud-projects.web.id/', '<b>Order confirmed</b> — pickup code, total to pay at the counter and a direct button to live tracking. Signed-in customers also find it under <b>/akun</b>.', 'height:228px')}
      ${shot('track-ready.jpg', 'https://g5.cloud-projects.web.id/track/K5-3HTR', '<b>Live tracking</b> — stepper, ETA, order summary and audit timeline; when the kitchen marks <b>Ready</b> the page celebrates with the pickup code.', 'height:228px')}
    </div>
    <div class="s-row" style="gap:12px;align-items:stretch">
      <div class="s-card s-card--cream" style="flex:1;padding:11px 14px;display:flex;align-items:center;gap:9px">
        <span class="s-chip"><span class="s-dot s-dot--amber"></span>Received</span><span class="s-arrow">→</span>
        <span class="s-chip"><span class="s-dot s-dot--orange"></span>Preparing</span><span class="s-arrow">→</span>
        <span class="s-chip"><span class="s-dot"></span>Ready</span><span class="s-arrow">→</span>
        <span class="s-chip"><span class="s-dot s-dot--muted"></span>Completed</span>
      </div>
      <div class="s-card" style="flex:1.12;padding:11px 14px;display:flex;align-items:center">
        <div class="s-small" style="font-size:11.5px;color:#5D665F"><b style="color:#17221C">ETA rule:</b> <span class="s-code">clamp(5, 45, max(prep_minutes) + 2 × orders ahead)</span> — written by the worker. Invalid status jumps return <b style="color:#17221C">HTTP 409</b>; cancel is allowed only before <b style="color:#17221C">Ready</b>.</div>
      </div>
    </div>`;
  return slide(4, 'Order &amp; live tracking', body);
}

// ============================================================================
// 05 — Kitchen Console
// ============================================================================
function s5() {
  const feats = [
    ['Staff gate', 'Register as Kitchen staff first; verified e-mail must be in STAFF_EMAILS (fail closed)'],
    ['Orders', 'Auto-refreshing lanes, KPIs, ETA + overdue chips, searchable history'],
    ['Menu + PNG upload', 'Availability switches, price / prep-time edits; add a dish with a PNG photo → Storage'],
    ['System', 'Request pipeline, health cards for API / Postgres / Redis / worker, queue counters'],
    ['CSV export', 'Today · last 7 days · all time — stretch goal 01, one click in the System tab'],
  ];
  const body = `
    ${head('04 · Kitchen Console', 'One live board for <em>the whole kitchen.</em>', 'Staff register as Kitchen staff, get their verified e-mail added to STAFF_EMAILS, then sign in with Supabase Auth at /admin — orders, menu with PNG uploads and system health in one responsive console.')}
    <div class="s-grid s-grid-3" style="gap:16px">
      ${shot('admin-board.jpg', 'https://g5.cloud-projects.web.id/admin', '<b>Orders board</b> — New orders / Preparing / Ready lanes, today’s KPIs and one-tap Start preparing, Mark as ready, Complete pickup, Cancel.', 'height:238px')}
      ${shot('admin-menu.jpg', 'https://g5.cloud-projects.web.id/admin', '<b>Menu</b> — search, category filters, availability switches; edit price, prep time and badges or add a new dish with a PNG photo.', 'height:238px')}
      ${shot('admin-system.jpg', 'https://g5.cloud-projects.web.id/admin', '<b>System</b> — live request pipeline, health of every dependency, worker heartbeat, queue counters and CSV export.', 'height:238px')}
    </div>
    <div class="s-grid s-grid-5" style="gap:10px">
      ${feats.map(([t, d]) => `<div class="s-card" style="padding:10px 12px"><div class="s-label" style="font-size:9.3px;margin-bottom:4px">${t}</div><div class="s-small" style="font-size:10.8px;line-height:1.36">${d}</div></div>`).join('')}
    </div>`;
  return slide(5, 'Kitchen Console', body);
}

// ============================================================================
// 06 — Architecture
// ============================================================================
function s6() {
  const svc = [
    ['Web · Vercel Hobby', 'Storefront + accounts + Console', 'Next.js 16 App Router, React 19; /, /track, /register, /login, /akun, /admin and <b>/health</b> → <b>g5.cloud-projects.web.id</b>'],
    ['API · Render Docker :8080', 'kantin-api-g5 · Express 5', 'REST + SSE + CSV + accounts + PNG uploads; <b>/health</b> checks Postgres + Redis → <b>api-g5.cloud-projects.web.id</b>'],
    ['Worker · Render Docker :8081', 'kantin-worker-g5 · Node 22', 'Stream consumer, ETA, Telegram alerts, heartbeat + counters, own HTTP <b>/health</b> → <b>worker-g5.cloud-projects.web.id</b>'],
    ['Managed data layer', 'Supabase + Upstash · free tiers', 'PostgreSQL 15 (RLS on 6/6, 8 indexes) + Supabase Auth (customer/staff) + Storage bucket <span class="s-code" style="font-size:9px">menu-images</span>; Upstash Redis Streams + Pub/Sub.'],
  ];
  const body = `
    ${head('05 · System architecture', 'Three deployed services, <em>one Redis queue.</em>', 'Vercel Hobby for the web tier, two Docker web services on Render Free, Supabase Postgres + Auth + Storage and Upstash Redis between them.')}
    <div class="s-row" style="gap:16px;align-items:stretch">
      <div style="flex:none;width:690px;background:#F7F1E4;border:1px solid #E3D8C6;border-radius:18px;padding:8px">
        <img src="img/architecture.png" alt="Kantin Online architecture" style="display:block;width:100%;border-radius:12px">
      </div>
      <div class="s-col" style="flex:1;gap:8px;min-width:0">
        ${svc.map(([k, t, d]) => `<div class="s-card" style="padding:9px 13px"><div class="s-label" style="font-size:9.2px;margin-bottom:3px">${k}</div><div class="s-h3" style="font-size:13.8px">${t}</div><div class="s-small" style="font-size:10.6px;line-height:1.36;margin-top:3px">${d}</div></div>`).join('')}
      </div>
    </div>`;
  return slide(6, 'System architecture', body, 'slide--cream');
}

// ============================================================================
// 07 — One order end to end
// ============================================================================
function s7() {
  const steps = [
    ['01 · Checkout', 'POST /api/orders', 'zod validation · optional Bearer → customer_email · prices re-read from menu_items · one transaction: orders + order_items + order_events'],
    ['02 · Enqueue', 'XADD kantin:orders:jobs', 'Job = {orderId, orderCode, enqueuedAt}; queue_state → queued; HTTP 201 returns the pickup code K5-XXXX and first ETA.'],
    ['03 · Process', 'XREADGROUP kitchen-workers', 'Worker reloads the order, recomputes ETA, sends Telegram alert if configured, XACKs and increments processed / failed counters.'],
    ['04 · Move ticket', 'PATCH /api/admin/orders/:code/status', 'Staff Bearer token · verified e-mail must be in STAFF_EMAILS · transition table enforced · timestamps stamped · order_events appended · invalid jump = HTTP 409.'],
    ['05 · Fan-out', 'PUBLISH kantin:orders:events', 'API relay: /api/orders/:code/stream → SSE → /track/[code] updates with no refresh; polling is the fallback.'],
  ];
  const cards = [
    ['Contracts at the edge', 'zod bounds every payload: name ≤ 50, note ≤ 200, qty 1–20, ≤ 20 items, JSON ≤ 64 KB. Uploads: raw PNG ≤ 5 MB, magic bytes checked, staff only.'],
    ['State machine owns status', 'Received → Preparing → Ready → Completed; Cancelled only before Ready. Every move is audited in order_events with actor <i>kitchen</i>.'],
    ['Portable Docker images', 'Multi-stage node:22-alpine, npm ci, dist/index.js, EXPOSE 8080 / 8081 — the same images run on ECS Fargate, Cloud Run or Container Apps.'],
  ];
  const body = `
    ${head('06 · Containers &amp; microservices', 'One order, end to end — <em>API commits, worker reacts.</em>', 'Checkout answers 201 as soon as PostgreSQL commits and the job is on Redis; optional account linking, ETA, alerts and live events happen around a separate worker container.')}
    <div class="s-row" style="gap:9px;align-items:stretch">
      ${steps.map(([k, code, d], i) => `<div class="s-flow-box"${i === 4 ? ' style="background:#17221C;border-color:#17221C;color:#F7F1E4"' : ''}><div class="s-row s-between"><span class="s-pill ${i === 4 ? 's-pill--dark' : 's-pill--live'}" style="font-size:9.5px">${k}</span><span class="s-flow-num" style="${i === 4 ? 'color:#F0B24A' : ''}">0${i + 1}</span></div><div class="s-h3" style="font-size:15.5px;${i === 4 ? 'color:#F7F1E4' : ''}">${['Validate &amp; commit', 'Queue the job', 'Process asynchronously', 'Validate the transition', 'Push live updates'][i]}</div><div class="s-mono-code" style="${i === 4 ? 'color:#F0B24A' : ''}">${code}</div><div class="s-small" style="font-size:11.1px;line-height:1.38;${i === 4 ? 'color:#B8C4BC' : ''}">${d}</div></div>`).join('')}
    </div>
    <div class="s-grid s-grid-3" style="gap:14px">
      ${cards.map(([t, d]) => `<div class="s-card s-card--cream" style="padding:13px 16px"><div class="s-h3" style="font-size:15px">${t}</div><div class="s-small" style="margin-top:5px">${d}</div></div>`).join('')}
    </div>`;
  return slide(7, 'Containers &amp; microservices', body);
}

// ============================================================================
// 08 — Redis Streams & reliability (dark)
// ============================================================================
function s8() {
  const keys = [
    ['kantin:orders:jobs', 'Stream', 'One job per order: <b>{orderId, orderCode, enqueuedAt}</b> — XADD on checkout.'],
    ['kitchen-workers', 'Consumer group', 'XREADGROUP; failures are never XACKed; XAUTOCLAIM reclaims entries idle &gt; 60 s.'],
    ['kantin:orders:events', 'Pub/Sub', 'Fan-out of status events to SSE subscribers (order.created / order.processed / order.status_changed).'],
    ['kantin:worker:heartbeat', 'String + TTL', 'Refreshed every 15 s, expires after 45 s; the API reports heartbeat age.'],
    ['kantin:worker:processed / :failed', 'Counters', 'Incremented per job; shown in System status and worker /health.'],
  ];
  const fails = [
    ['Redis down at checkout', 'Order commits as <b>pending</b>; API still returns 201; the outbox sweeper (every 10 s) processes orders older than 8 s once Redis is reachable.'],
    ['Worker crashes mid-job', 'Message stays in the consumer group pending list; XAUTOCLAIM hands it to a live consumer after 60 s idle.'],
    ['Job delivered twice', 'Processor is idempotent: the queue_state guard writes ETA and timestamps once.'],
    ['Worker goes offline', 'Heartbeat key expires after 45 s; API /health and the System tab show the worker offline.'],
    ['SSE connection drops', 'EventSource reconnects automatically; a polling fallback keeps tracking fresh.'],
  ];
  const notes = [
    ['Overdue sweeper', 'Orders still Received after 10 min get is_flagged = true — swept every 30 s.'],
    ['/health on all three services', 'Web route handler · API checks Postgres + Redis (503 if down) · worker HTTP :8081.'],
    ['No silent failures', 'Structured JSON logs, queue depth, heartbeat age and processed / failed counters.'],
  ];
  const body = `
    ${head('07 · Queue &amp; reliability', 'A queue that <em>retries itself.</em>', 'Redis carries work between API and worker as a Stream with a consumer group, plus Pub/Sub for live events. Every failure mode has a recovery path.')}
    <div class="s-grid s-grid-2" style="gap:16px;align-items:stretch">
      <div class="s-panel-dark">
        <div class="s-row s-between" style="margin-bottom:8px"><h2 class="s-h2" style="font-size:17px">Redis keys — Upstash TLS</h2><span class="s-pill s-pill--dark">Streams + Pub/Sub</span></div>
        <table class="s-tbl s-tbl--dark s-tbl--tight">
          <thead><tr><th style="width:36%">Key / channel</th><th style="width:16%">Type</th><th>Purpose</th></tr></thead>
          <tbody>${keys.map(([k, t, d]) => `<tr><td><span class="s-mono-code" style="color:#F3D2C4;font-size:9.8px">${k}</span></td><td style="color:#B8C4BC;font-size:11px">${t}</td><td>${d}</td></tr>`).join('')}</tbody>
        </table>
      </div>
      <div class="s-panel-dark">
        <div class="s-row s-between" style="margin-bottom:8px"><h2 class="s-h2" style="font-size:17px">When the happy path breaks</h2><span class="s-pill s-pill--amber">Recovery</span></div>
        <table class="s-tbl s-tbl--dark s-tbl--tight">
          <thead><tr><th style="width:31%">Situation</th><th>What the system does</th></tr></thead>
          <tbody>${fails.map(([a, b]) => `<tr><td><b style="color:#F7F1E4">${a}</b></td><td>${b}</td></tr>`).join('')}</tbody>
        </table>
      </div>
    </div>
    <div class="s-grid s-grid-3" style="gap:12px">
      ${notes.map(([t, d]) => `<div class="s-panel-dark" style="padding:10px 14px"><div class="s-label" style="font-size:9.5px;margin-bottom:3px;color:#F0B24A">${t}</div><div class="s-small" style="font-size:11.2px;line-height:1.38">${d}</div></div>`).join('')}
    </div>`;
  return slide(8, 'Queue &amp; reliability', body, 'slide--dark');
}

// ============================================================================
// 09 — Data model & security
// ============================================================================
function s9() {
  const tables = [
    ['categories', '4 menu sections: Mains, Snacks, Drinks, Desserts'],
    ['menu_items', '19 dishes · image_url (real photo), rupiah price, prep minutes, badges, is_available'],
    ['orders', 'order_code, customer_email (nullable), status, totals, ETA, queue_state, is_flagged, timestamps'],
    ['order_items', 'Name + image_url + price snapshot at order time, quantity, line_total, note'],
    ['order_events', 'Append-only audit: from_status → to_status, actor, note'],
    ['notifications', 'Telegram / log delivery record: sent · failed · skipped'],
  ];
  const sec = [
    ['Accounts &amp; staff gate', 'Supabase Auth e-mail + password → Bearer token verified via /auth/v1/user. Customer accounts optional; staff routes also need the verified e-mail in STAFF_EMAILS (fail closed — empty = nobody staff). Staff register first; AUTH_MODE=supabase in production.'],
    ['Row-level security', 'RLS on all six tables. Public SELECT policies exist only on categories and menu_items; orders, order_items, order_events and notifications are default-deny with the anon key.'],
    ['Input, pricing &amp; uploads', 'zod bounds: name ≤ 50, note ≤ 200, qty 1–20, ≤ 20 items, JSON ≤ 64 KB. Totals recomputed from menu_items. PNG uploads: staff only, raw image/png ≤ 5 MB, magic bytes checked → Storage via server-only service key.'],
    ['Secret hygiene', '.env.example lists names only; real values live in Render / Vercel env vars. Service-role key never reaches the browser. Accounts are optional; demo data only — no phone, NIK or payments.'],
  ];
  const body = `
    ${head('08 · Data model &amp; security', 'Six tables, RLS everywhere, <em>prices never trusted.</em>', 'PostgreSQL is the source of truth; the browser sends menu item IDs, quantities and optional account tokens. Every staff request is verified against Supabase Auth and the STAFF_EMAILS allow-list.')}
    <div class="s-grid" style="grid-template-columns:0.92fr 1.08fr;gap:16px;align-items:start">
      <div class="s-card" style="padding:14px 16px 12px">
        <div class="s-row s-between" style="margin-bottom:8px"><h2 class="s-h2" style="font-size:17px">Schema at a glance</h2><span class="s-pill s-pill--done">Supabase PostgreSQL 15</span></div>
        <table class="s-tbl s-tbl--tight">
          <thead><tr><th style="width:31%">Table</th><th>Role</th></tr></thead>
          <tbody>${tables.map(([t, d]) => `<tr><td><span class="s-mono-code" style="color:#17221C;font-size:10.5px;font-weight:700">${t}</span></td><td>${d}</td></tr>`).join('')}</tbody>
        </table>
        <div class="s-tiny" style="font-size:10.3px;margin-top:7px">8 indexes on the hot paths · seed: 4 categories + 19 items · auth: Supabase Auth (customer + staff) · storage: public bucket <span class="s-code">menu-images</span> · migration &amp; seed in <span class="s-code">supabase/</span></div>
      </div>
      <div class="s-grid s-grid-2" style="gap:11px">
        ${sec.map(([t, d], i) => `<div class="s-card s-card--cream" style="padding:11px 14px"><div class="s-row" style="gap:8px;margin-bottom:4px"><span class="s-dot${i === 2 ? ' s-dot--orange' : i === 3 ? ' s-dot--amber' : ''}"></span><div class="s-h3" style="font-size:14px">${t}</div></div><div class="s-small" style="font-size:10.9px;line-height:1.37">${d}</div></div>`).join('')}
      </div>
    </div>
    <div class="s-card s-card--cream" style="padding:9px 14px;display:flex;align-items:center;gap:9px;flex-wrap:wrap">
      <span class="s-pill s-pill--live">State machine</span>
      <span class="s-chip" style="padding:3px 11px 3px 8px;font-size:11px"><span class="s-dot s-dot--amber"></span>Received</span><span class="s-arrow" style="font-size:14px">→</span>
      <span class="s-chip" style="padding:3px 11px 3px 8px;font-size:11px"><span class="s-dot s-dot--orange"></span>Preparing</span><span class="s-arrow" style="font-size:14px">→</span>
      <span class="s-chip" style="padding:3px 11px 3px 8px;font-size:11px"><span class="s-dot"></span>Ready</span><span class="s-arrow" style="font-size:14px">→</span>
      <span class="s-chip" style="padding:3px 11px 3px 8px;font-size:11px"><span class="s-dot s-dot--muted"></span>Completed</span>
      <span class="s-arrow" style="font-size:14px">·</span>
      <span class="s-chip" style="padding:3px 11px 3px 8px;font-size:11px"><span class="s-dot s-dot--red"></span>Cancelled before Ready</span>
      <span class="s-small" style="font-size:11px;margin-left:4px">Invalid jump → <b>HTTP 409</b> · every transition logged in <b>order_events</b></span>
    </div>`;
  return slide(9, 'Data model &amp; security', body);
}

// ============================================================================
// 10 — Cloud mapping
// ============================================================================
function s10() {
  const rows = [
    ['Storefront &amp; SSR', 'Vercel Hobby (Next.js 16)', 'Amplify Hosting or S3 + CloudFront', 'Firebase Hosting / Cloud Run', 'Static Web Apps + Front Door'],
    ['Orders API container', 'Render Web Service (Docker)', 'ECS on Fargate + ALB', 'Cloud Run', 'Azure Container Apps'],
    ['Kitchen worker container', 'Render Web Service (Docker)', 'ECS Fargate service (no ALB)', 'Cloud Run worker pool', 'Container Apps + KEDA'],
    ['Queue + pub/sub', 'Upstash Redis Streams + Pub/Sub', 'ElastiCache for Redis (or SQS + SNS)', 'Memorystore for Redis (or Pub/Sub)', 'Azure Cache for Redis (or Service Bus)'],
    ['Managed database', 'Supabase PostgreSQL 15', 'RDS for PostgreSQL', 'Cloud SQL for PostgreSQL', 'Azure DB for PostgreSQL – Flexible'],
    ['Customer &amp; staff accounts', 'Supabase Auth + <span class="s-code" style="font-size:9.5px">STAFF_EMAILS</span> allow-list', 'Amazon Cognito user pool', 'Identity Platform', 'Entra External ID'],
    ['Dish photo uploads', 'Supabase Storage bucket <span class="s-code" style="font-size:9.5px">menu-images</span>', 'S3 + CloudFront', 'Cloud Storage + Cloud CDN', 'Blob Storage + Front Door'],
    ['Secrets', 'Render env groups + Vercel env', 'Secrets Manager + SSM', 'Secret Manager', 'Azure Key Vault'],
    ['Logs, DNS &amp; TLS', 'JSON logs + /health · portal CNAMEs', 'CloudWatch + Route 53 + ACM', 'Cloud Logging + Cloud DNS + certs', 'Azure Monitor + Azure DNS + certs'],
  ];
  const body = `
    ${head('09 · Cloud mapping', 'The same design on <em>AWS, GCP or Azure.</em>', 'Nothing is locked in: the containers are portable as-is, and every managed capability — database, auth, dish photo storage, queue — has a like-for-like service on the three big clouds.')}
    <div class="s-card" style="padding:9px 16px 7px">
      <table class="s-tbl" style="font-size:11.6px;line-height:1.28">
        <thead><tr><th style="width:15%">Capability</th><th style="width:21%">Kantin Online today</th><th style="width:22%">Amazon Web Services</th><th style="width:21%">Google Cloud</th><th>Microsoft Azure</th></tr></thead>
        <tbody>${rows.map(([c, o, a, g, z]) => `<tr><td><b>${c}</b></td><td>${o}</td><td>${a}</td><td>${g}</td><td>${z}</td></tr>`).join('')}</tbody>
      </table>
    </div>
    <div class="s-grid s-grid-2" style="gap:14px">
      <div class="s-callout" style="padding:11px 15px"><div class="s-small" style="font-size:11.8px;color:#2F3D35"><b>Container equivalence.</b> The two Dockerfiles deploy unchanged to ECS Fargate, Cloud Run or Azure Container Apps; only environment variables and the /health path change.</div></div>
      <div class="s-callout" style="padding:11px 15px;background:#F8E8C8;border-color:#F0B24A"><div class="s-small" style="font-size:11.8px;color:#2F3D35"><b>App Runner note.</b> AWS App Runner closed to new customers on <b>31 March 2026</b> — a new AWS build in 2026 uses ECS Fargate + ALB, which is what we priced on the next slide.</div></div>
    </div>`;
  return slide(10, 'Cloud mapping', body);
}

// ============================================================================
// 11 — Cost estimate
// ============================================================================
function s11() {
  const costs = [
    ['ECS Fargate · 2 tasks (0.25 vCPU · 0.5 GB)', '$18.02'],
    ['Application Load Balancer · 1 ALB, ~1 LCU/h', '$22.27'],
    ['NAT Gateway · 1 gateway, 10 GB processed', '$33.30'],
    ['RDS PostgreSQL · db.t4g.micro, 20 GB gp3', '$13.98'],
    ['ElastiCache Redis · cache.t4g.micro, 1 node', '$11.68'],
    ['Secrets Manager · 2 secrets', '$0.80'],
    ['Route 53 · 1 hosted zone + ~1M queries', '$0.90'],
    ['CloudWatch Logs · 5 GB ingested', '$2.50'],
    ['Amazon ECR · 0.5 GB image storage', '$0.05'],
  ];
  const variants = [
    ['A · Fully AWS-native, private subnets', 100, '$103.50', ''],
    ['B · Public subnets, no NAT Gateway', 68, '$70.20', ''],
    ['C · Hybrid: Supabase + Upstash free', 43, '$44.50', ''],
    ['D · What Kantin Online pays today', 2, '$0.00', 's-bar--green'],
  ];
  const free = [
    ['Vercel Hobby', '100 GB transfer · 1M edge requests · 6,000 build min / month'],
    ['Render Free × 2', '750 instance-hours shared · sleeps after 15 idle min (~1 min cold start)'],
    ['Supabase Free', '500 MB DB · 5 GB egress · 1 GB Storage (menu-images) · 50k MAU · pauses after ~1 week idle'],
    ['Upstash Free', '10,000 commands/day · 256 MB · ~10–15 Redis commands per order'],
  ];
  const body = `
    ${head('10 · Cost estimate', '$103.50 on AWS. <em>$0 in production.</em>', 'Reference: fully AWS-native pilot in us-east-1, on-demand Linux, 730 hours/month, public list prices (December 2026), no credits or Savings Plans.')}
    <div class="s-grid" style="grid-template-columns:1.04fr 0.96fr;gap:16px;align-items:start">
      <div class="s-card" style="padding:12px 16px 10px">
        <div class="s-row s-between" style="margin-bottom:5px"><h2 class="s-h2" style="font-size:16.5px">AWS reference bill — Variant A</h2><span class="s-pill s-pill--ghost">USD / month</span></div>
        <table class="s-tbl" style="font-size:12px;line-height:1.3">
          <tbody>
            ${costs.map(([c, v]) => `<tr><td style="padding:5.5px 8px">${c}</td><td class="r" style="padding:5.5px 8px"><b>${v}</b></td></tr>`).join('')}
            <tr class="total"><td style="padding:7px 8px">Total — Linux, on-demand, no credits</td><td class="r" style="padding:7px 8px">≈ $103.50</td></tr>
          </tbody>
        </table>
        <div class="s-tiny" style="font-size:10px;margin-top:5px">Excluded as negligible: data transfer beyond 100 GB, CloudWatch alarms (first 10 free), ACM certificates, KMS keys, Telegram traffic. Inputs + calculator steps: docs/cloud-mapping.md</div>
      </div>
      <div class="s-col" style="gap:11px;min-width:0">
        <div class="s-card s-card--cream" style="padding:12px 16px 13px">
          <div class="s-row s-between" style="margin-bottom:9px"><h2 class="s-h2" style="font-size:16.5px">Four ways to run it</h2><span class="s-pill s-pill--ghost">USD / month</span></div>
          <div class="s-col" style="gap:8px">
            ${variants.map(([l, w, v, c]) => sBar(l, w, v, c)).join('')}
          </div>
        </div>
        <div class="s-card" style="padding:11px 16px 12px">
          <div class="s-row s-between" style="margin-bottom:6px"><h2 class="s-h2" style="font-size:16.5px">Why the real bill is $0</h2><span class="s-pill s-pill--done">Free tiers</span></div>
          <div class="s-col" style="gap:5px">
            ${free.map(([t, d]) => `<div class="s-small" style="font-size:11.3px;line-height:1.35"><b>${t}</b> — ${d}</div>`).join('')}
          </div>
        </div>
      </div>
    </div>
    <div class="s-small" style="font-size:11.5px;color:#5D665F"><b>Reproduce it:</b> open the AWS Pricing Calculator for us-east-1 (links for AWS, Google Cloud and Azure in <span class="s-code">docs/cloud-mapping.md</span>) and enter the nine line items. GCP and Azure land in the same order of magnitude — Cloud Run + Cloud SQL / Container Apps + Flexible Server.</div>`;
  return slide(11, 'Cost estimate', body);
}

// ============================================================================
// 12 — CI/CD & deployment
// ============================================================================
function s12() {
  const flow = [
    ['git', 'Push to main', 'Small conventional commits; every member authors their own commits under their GitHub identity.'],
    ['CI', 'GitHub Actions', 'Jobs api, worker, web and docker on Node 22: typecheck, 27 tests, builds and both Docker images.'],
    ['web', 'Vercel auto-deploy', 'Root Directory apps/web → Next.js 16 production build; pull requests get preview URLs.'],
    ['Docker', 'Render Blueprint', 'render.yaml creates kantin-api-g5 + kantin-worker-g5: free plan, Singapore, /health, auto-deploy.'],
    ['TLS', 'HTTPS custom domains', 'Portal CNAMEs → g5 · api-g5 · worker-g5.cloud-projects.web.id with managed certificates.'],
  ];
  const domains = [
    ['g5.cloud-projects.web.id', 'cname.vercel-dns.com', 'Vercel'],
    ['api-g5.cloud-projects.web.id', 'kantin-api-g5.onrender.com', 'Render'],
    ['worker-g5.cloud-projects.web.id', 'kantin-worker-g5.onrender.com', 'Render'],
  ];
  const envNames = ['DATABASE_URL', 'REDIS_URL', 'SUPABASE_URL', 'SUPABASE_ANON_KEY', 'SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_STORAGE_BUCKET=menu-images', 'STAFF_EMAILS', 'TELEGRAM_BOT_TOKEN', 'TELEGRAM_CHAT_ID', 'AUTH_MODE=supabase', 'CORS_ORIGINS', 'NEXT_PUBLIC_API_URL', 'NEXT_PUBLIC_AUTH_MODE=supabase', 'NEXT_PUBLIC_SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_ANON_KEY'];
  const body = `
    ${head('11 · CI/CD &amp; deployment', 'Push to <em>main</em> — three services ship themselves.', 'One repository, three independent apps. GitHub Actions gates every push; Vercel and Render auto-deploy main from the same commit.')}
    <div class="s-row" style="gap:7px;align-items:stretch">
      ${flow.map(([pillTxt, t, d], i) => `<div class="s-flow-card" style="padding:9px 11px"><span class="s-pill ${i === 4 ? 's-pill--live' : 's-pill--ghost'}" style="font-size:9px">${pillTxt}</span><div class="s-h3" style="font-size:14px;margin-top:5px">${t}</div><div class="s-small" style="font-size:10.8px;line-height:1.35;margin-top:3px">${d}</div></div>${i < 4 ? '<span class="s-arrow" style="display:flex;align-items:center;font-size:15px">→</span>' : ''}`).join('')}
    </div>
    <div class="s-grid" style="grid-template-columns:1.08fr 0.92fr;gap:14px;align-items:stretch">
      <div class="s-card" style="padding:11px 15px 8px">
        <div class="s-row s-between" style="margin-bottom:4px"><h2 class="s-h2" style="font-size:16px">Domains &amp; CNAME targets</h2><span class="s-pill s-pill--ghost">Portal records</span></div>
        <table class="s-tbl s-tbl--tight" style="font-size:11.5px">
          <thead><tr><th>Host</th><th>CNAME target</th><th style="width:20%">Terminated by</th></tr></thead>
          <tbody>${domains.map(([h, c, w]) => `<tr><td><span class="s-mono-code" style="font-size:10px;color:#17221C">${h}</span></td><td><span class="s-mono-code" style="font-size:10px;color:#17221C">${c}</span></td><td>${w}</td></tr>`).join('')}</tbody>
        </table>
      </div>
      <div class="s-card s-card--cream" style="padding:11px 15px 10px">
        <div class="s-row s-between" style="margin-bottom:5px"><h2 class="s-h2" style="font-size:16px">Secrets live in env vars only</h2><span class="s-pill s-pill--done">.env.example committed</span></div>
        <div class="s-small" style="font-size:11.3px;line-height:1.38">Real values sit in Render env group <b>kantin-shared-g5</b> and Vercel project env; local <span class="s-code">.env*</span> files are git-ignored. Names only in Git:</div>
        <div class="s-row s-wrap" style="gap:4px;margin-top:5px">${envNames.map((n) => `<span class="s-mono-code" style="font-size:8.8px;background:#EFE6D3;border:1px solid #E3D8C6;border-radius:5px;padding:1px 5px;color:#5D665F">${n}</span>`).join('')}<span class="s-mono-code" style="font-size:9px;color:#8A958B;padding:1px 3px">…</span></div>
      </div>
    </div>
    <div class="s-callout" style="padding:10px 15px;align-items:center;gap:12px">
      <span class="s-pill s-pill--amber">Runbook</span>
      <div class="s-small" style="font-size:11.5px;color:#2F3D35;flex:1"><b>Supabase</b> (migration + seed + public bucket <span class="s-code">menu-images</span> + e-mail sign-ups) → staff registers at <span class="s-code">/register?role=staff</span> → e-mail added to <span class="s-code">STAFF_EMAILS</span> → <b>Upstash Redis</b> → <b>Render Blueprint</b> → <b>Vercel</b> (root apps/web) → <b>portal CNAMEs</b> → smoke-test accounts, PNG upload, /health and one order. Local demo: <span class="s-code">npm run demo:api</span> + <span class="s-code">npm run dev:web</span>.</div>
    </div>`;
  return slide(12, 'CI/CD &amp; deployment', body);
}

// ============================================================================
// 13 — Stretch goals & quality
// ============================================================================
function s13() {
  const qa = [
    ['API tests', 'Vitest + HTTP', '21 / 21'],
    ['Worker tests', 'Vitest', '6 / 6'],
    ['Typecheck + build', 'tsc · next build', '3 apps'],
    ['E2E smoke', 'Playwright', 'Passed'],
    ['GitHub Actions CI', '4 jobs · Node 22', 'Green'],
  ];
  const rel = [
    ['Heartbeat with TTL', 'worker refreshes every 15 s, expires after 45 s'],
    ['Outbox + overdue sweepers', 'pending orders retried; Received &gt; 10 min flagged'],
    ['At-least-once + idempotent', 'XAUTOCLAIM retries, queue_state guards double work'],
    ['Live updates that degrade', 'SSE keep-alive 15 s + polling fallback'],
  ];
  const body = `
    ${head('12 · Stretch goals &amp; quality', 'Beyond the brief: <em>CSV export + Telegram alerts.</em>', 'Both optional extras in the guide are implemented, wired into the product and covered by tests.')}
    <div class="s-grid s-grid-2" style="gap:14px">
      <div class="s-card s-card--ink" style="padding:14px 18px">
        <div class="s-row s-between" style="margin-bottom:6px"><div class="s-row" style="gap:11px"><span class="s-avatar" style="width:34px;height:34px;font-size:12px">CSV</span><h2 class="s-h2" style="font-size:17px;color:#F7F1E4">Operational reporting</h2></div><span class="s-pill s-pill--dark">Stretch 01</span></div>
        <div class="s-small" style="color:#F7F1E4;font-size:12px;line-height:1.45"><b>GET /api/admin/orders/export.csv</b> and the System tab button: one row per order with totals, status and WIB timestamps for <b>today</b>, the <b>last 7 days</b> or <b>all time</b>. RFC 4180 escaping, UTF-8 BOM for Excel &amp; Sheets, staff token required, account e-mails excluded, <span class="s-code" style="background:#25352C;border-color:#3A4A40;color:#F3D2C4">Content-Disposition</span> filename exposed via CORS.</div>
      </div>
      <div class="s-card s-card--ink" style="padding:14px 18px">
        <div class="s-row s-between" style="margin-bottom:6px"><div class="s-row" style="gap:11px"><span class="s-avatar" style="width:34px;height:34px;font-size:12px;background:#1F5D42">TG</span><h2 class="s-h2" style="font-size:17px;color:#F7F1E4">Kitchen alerts on Telegram</h2></div><span class="s-pill s-pill--dark">Stretch 02</span></div>
        <div class="s-small" style="color:#F7F1E4;font-size:12px;line-height:1.45">With <b>TELEGRAM_BOT_TOKEN</b> and <b>TELEGRAM_CHAT_ID</b> set, the worker sends an HTML-escaped alert per new order — items, total, ETA and note — and records every attempt in <b>notifications</b> as <b>sent</b>, <b>failed</b> or <b>skipped</b>. Without tokens orders still flow; the attempt is logged as skipped.</div>
      </div>
    </div>
    <div class="s-grid" style="grid-template-columns:1fr 1fr;gap:14px;align-items:start">
      <div class="s-card" style="padding:11px 15px 8px">
        <div class="s-row s-between" style="margin-bottom:4px"><h2 class="s-h2" style="font-size:16px">Quality gates — run locally and in CI</h2><span class="s-pill s-pill--done">27 tests + E2E</span></div>
        <table class="s-tbl s-tbl--tight" style="font-size:11.5px">
          <thead><tr><th style="width:30%">Check</th><th style="width:26%">Tool</th><th>Result</th></tr></thead>
          <tbody>${qa.map(([a, b, c]) => `<tr><td><b>${a}</b></td><td>${b}</td><td><span class="s-pill s-pill--done" style="font-size:9px">${c}</span></td></tr>`).join('')}</tbody>
        </table>
      </div>
      <div class="s-card s-card--cream" style="padding:11px 15px 10px">
        <div class="s-row s-between" style="margin-bottom:6px"><h2 class="s-h2" style="font-size:16px">Reliability &amp; honest next steps</h2><span class="s-pill s-pill--amber">Q&amp;A ready</span></div>
        <div class="s-col" style="gap:4px">
          ${rel.map(([t, d]) => `<div class="s-small" style="font-size:11.3px;line-height:1.35"><b>${t}</b> — ${d}</div>`).join('')}
        </div>
        <div class="s-small" style="font-size:11px;line-height:1.38;color:#5D665F;margin-top:6px;padding-top:6px;border-top:1px solid #E3D8C6"><b>Next:</b> rate limiting, finer-grained staff roles (admin vs kitchen), paid always-on instances + backups, image re-encoding, queue adapter to SQS / Pub/Sub.</div>
      </div>
    </div>`;
  return slide(13, 'Stretch goals &amp; quality', body);
}

// ============================================================================
// 14 — Team, contribution & Q&A (dark)
// ============================================================================
function s14() {
  const owned = [
    ['Database + Supabase Storage', 'Orders API + accounts', 'Infrastructure &amp; CI/CD'],
    ['Brand &amp; design system', 'Storefront + accounts UI', 'Kitchen Console + PNG upload'],
    ['Kitchen worker', 'QA &amp; E2E', 'Architecture diagram'],
    ['Cloud mapping &amp; cost', 'Deployment runbook', 'Docs, report &amp; slides'],
  ];
  const run = [
    ['Member 1', '3.5 min', 'Opening + student journey (optional account, tracking, /akun)'],
    ['Member 2', '2.5 min', 'Kitchen Console: staff gate, board, PNG upload, system, CSV'],
    ['Member 3', '2.5 min', 'Architecture, Redis Streams, failure handling'],
    ['Member 4', '2.5 min', 'Cloud mapping, cost, CI/CD, close'],
    ['All four', '3 min', 'Q&amp;A — every member answers at least one question'],
  ];
  const body = `
    ${head('13 · Team &amp; Q&amp;A', 'Built by Group 5 — <em>ask us anything.</em>', 'Four members, every one speaks and answers. Area ownership and commit evidence live in docs/CONTRIBUTION_LOG.md and page 11 of the report.')}
    <div class="s-grid s-grid-4" style="gap:12px">
      ${members.map((m, i) => `<div class="s-panel-dark" style="padding:13px 14px"><div class="s-row s-between" style="margin-bottom:8px"><div class="s-avatar">${esc(initials[i])}</div><span class="s-pill s-pill--dark">0${i + 1}</span></div><div style="font-family:'Bricolage Grotesque',sans-serif;font-weight:700;font-size:14.5px;line-height:1.2;color:#F7F1E4">${m.name}</div><div style="font-size:10.3px;line-height:1.4;color:#F0B24A;margin-top:3px">${m.role}<br><span style="color:#B8C4BC">NIM ${m.nim} · ${m.github}</span></div><div style="font-size:10.8px;line-height:1.5;color:#CFDCD3;margin-top:7px;padding-top:7px;border-top:1px solid #33443A">${owned[i].map((o) => '• ' + o).join('<br>')}</div></div>`).join('')}
    </div>
    <div class="s-grid" style="grid-template-columns:1.04fr 0.96fr;gap:14px;align-items:stretch">
      <div class="s-panel-dark" style="padding:12px 16px">
        <div class="s-row s-between" style="margin-bottom:6px"><h2 class="s-h2" style="font-size:16px">15-minute run of show</h2><span class="s-pill s-pill--dark">8 demo · 4 architecture · 3 Q&amp;A</span></div>
        <table class="s-tbl s-tbl--dark s-tbl--tight" style="font-size:11.3px">
          <tbody>${run.map(([who, time, what]) => `<tr><td style="width:21%;white-space:nowrap"><b style="color:#F0B24A">${who}</b></td><td style="width:13%;white-space:nowrap;color:#B8C4BC">${time}</td><td>${what}</td></tr>`).join('')}</tbody>
        </table>
      </div>
      <div class="s-panel-dark" style="padding:12px 16px;display:flex;flex-direction:column;justify-content:space-between">
        <div>
          <div class="s-pill s-pill--dark" style="margin-bottom:6px">Thank you — questions?</div>
          <div style="font-family:'Bricolage Grotesque',sans-serif;font-weight:800;font-size:25px;line-height:1.08;color:#F7F1E4">Warm the URLs,<br>then <em style="font-style:normal;color:#C8451B">ask us anything.</em></div>
        </div>
        <div style="font-size:11.3px;line-height:1.65;color:#B8C4BC;margin-top:8px">
          <b style="color:#F7F1E4">g5.cloud-projects.web.id</b> · <b style="color:#F7F1E4">api-g5.cloud-projects.web.id/health</b> · <b style="color:#F7F1E4">worker-g5.cloud-projects.web.id/health</b><br>
          <b style="color:#F7F1E4">github.com/klaud-ubbg/grup-5-kantin-online</b> — README, .env.example, report PDF and these slides.<br>
          <span style="color:#F0B24A">Render Free sleeps after 15 idle minutes — open all three /health URLs 10 minutes before joining Zoom.</span>
        </div>
      </div>
    </div>`;
  return slide(14, 'Team &amp; Q&amp;A', body, 'slide--dark');
}

// ============================================================================
// Build
// ============================================================================
const slides = [s1(), s2(), s3(), s4(), s5(), s6(), s7(), s8(), s9(), s10(), s11(), s12(), s13(), s14()];
if (slides.length !== TOTAL_SLIDES) throw new Error(`Expected ${TOTAL_SLIDES} slides, assembled ${slides.length}.`);

await prepareAssets();
fs.mkdirSync(OUT_DIR, { recursive: true });
fs.mkdirSync(BUILD_DIR, { recursive: true });

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${esc(config.slidesTitle)}</title>
<meta name="author" content="Group 5 — Cloud Computing ILKOM REG-01 UBBG">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="${FONTS}" rel="stylesheet">
<style>${REPORT_CSS}${SLIDE_CSS}</style>
</head>
<body>
${slides.join('\n')}
</body>
</html>`;

fs.writeFileSync(HTML_PATH, html, 'utf8');

const browser = await chromium.launch({ executablePath: CHROME });
const page = await browser.newPage({ viewport: { width: 1400, height: 900 }, deviceScaleFactor: 1 });
const failures = [];
page.on('requestfailed', (req) => failures.push(`${req.url()} — ${req.failure()?.errorText}`));
await page.goto(pathToFileURL(HTML_PATH).href, { waitUntil: 'networkidle', timeout: 120000 });
await page.evaluate(async () => {
  await document.fonts.ready;
  await Promise.all([...document.images].map((img) => (img.complete ? Promise.resolve() : new Promise((resolve) => { img.onload = resolve; img.onerror = resolve; }))));
});
await page.waitForTimeout(400);

const audit = await page.evaluate(() => {
  const fonts = {
    display: document.fonts.check('800 24px "Bricolage Grotesque"'),
    body: document.fonts.check('600 12px "Plus Jakarta Sans"'),
    mono: document.fonts.check('700 10px "JetBrains Mono"'),
  };
  const broken = [...document.images].filter((img) => !img.complete || img.naturalWidth === 0).map((img) => img.getAttribute('src'));
  const slides = [...document.querySelectorAll('section.slide')].map((el, i) => {
    const body = el.querySelector(':scope > .slide__body');
    const slideOverflow = el.scrollHeight - el.clientHeight;
    const bodyOverflow = body ? body.scrollHeight - body.clientHeight : 0;
    const bodyRect = body ? body.getBoundingClientRect() : null;
    let lowest = 0;
    if (bodyRect) {
      for (const child of body.children) {
        const r = child.getBoundingClientRect();
        if (r.bottom > lowest) lowest = r.bottom;
      }
    }
    return { n: i + 1, slideOverflow, bodyOverflow, spill: Math.round(lowest - (bodyRect ? bodyRect.bottom : 0)), height: Math.round(el.getBoundingClientRect().height) };
  });
  return { fonts, broken, slides };
});

console.log(`Slides HTML: ${slides.length} slides · fonts ${JSON.stringify(audit.fonts)} · broken images: ${audit.broken.length ? audit.broken.join(', ') : 'none'}`);
for (const s of audit.slides) {
  const flag = s.slideOverflow > 1 || s.bodyOverflow > 1 ? '  <-- OVERFLOW' : '';
  console.log(`  slide ${String(s.n).padStart(2, '0')}: height ${s.height}px · slide overflow ${s.slideOverflow}px · body overflow ${s.bodyOverflow}px · spill ${s.spill}px${flag}`);
}
const overflows = audit.slides.filter((s) => s.slideOverflow > 1 || s.bodyOverflow > 1);
if (failures.length) console.log(`Request failures:\n  ${failures.join('\n  ')}`);

if (WANT_PREVIEW) {
  fs.mkdirSync(PREVIEW_DIR, { recursive: true });
  const preview = await browser.newPage({ viewport: { width: 1320, height: 800 }, deviceScaleFactor: 1 });
  await preview.goto(pathToFileURL(HTML_PATH).href, { waitUntil: 'networkidle', timeout: 120000 });
  await preview.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].map((img) => (img.complete ? Promise.resolve() : new Promise((resolve) => { img.onload = resolve; img.onerror = resolve; }))));
  });
  const count = await preview.locator('section.slide').count();
  for (let i = 0; i < count; i++) {
    await preview.locator('section.slide').nth(i).screenshot({ path: path.join(PREVIEW_DIR, `slide-${String(i + 1).padStart(2, '0')}.png`) });
  }
  await preview.close();
  console.log(`Previews: ${path.relative(ROOT, PREVIEW_DIR)} (${count} PNGs)`);
}

await page.emulateMedia({ media: 'print' });
await page.pdf({ path: OUT_PDF, printBackground: true, preferCSSPageSize: true, margin: { top: '0', right: '0', bottom: '0', left: '0' } });
await browser.close();

const pdfBytes = fs.readFileSync(OUT_PDF);
const pdf = await PDFDocument.load(pdfBytes);
const count = pdf.getPageCount();
const size = (await pdf.getPage(0)).getSize();
console.log(`PDF: ${path.relative(ROOT, OUT_PDF)} · ${count} pages · ${(pdfBytes.length / 1024).toFixed(0)} KB · page ${(size.width / 72 * 25.4).toFixed(1)} × ${(size.height / 72 * 25.4).toFixed(1)} mm (${Math.round(size.width)} × ${Math.round(size.height)} pt)`);
if (count !== TOTAL_SLIDES) console.warn(`WARNING: PDF has ${count} pages, expected ${TOTAL_SLIDES}.`);
if (overflows.length) console.warn(`WARNING: ${overflows.length} slide(s) overflow in the browser layout — inspect previews: ${overflows.map((s) => s.n).join(', ')}.`);
if (!audit.fonts.display || !audit.fonts.body || !audit.fonts.mono) console.warn('WARNING: a webfont did not load; layout may differ. Check the network connection to fonts.googleapis.com.');
if (config.hasPlaceholders) console.log('NOTE: team names are still placeholders — edit tools/report-config.mjs, then run `npm run docs:slides` again.');
