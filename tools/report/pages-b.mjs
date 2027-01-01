// Report pages 03–04: Product & user journey + System architecture.
import { frame, eyebrow, fig, browser, stepper, flow, pill } from './kit.mjs';

function product() {
  const body = `
    <div class="head">
      ${eyebrow('02 · Product &amp; user journey')}
      <h1 class="title">From “what’s for lunch?” to <em>“K5-3HTR is ready.”</em></h1>
      <p class="sub">The product is one responsive web app with four surfaces: the <b>storefront</b> where students order, <b>/track</b> where they follow a live ticket, optional <b>accounts</b> (<span class="code">/register</span> · <span class="code">/login</span> · <span class="code">/akun</span>) that keep order history, and the <b>Kitchen Console</b> at <span class="code">/admin</span> where staff run the queue. Every screen shares one flat editorial system: cream <span class="code">#F7F1E4</span>, ink <span class="code">#17221C</span>, deep green <span class="code">#1F5D42</span>, terracotta <span class="code">#C8451B</span> and amber <span class="code">#F0B24A</span>, set in Bricolage Grotesque, Plus Jakarta Sans and JetBrains Mono.</p>
    </div>

    <div class="g2" style="grid-template-columns:1.28fr 0.72fr;align-items:start">
      ${fig('hero.jpg', 'Storefront hero', 'live at <span class="code">g5.cloud-projects.web.id</span> — flat editorial brand, real dish photography, the promise “Skip the queue”, today’s canteen status and one primary call to action.', { url: 'https://g5.cloud-projects.web.id/' })}
      <div class="stack">
        <div class="row between"><h2 class="h2">The four-step journey</h2><span class="pill pill--ghost">Customer</span></div>
        ${[
          ['01', 'Browse the live menu', 'Real dish photos, category chips, search, rupiah prices and sold-out state from <span class="code">GET /api/menu</span>. Register or sign in only if you want order history.'],
          ['02', 'Build a cart &amp; check out', 'Pickup or dine-in, name and an optional kitchen note. The API recalculates every line price from the database; a Bearer token optionally links the order to your account.'],
          ['03', 'Get a pickup code', 'A short code such as <span class="code">K5-7Q2M</span> plus the first ETA estimate, with a link to <span class="code">/track/[code]</span>; signed-in customers also see it under <span class="code">/akun</span>.'],
          ['04', 'Track live &amp; collect', 'Server-Sent Events push each status change; a polling fallback keeps the page fresh. When the kitchen marks <b>Ready</b>, the page celebrates and shows the pickup code.'],
        ].map(([n, t, d]) => `<div class="card card--tight"><div class="row row--top" style="gap:2.4mm"><div class="step__dot ${n === '03' ? 'step--orange' : ''}" style="${n === '02' || n === '04' ? 'background:#F0B24A;color:#17221C' : n === '03' ? 'background:#C8451B;color:#FFFCF5' : ''}">${n}</div><div><div class="h3">${t}</div><div class="tiny muted" style="margin-top:0.6mm">${d}</div></div></div></div>`).join('')}
        <div class="callout callout--green" style="padding:1.7mm 2.4mm"><div class="tiny"><b>Staff path:</b> register once at <span class="code">/register?role=staff</span> → verified e-mail is added to <span class="code">STAFF_EMAILS</span> → sign in at <span class="code">/admin</span>.</div></div>
      </div>
    </div>

    <div class="card card--cream" style="padding:3.2mm 3.8mm 3mm">
      <div class="row between" style="margin-bottom:2.6mm"><h2 class="h2">Order lifecycle every ticket follows</h2><span class="tiny muted">Enforced by <span class="code">apps/api/src/lib/status.ts</span> · staff actor = <span class="code">kitchen</span></span></div>
      ${stepper([
        { num: '1', name: 'Received', meta: 'Order committed, ticket appears in “New orders”. ETA suggested from prep minutes. Queue job processed in the background.' },
        { num: '2', cls: 'step--orange', name: 'Preparing', meta: 'Kitchen starts cooking. <span class="code">preparing_at</span> stamped, event logged, live page updates.' },
        { num: '3', cls: 'step--green', name: 'Ready', meta: 'Food is at the counter. <span class="code">ready_at</span> stamped, customer sees the pickup code and celebration.' },
        { num: '4', cls: 'step--muted', name: 'Completed', meta: 'Handed over and closed. Moves to history, counts toward revenue; excluded from active KPIs.' },
      ])}
      <div class="row" style="margin-top:2.6mm;gap:2mm"><span class="pill pill--red">Cancelled</span><span class="tiny muted">Allowed only before <b>Ready</b> (from Received or Preparing). Cancelled tickets stay in history, never count toward revenue, and emit the same event + audit trail.</span></div>
    </div>

    <div class="g2" style="align-items:start">
      ${fig('cart.jpg', 'Cart drawer', 'quantity controls, live subtotal and kitchen note before checkout.', { url: 'https://g5.cloud-projects.web.id/#menu' })}
      ${fig('confirmed.jpg', 'Order confirmed', 'pickup code, ETA and a direct link to the live tracking page.', { url: 'https://g5.cloud-projects.web.id/track' })}
    </div>`;
  return frame(3, body);
}

