// Report page 08: Walkthrough — Kitchen Console, accounts, uploads, live tracking and mobile.
import config from '../report-config.mjs';
import { frame, eyebrow, fig, pill } from './kit.mjs';

function walkthrough() {
  const live = 'https://g5.cloud-projects.web.id';
  const phone = (src, title, cap) => `<figure class="shot" style="flex:1;min-width:0"><div class="browser"><img src="img/${src}" alt="${title}" style="display:block;width:100%;height:43mm;object-fit:cover;object-position:top"></div><figcaption style="font-size:5.9pt"><b>${title}</b> — ${cap}</figcaption></figure>`;
  const mini = (src, title, cap) => `<figure class="shot"><div class="browser" style="box-shadow:none"><img src="img/${src}" alt="${title}" style="display:block;width:100%;height:24mm;object-fit:cover;object-position:top"></div><figcaption style="margin-top:0.6mm;font-size:5.8pt;line-height:1.28"><b>${title}</b> — ${cap}</figcaption></figure>`;
  const body = `
    <div class="head">
      ${eyebrow('07 · Walkthrough — accounts, Kitchen Console &amp; live tracking')}
      <h1 class="title">The kitchen sees everything; the customer sees it <em>the moment it changes.</em></h1>
      <p class="sub">Every screenshot below is a real capture of the production build (<span class="code">next build</span> + <span class="code">next start</span>) running against the demo API stack — no mock-ups. Desktop views are 1440 × 900; the phone views are 390 px wide at 2×. The same flows run on the live URLs with Supabase Auth and Supabase Storage; 23 captures live in <span class="code">docs/screenshots/</span>.</p>
    </div>

    <div class="g2" style="grid-template-columns:1.04fr 0.96fr;align-items:start">
      ${fig('admin-board.jpg', 'Kitchen Console — Order board', 'three lanes (New orders · Preparing · Ready for pickup), today’s KPIs, per-ticket items, kitchen notes, ETA chips and one primary action per order. Finished tickets drop into Recent history.', { url: `${live}/admin` })}
      <div class="stack">
        <div class="card card--cream card--tight">
          <div class="row between" style="margin-bottom:1.4mm"><h2 class="h2">What staff can do from one console</h2><span class="pill pill--live">/admin · staff only</span></div>
          <ul class="clean tiny">
            <li><b>Orders board</b> — auto-refreshes, groups tickets by state, shows queue and ETA, and enforces the state machine (<i>Start preparing → Mark as ready → Complete pickup</i>, or <i>Cancel</i> before Ready).</li>
            <li><b>Menu tab</b> — edit price, preparation time, badge and availability, or <b>add a new dish with a PNG photo</b> (≤ 5 MB, magic-byte checked, stored in Supabase Storage bucket <span class="code">menu-images</span>). <i>Martabak Mini</i> ships sold out to demonstrate the state.</li>
            <li><b>System tab</b> — request-flow strip, health cards for API, PostgreSQL, Redis and the worker, queue counters, heartbeat age and CSV export.</li>
            <li><b>Accounts &amp; gate</b> — customers register at <span class="code">/register</span>; staff register the <i>Kitchen staff</i> role first, then their verified e-mail is added to <span class="code">STAFF_EMAILS</span> before signing in. Guest checkout still works.</li>
          </ul>
        </div>
        <div class="card card--tight">
          <div class="row between" style="margin-bottom:1.4mm"><h2 class="h2">Accounts &amp; photo upload</h2><span class="pill pill--ghost">23 captures in repo</span></div>
          <div class="g2" style="gap:2mm 2.6mm">
            ${mini('register.jpg', 'Register', 'role Customer or staff')}
            ${mini('account.jpg', 'My account', 'order history at /akun')}
            ${mini('staff-register.jpg', 'Staff register', 'register before login')}
            ${mini('upload-modal.jpg', 'PNG upload', 'preview + stored URL')}
          </div>
        </div>
      </div>
    </div>

    <div class="g2" style="grid-template-columns:1.04fr 0.96fr;align-items:start">
      ${fig('admin-system.jpg', 'System status — health, queue and CSV export', 'the whole distributed system on one screen: five-step request flow, dependency latencies, processed / failed counters, worker heartbeat and the export card.', { url: `${live}/admin`, imgStyle: 'object-position:top' })}
      <div class="card card--tight">
        <div class="row between" style="margin-bottom:1.6mm"><h2 class="h2">Responsive at 390 px</h2><span class="pill pill--ghost">Mobile · 2×</span></div>
        <div class="row" style="gap:2.4mm;align-items:flex-start">
          ${phone('mobile-home.jpg', 'Storefront', 'hero, menu and status in one column.')}
          ${phone('mobile-track.jpg', 'Tracking', 'stepper, ETA and summary stay readable.')}
          ${phone('mobile-auth.jpg', 'Register', 'accounts work thumb-first too.')}
        </div>
        <div class="tiny muted" style="margin-top:1.8mm">Guest checkout needs only a name; accounts add order history under <span class="code">/akun</span>, and tracking stays code-based so a customer can close the tab and reopen <span class="code">/track</span> on any device. Orders are already committed in PostgreSQL — Redis only carries the asynchronous work.</div>
      </div>
    </div>`;
  return frame(8, body);
}

export function pagesF() {
  return [walkthrough()];
}
