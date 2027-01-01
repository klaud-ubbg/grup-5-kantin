// Report page 11: Contribution log (mirrors docs/CONTRIBUTION_LOG.md).
import config from '../report-config.mjs';
import { esc, members, frame, eyebrow, pill } from './kit.mjs';

function contribution(ctx = {}) {
  const ev = ctx.evidence || {};
  const areas = {
    brand: ['Brand &amp; design system', 'Flat logo kit (bowl + steam + amber dot), no-gradient palette, typography, favicons, OG image, brand guide'],
    db: ['Database design', 'Migration <span class="code">0001_init.sql</span>, seed (4 categories · 19 items with photos), <span class="code">image_url</span>, <span class="code">customer_email</span>, 8 indexes, RLS'],
    api: ['Orders API', 'Express 5 app, validation, pricing, state machine, SSE, CSV, customer/staff auth, PNG uploads to Storage, Postgres/Redis adapters, demo stack, 21 tests'],
    worker: ['Kitchen worker', 'Streams consumer, ETA processor, sweepers, heartbeat + counters, Telegram notifier, 6 tests, Dockerfile'],
    store: ['Storefront &amp; accounts', 'Real dish photos, hero, menu, cart, checkout, ticket, <span class="code">/track</span>; <span class="code">/register</span>, <span class="code">/login</span>, <span class="code">/akun</span> history'],
    admin: ['Kitchen Console', 'Staff register-before-login gate, Supabase Auth sign-in; Orders, Menu (incl. PNG upload + new dishes) and System tabs; CSV download'],
    infra: ['Infrastructure &amp; CI/CD', '<span class="code">render.yaml</span>, <span class="code">ci.yml</span>, env templates, Supabase Postgres/Auth/Storage, Vercel/Render settings, custom domains'],
    cloud: ['Cloud mapping &amp; cost', '<span class="code">docs/cloud-mapping.md</span>: AWS / GCP / Azure mapping (incl. Auth + Storage), price arithmetic, calculator inputs'],
    qa: ['QA &amp; E2E', '27 Vitest tests (21 API + 6 worker), <span class="code">tools/e2e.mjs</span>, 23 production screenshots, visual QA'],
    docs: ['Docs, report &amp; slides', 'README, DEPLOYMENT, architecture, DEMO_SCRIPT, report + slides builders, contribution log'],
  };
  const owners = [
    ['db', 'api', 'infra'],
    ['brand', 'store', 'admin'],
    ['worker', 'qa'],
    ['cloud', 'docs'],
  ];
  const ownerLabel = ['Member 1 · lead', 'Member 2', 'Member 3', 'Member 4'];
  const tableRows = [
    ['brand', 'Member 2'], ['db', 'Member 1'], ['api', 'Member 1'], ['worker', 'Member 3'], ['store', 'Member 2'],
    ['admin', 'Member 2 &amp; 1'], ['infra', 'Member 1 &amp; 4'], ['cloud', 'Member 4'], ['qa', 'Member 3 &amp; 2'], ['docs', 'Member 4'],
  ];
  const initials = members.map((m) => {
    const mm = m.name.match(/Member\s*(\d)/i);
    return mm ? 'M' + mm[1] : m.name.replace(/[^A-Za-z ]/g, '').split(/\s+/).filter(Boolean).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
  });
  const evCell = (key) => {
    if (ev[key]) return `<span class="code">${esc(ev[key].hash)}</span> <span class="tiny muted">${esc(ev[key].author)}</span>`;
    return `<span class="tiny muted">«short hash» · see <span class="code">CONTRIBUTION_LOG.md</span></span>`;
  };
  const body = `
    <div class="head">
      ${eyebrow('10 · Contribution log')}
      <h1 class="title">Who built what — <em>and where to verify it.</em></h1>
      <p class="sub">The group score is 85% of the final mark; the remaining 15% is individual and rests on evidence of each member’s work plus their answers during the Q&amp;A. This page mirrors <span class="code">docs/CONTRIBUTION_LOG.md</span>, which is tied to the commit history. Fill the names and NIMs once in <span class="code">tools/report-config.mjs</span> and regenerate; evidence hashes are read from <span class="code">git log</span> automatically when the repository has history.</p>
    </div>

    <div class="g4">
      ${members.map((m, i) => `<div class="card card--cream" style="padding:3mm 3.2mm">
        <div class="row" style="gap:2.2mm"><div class="avatar">${esc(initials[i])}</div><div style="min-width:0"><div class="h3" style="line-height:1.15">${m.name}</div><div class="tiny muted">NIM ${m.nim} · <span class="mono">${m.github}</span></div></div></div>
        <div class="tiny" style="margin-top:1.6mm;font-weight:700;color:#A5350F">${m.role}</div>
        <div class="tiny muted" style="margin-top:1.4mm;line-height:1.5">${owners[i % 4].map((k) => `• ${areas[k][0]}`).join('<br>')}</div>
      </div>`).join('')}
    </div>

    <div class="card card--flat" style="padding:1.2mm 3.2mm 1.6mm">
      <table class="tbl tbl--compact">
        <thead><tr><th style="width:17%">Area</th><th>Deliverables &amp; paths</th><th style="width:13%">Owner</th><th style="width:22%">Latest commit</th></tr></thead>
        <tbody>${tableRows.map(([k, o]) => `<tr><td><b>${areas[k][0]}</b></td><td class="tiny">${areas[k][1]}</td><td class="tiny">${o}</td><td>${evCell(k)}</td></tr>`).join('')}</tbody>
      </table>
    </div>

    <div class="g2" style="align-items:stretch">
      <div class="card card--ink card--tight">
        <div class="row between" style="margin-bottom:1.4mm"><h2 class="h2" style="color:#F7F1E4">Verify it yourself in 60 seconds</h2><span class="pill pill--dark">git</span></div>
        <div class="tiny mono" style="line-height:1.75;color:#F3D2C4">git log --oneline --decorate --graph<br>git shortlog -sne --all<br>git log --author="&lt;name or @github&gt;" --stat<br>git log --oneline -- apps/worker</div>
        <div class="tiny" style="margin-top:1.6mm;color:#F7F1E4">Every member must author commits under their <b>own GitHub identity</b> (set <span class="code">git config user.name</span> / <span class="code">user.email</span> per machine or commit from GitHub). A member with no commits loses individual marks, and the contribution log must not invent work.</div>
      </div>
      <div class="card card--cream card--tight">
        <div class="row between" style="margin-bottom:1.4mm"><h2 class="h2">Declaration &amp; sign-off</h2><span class="pill pill--live">To be signed</span></div>
        <div class="tiny muted" style="margin-bottom:1.6mm">We declare that this contribution log reflects our real work: every member contributed to the code, deployment and/or documentation, can explain their part during the Q&amp;A, and authored the commits listed in the repository history.</div>
        <table class="tbl tbl--compact">
          <thead><tr><th>Member</th><th>Initials</th><th>Date</th></tr></thead>
          <tbody>${members.map((m) => `<tr><td>${m.name} <span class="muted tiny">· ${m.nim}</span></td><td style="width:22%"></td><td style="width:26%"></td></tr>`).join('')}</tbody>
        </table>
        <div class="tiny muted" style="margin-top:1.4mm">After the final push, paste the real short hashes into <span class="code">docs/CONTRIBUTION_LOG.md</span> and run <span class="code">npm run docs:report</span> again so this page matches the repository.</div>
      </div>
    </div>`;
  return frame(11, body);
}

export function pagesI(ctx) {
  return [contribution(ctx)];
}