function architecture() {
  const servers = [
    ['Vercel · Hobby', 'Storefront + accounts + Console', 'Next.js 16 App Router, React 19, server route <span class="code">/health</span>; hosts <span class="code">/</span>, <span class="code">/track</span>, <span class="code">/register</span>, <span class="code">/login</span>, <span class="code">/akun</span>, <span class="code">/admin</span>; served at <b>g5.cloud-projects.web.id</b>.'],
    ['Render · Docker · 8080', 'kantin-api-g5', 'Express 5 (TypeScript → <span class="code">dist/</span>): REST, SSE stream, CSV export, customer/staff auth, PNG uploads, SQL migrations; <span class="code">GET /health</span> checks Postgres + Redis and returns 503 if either is down.'],
    ['Render · Docker · 8081', 'kantin-worker-g5', 'Node 22 Redis Streams consumer (<span class="code">XREADGROUP</span>, <span class="code">XACK</span>, <span class="code">XAUTOCLAIM</span>), ETA calculation, Telegram notifier, heartbeat + counters, own HTTP <span class="code">/health</span>.'],
    ['Supabase + Upstash', 'Managed data layer', 'Supabase PostgreSQL 15 (six tables, RLS on all, 8 indexes, TLS via session pooler), Supabase Auth (customer + staff accounts), Supabase Storage (public <span class="code">menu-images</span> bucket) and Upstash Redis over TLS — free tiers.'],
  ];
  const keys = [
    ['<span class="code">kantin:orders:jobs</span>', 'Stream', 'Queue between API and worker: <span class="code">XADD</span> on checkout, read by consumer group <span class="code">kitchen-workers</span>.'],
    ['<span class="code">kantin:worker:heartbeat</span>', 'String', 'Refreshed every 15 s with a 45 s TTL; the API reports its age as “heartbeat age”.'],
    ['<span class="code">kantin:worker:processed</span> <span class="code">kantin:worker:failed</span>', 'Counter', 'Two keys, incremented after each completed or failed job; shown in System status.'],
    ['<span class="code">kantin:orders:events</span>', 'Pub/Sub', 'Published after each committed status change; relayed to tracking pages as SSE.'],
  ];
  const body = `
    <div class="head">
      ${eyebrow('03 · System architecture')}
      <h1 class="title">Three small services, <em>one Redis queue.</em></h1>
      <p class="sub">The topic for Group 5 is <b>Containers &amp; Microservices</b>. Rather than one monolith, each concern is deployed on its own — Vercel for the web tier, Docker containers on Render for the API and worker — and the two back-end services are decoupled by a managed Redis Stream as the work queue between them.</p>
    </div>
    <div class="card card--cream" style="padding:2mm;border-radius:3.4mm;width:162mm;margin:0 auto">
      <img src="img/architecture.png" alt="Kantin Online architecture diagram" style="display:block;width:100%;border-radius:2.2mm">
    </div>
    <div class="g4">
      ${servers.map(([k, t, d]) => `<div class="card card--tight"><div class="kpi-label">${k}</div><div class="h3">${t}</div><div class="tiny muted" style="margin-top:0.8mm">${d}</div></div>`).join('')}
    </div>
    <div class="g2" style="grid-template-columns:0.92fr 1.08fr;align-items:start">
      <div class="card card--tight">
        <div class="row between" style="margin-bottom:1.6mm"><h2 class="h2">One order, end to end</h2><span class="pill pill--live">Request flow</span></div>
        <div class="tiny" style="display:flex;flex-direction:column;gap:1.2mm">
          <div><b>1 · Checkout.</b> <span class="code">POST /api/orders</span> (+ optional Bearer) → zod validation → verified e-mail stored as <span class="code">customer_email</span> → prices and photos re-read from <span class="code">menu_items</span> → transaction inserts <span class="code">orders</span>, <span class="code">order_items</span>, <span class="code">order_events</span> (<i>received</i>).</div>
          <div><b>2 · Enqueue.</b> API appends the job to <span class="code">kantin:orders:jobs</span> and sets <span class="code">queue_state = queued</span>; the response is <b>201</b> with code and ETA — the customer waits for nothing.</div>
          <div><b>3 · Process.</b> Worker reads the job, recalculates ETA from live prep times and flags, sets <span class="code">queue_state = processed</span>, <span class="code">XACK</span>s, increments counters, and sends the Telegram alert when configured.</div>
          <div><b>4 · Kitchen moves the ticket.</b> <span class="code">PATCH /api/admin/orders/:code/status</span> with a staff Bearer token → verified e-mail checked against <span class="code">STAFF_EMAILS</span> → transition validated, timestamps stamped, audit row appended. Menu photos use <span class="code">POST /api/admin/uploads</span> (PNG ≤ 5 MB → Storage).</div>
          <div><b>5 · Fan-out.</b> API publishes on <span class="code">kantin:orders:events</span>; the SSE endpoint relays <span class="code">snapshot</span> / <span class="code">order</span> events to every open <span class="code">/track/[code]</span> page; polling is the fallback.</div>
        </div>
      </div>
      <div class="card card--tight">
        <div class="row between" style="margin-bottom:1.2mm"><h2 class="h2">Redis key map</h2><span class="tiny mono muted">UPSTASH · TLS</span></div>
        <table class="tbl tbl--compact">
          <thead><tr><th style="width:34%">Key / channel</th><th style="width:14%">Type</th><th style="width:52%">Purpose</th></tr></thead>
          <tbody>${keys.map(([k, t, p]) => `<tr><td>${k}</td><td class="tiny">${t}</td><td>${p}</td></tr>`).join('')}</tbody>
        </table>
        <div class="callout callout--amber" style="margin-top:1.8mm;padding:1.6mm 2.2mm"><div class="tiny"><b>Failure isolation.</b> If Redis is unreachable the API health check fails loudly and checkout returns a clear error instead of dropping work. If the worker crashes mid-job, the entry stays pending and <span class="code">XAUTOCLAIM</span> reclaims it — failures are counted, never acknowledged.</div></div>
      </div>
    </div>`;
  return frame(4, body);
}

export function pagesB() {
  return [product(), architecture()];
}
