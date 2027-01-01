// Report page 05: Data model, state machine, Redis queue and API surface.
import { frame, eyebrow, pill } from './kit.mjs';

function dataState() {
  const tables = [
    ['categories', 'Menu sections (4 seeded)', 'slug (unique), name, sort_order'],
    ['menu_items', 'Dish catalogue · 19 seeded with real photos', 'category_id → categories · price, prep_minutes, image_url, is_available, is_featured, badge'],
    ['orders', 'Tickets + lifecycle timestamps', 'order_code, customer_name, customer_email (nullable account link), order_type, note, status, subtotal, total, eta_minutes, estimated_ready_at, queue_state, worker_processed_at, is_flagged, preparing_at, ready_at, completed_at, cancelled_at'],
    ['order_items', 'Price + photo snapshot at order time', 'order_id → orders, menu_item_id → menu_items, name, image_url, unit_price, quantity, line_total, note'],
    ['order_events', 'Append-only transition audit', 'order_id → orders, from_status, to_status, actor, note, created_at'],
    ['notifications', 'Telegram / log delivery log', 'order_id → orders, channel, status, detail, created_at'],
  ];
  const statusFlow = `
    <div class="flow">
      <div class="flow__box" style="background:#F7F1E4"><div class="k">STATE 01 · START</div><div class="t">Received</div><div class="d">committed + queued to Redis</div></div>
      <div class="flow__arrow">→</div>
      <div class="flow__box" style="background:#F9E4DA"><div class="k">STATE 02</div><div class="t">Preparing</div><div class="d">preparing_at · staff action</div></div>
      <div class="flow__arrow">→</div>
      <div class="flow__box" style="background:#DFECE3"><div class="k">STATE 03</div><div class="t">Ready</div><div class="d">ready_at · “pick it up at the counter”</div></div>
      <div class="flow__arrow">→</div>
      <div class="flow__box"><div class="k">STATE 04 · END</div><div class="t">Completed</div><div class="d">completed_at · archived to history</div></div>
    </div>
    <div class="row" style="margin-top:1.4mm;gap:2mm">
      <span class="pill pill--red">Cancelled</span>
      <span class="tiny muted">reachable only from <b>Received</b> or <b>Preparing</b> (<span class="code">cancelled_at</span>); every other jump is rejected with <b>HTTP 409</b> by <span class="code">canTransition()</span>.</span>
    </div>`;
  const queueState = [
    ['pending', 'amber', 'Order row committed, job not yet confirmed on the stream. If Redis failed at checkout, the worker’s outbox sweeper finds these rows and enqueues them.'],
    ['queued', 'live', 'XADD succeeded and the API returned 201 to the customer.'],
    ['processed', 'done', 'Worker finished the job: ETA fields written, worker_processed_at stamped, XACK sent.'],
    ['failed', 'red', 'Worker could not finish the job; the message is left pending for retry and the failed counter is incremented.'],
  ];
  const loops = [
    ['Consumer loop', 'Reads new entries with <span class="code">XREADGROUP</span> on <span class="code">kitchen-workers</span>, runs the idempotent processor, <span class="code">XACK</span>s only on success.'],
    ['Pending retry', '<span class="code">XAUTOCLAIM</span> reclaims entries idle for more than 60 s and re-runs them.'],
    ['Outbox sweeper', 'Every 10 s, enqueues orders still stuck in <span class="code">queue_state = pending</span> (Redis was down at checkout).'],
    ['Overdue sweeper', 'Every 30 s, flags orders still <b>Received</b> after 10 minutes (<span class="code">is_flagged = true</span>).'],
    ['Heartbeat + counters', 'Refreshes <span class="code">kantin:worker:heartbeat</span> (TTL 45 s) every 15 s; increments processed / failed counters.'],
  ];
  const failures = [
    ['Redis down at checkout', 'Order stays <span class="code">pending</span>; API answers 201; outbox sweeper enqueues it when Redis is back.'],
    ['Worker crashes mid-job', 'Message stays in the consumer group’s pending list; <span class="code">XAUTOCLAIM</span> hands it to a live consumer after 60 s idle.'],
    ['Job delivered twice', 'Processor is idempotent — timestamps and ETA are written once; <span class="code">queue_state</span> guard prevents double work.'],
    ['Worker offline', 'Heartbeat key expires after 45 s; API <span class="code">/health</span> and System status show the worker offline.'],
    ['Customer closes tab', 'The order is already committed; <span class="code">/track</span> lookup by code restores the live view at any time.'],
  ];
  const body = `
    <div class="head">
      ${eyebrow('04 · Data model, state machine &amp; queue')}
      <h1 class="title">Six tables, one audited state machine, <em>a queue that retries itself.</em></h1>
      <p class="sub">PostgreSQL is the source of truth; Redis is the work queue. The API never trusts client prices, every transition is checked against an explicit transition table and appended to an event log, and the worker is built so that losing a message or receiving one twice never corrupts an order.</p>
    </div>

    <div class="g2" style="grid-template-columns:1.04fr 0.96fr;align-items:start">
      <div class="card">
        <div class="row between" style="margin-bottom:1.6mm"><h2 class="h2">Schema at a glance</h2><span class="pill pill--ghost">Supabase PostgreSQL 15 · RLS on 6/6</span></div>
        <table class="tbl tbl--compact">
          <thead><tr><th style="width:23%">Table</th><th style="width:22%">Role</th><th style="width:55%">Key columns</th></tr></thead>
          <tbody>${tables.map(([t, r, c]) => `<tr><td><b>${t}</b></td><td>${r}</td><td class="tiny">${c}</td></tr>`).join('')}</tbody>
        </table>
        <div class="tiny muted" style="margin-top:1.4mm"><b>Eight indexes</b>: <span class="code">menu_items(category_id)</span> <span class="code">orders(status)</span> <span class="code">orders(created_at desc)</span> <span class="code">orders(queue_state)</span> <span class="code">orders(customer_email)</span> <span class="code">order_items(order_id)</span> <span class="code">order_events(order_id, created_at)</span> <span class="code">notifications(order_id)</span>. Photos use <span class="code">image_url</span> (uploads → bucket <span class="code">menu-images</span>). SQL: <span class="code">supabase/migrations/0001_init.sql</span> + <span class="code">seed.sql</span>.</div>
      </div>
      <div class="stack">
        <div class="card card--cream">
          <div class="row between" style="margin-bottom:2mm"><h2 class="h2">Order state machine</h2><span class="pill pill--live">Received → Preparing → Ready</span></div>
          ${statusFlow}
        </div>
        <div class="card">
          <div class="row between" style="margin-bottom:1.6mm"><h2 class="h2">Queue lifecycle on the order row</h2><span class="tiny mono muted">queue_state</span></div>
          <div class="stack stack--sm">
            ${queueState.map(([k, kind, d]) => `<div class="row row--top" style="gap:2mm"><span class="pill pill--${kind}" style="width:17mm;justify-content:center">${k}</span><div class="tiny" style="flex:1">${d}</div></div>`).join('')}
          </div>
        </div>
      </div>
    </div>

    <div class="g2" style="grid-template-columns:1.08fr 0.92fr;align-items:start">
      <div class="card">
        <div class="row between" style="margin-bottom:1.6mm"><h2 class="h2">Inside the worker — five cooperating loops</h2><span class="tiny mono muted">apps/worker/src/worker.ts</span></div>
        <div class="stack stack--sm" style="gap:1.05mm">
          ${loops.map(([t, d], i) => `<div class="row row--top" style="gap:2.2mm"><div class="step__dot" style="width:5mm;height:5mm;font-size:7pt;background:${i === 0 ? '#C8451B' : '#17221C'};color:#FFFCF5">${i + 1}</div><div class="tiny" style="flex:1"><b>${t}.</b> ${d}</div></div>`).join('')}
        </div>
      </div>
      <div class="card card--flat" style="padding:3.2mm 3.8mm">
        <div class="row between" style="margin-bottom:1.2mm"><h2 class="h2">When the happy path breaks</h2><span class="pill pill--amber">Designed for failure</span></div>
        <table class="tbl tbl--compact">
          <thead><tr><th style="width:31%">Situation</th><th>What the system does</th></tr></thead>
          <tbody>${failures.map(([a, b]) => `<tr><td><b>${a}</b></td><td class="tiny">${b}</td></tr>`).join('')}</tbody>
        </table>
      </div>
    </div>

    <div class="g2" style="align-items:stretch">
      <div class="card card--tight">
        <div class="row between" style="margin-bottom:1.4mm"><h2 class="h2">API surface</h2><span class="tiny mono muted">EXPRESS 5 · REST + SSE</span></div>
          <div class="g2" style="gap:3mm">
          <div>
            <div class="kpi-label">Public · account · Bearer</div>
            <div class="tiny mono" style="font-size:5.7pt;line-height:1.44"><span class="orange">GET</span> /health · /api/status · /api/menu<br><span class="green">POST</span> /api/orders <span class="muted">(+ Bearer)</span><br><span class="orange">GET</span> /api/orders/:code · …/stream<br><span class="green">POST</span> /api/auth/register|login<br><span class="orange">GET</span> /api/auth/me · /api/orders/mine</div>
          </div>
          <div>
            <div class="kpi-label">Staff · Authorization: Bearer &lt;staff token&gt;</div>
            <div class="tiny mono" style="font-size:5.7pt;line-height:1.44"><span class="orange">GET</span> /api/admin/summary · /orders · /queue<br><span class="orange">GET</span> /api/admin/orders/export.csv<br><span class="amber">PATCH</span> /api/admin/orders/:code/status<br><span class="orange">GET</span>|<span class="green">POST</span> /api/admin/menu · <span class="amber">PATCH</span> …/:id<br><span class="green">POST</span> /api/admin/uploads <span class="muted">(PNG)</span></div>
          </div>
        </div>
      </div>
      <div class="card card--ink card--tight">
        <div class="row between" style="margin-bottom:1.4mm"><h2 class="h2" style="color:#F7F1E4">On the wire</h2><span class="pill pill--dark">typed payloads</span></div>
        <div class="tiny mono" style="line-height:1.65;color:#F3D2C4">XADD kantin:orders:jobs *<br>&nbsp;&nbsp;orderId "3f0c…" orderCode "K5-7Q2M" enqueuedAt "…Z"</div>
        <div class="tiny mono" style="line-height:1.65;color:#F3D2C4;margin-top:1.8mm">PUBLISH kantin:orders:events<br>&nbsp;&nbsp;{"type":"order","orderCode":"K5-7Q2M",<br>&nbsp;&nbsp;&nbsp;"status":"preparing","etaMinutes":12,"at":"…Z"}</div>
        <div class="tiny muted" style="margin-top:1.8mm">The job is intentionally tiny — the worker reloads the order from PostgreSQL, so the stream carries identifiers, not copies of state.</div>
      </div>
    </div>`;
  return frame(5, body);
}

export function pagesC() {
  return [dataState()];
}
