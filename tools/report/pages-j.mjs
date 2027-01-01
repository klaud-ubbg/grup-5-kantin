// Report page 12: Deliverables checklist, live links, 15-minute run of show, references.
import config from '../report-config.mjs';
import { esc, frame, eyebrow, done, live, pill } from './kit.mjs';

function submission() {
  const deliverables = [
    ['Final report PDF · ≤ 12 pages', '<span class="code">docs/report/Kantin-Online-Group5-Report.pdf</span> — A4, English, 12 pages', 'PDF'],
    ['Presentation slides PDF', '<span class="code">docs/report/Kantin-Online-Group5-Slides.pdf</span> — 16:9, 14 slides', 'PDF'],
    ['Live web app over HTTPS', '<span class="code">g5.cloud-projects.web.id</span> · <span class="code">/health</span> · keep up until grades', 'Live'],
    ['Orders API', '<span class="code">api-g5.cloud-projects.web.id/health</span>', 'Live'],
    ['Kitchen worker', '<span class="code">worker-g5.cloud-projects.web.id/health</span>', 'Live'],
    ['Source on GitHub · <span class="code">klaud-ubbg</span>', '<span class="code">grup-5-kantin-online</span> — README, <span class="code">.env.example</span>, 27 tests, 23 screenshots, auto-deploy on <span class="code">main</span>', 'Live'],
    ['Contribution log', '<span class="code">docs/CONTRIBUTION_LOG.md</span> + page 11 of this report, tied to git history', 'Done'],
    ['Architecture diagram', '<span class="code">docs/architecture.png</span> + page 04 + <span class="code">docs/architecture.md</span>', 'Done'],
    ['Cloud mapping &amp; cost estimate', '<span class="code">docs/cloud-mapping.md</span> + page 06', 'Done'],
    ['Portal milestones', 'Repository URL, live URL, CNAME targets and notes submitted at each milestone', 'Submit'],
  ];
  const links = [
    ['Storefront', `${config.liveUrl}/`],
    ['Register', `${config.liveUrl}/register`],
    ['Login', `${config.liveUrl}/login`],
    ['My account', `${config.liveUrl}/akun`],
    ['Track lookup', `${config.liveUrl}/track`],
    ['Kitchen Console', `${config.liveUrl}/admin`],
    ['Web health', `${config.liveUrl}/health`],
    ['API health', `${config.apiUrl}/health`],
    ['Worker health', `${config.workerUrl}/health`],
    ['Repository', config.repoUrl],
    ['Render fallbacks', `https://${config.renderApiHost}/health · https://${config.renderWorkerHost}/health`],
  ];
  const run = [
    ['Member 1', '3.5 min', 'Opening + student journey', 'Problem, product promise, then live: optional <span class="code">/register</span> → menu → cart → pickup code → <span class="code">/track</span> → <span class="code">/akun</span>.'],
    ['Member 2', '2.5 min', 'Kitchen Console', 'Staff gate (register first, <span class="code">STAFF_EMAILS</span>), order board, Received → Preparing → Ready, PNG upload + new dish, System status and CSV download.'],
    ['Member 3', '2.5 min', 'Architecture', 'Three services, state machine, Redis Streams + Pub/Sub, SSE, failure handling.'],
    ['Member 4', '2.5 min', 'Cloud, cost &amp; CI/CD', 'AWS / GCP / Azure mapping, $103.50 → $0, pipeline, secrets, contribution log.'],
    ['All four', '3 min', 'Q&A', 'Each member answers at least one question; keep the architecture diagram on screen.'],
  ];
  const body = `
    <div class="head">
      ${eyebrow('11 · Submission, links &amp; presentation')}
      <h1 class="title">Everything the grader needs, <em>in one place.</em></h1>
      <p class="sub">Deliverables for SPADA, the live URLs that stay online until grades are announced, and the 15-minute run of show for the Zoom presentation (8 minutes of live demo from the real URLs, 4 minutes of architecture and cloud mapping, 3 minutes of Q&amp;A). Values on this page are generated from <span class="code">tools/report-config.mjs</span>, so the cover, the slides and this checklist always agree.</p>
    </div>

    <div class="g2" style="grid-template-columns:1.12fr 0.88fr;align-items:start">
      <div class="card card--flat" style="padding:1.4mm 3.2mm 1.8mm">
        <div class="row between" style="margin-bottom:1mm"><h2 class="h2">Deliverables checklist</h2><span class="tiny mono muted">SUBMIT VIA SPADA · GROUP LEADER</span></div>
        <table class="tbl tbl--compact">
          <thead><tr><th style="width:29%">Deliverable</th><th>Where it lives</th><th style="width:15%">Status</th></tr></thead>
          <tbody>${deliverables.map(([a, b, s]) => `<tr><td><b>${a}</b></td><td class="tiny">${b}</td><td>${s === 'Live' ? live : s === 'Submit' ? pill('Submit', 'amber') : done}</td></tr>`).join('')}</tbody>
        </table>
      </div>
      <div class="card card--ink card--tight">
        <div class="row between" style="margin-bottom:1.4mm"><h2 class="h2" style="color:#F7F1E4">Live endpoints for the demo</h2><span class="pill pill--dark">never localhost</span></div>
        <table class="tbl tbl--compact tbl--dark">
          <tbody>${links.map(([k, v]) => `<tr><td style="width:27%;color:#B8C4BC">${k}</td><td class="mono" style="white-space:normal;word-break:break-all;color:#F7F1E4">${esc(v.replace(/^https?:\/\//, ''))}</td></tr>`).join('')}</tbody>
        </table>
        <div class="tiny" style="margin-top:1.4mm;color:#F3D2C4">Warm both Render services a few minutes before the Zoom: free instances sleep after 15 idle minutes and need ≈ 1 minute to cold-start.</div>
      </div>
    </div>

    <div>
      <div class="row between" style="margin-bottom:1.6mm"><h2 class="h2">15-minute run of show</h2><span class="tiny mono muted">8 MIN DEMO · 4 MIN ARCHITECTURE &amp; CLOUD · 3 MIN Q&amp;A (+1 MIN BUFFER)</span></div>
      <div class="g5" style="display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:2.4mm">
        ${run.map(([who, time, title, d], i) => `<div class="card ${i === 4 ? 'card--peach' : 'card--tight'}" style="padding:2.6mm 3mm"><div class="row between" style="margin-bottom:1mm"><span class="pill ${i === 4 ? 'pill--live' : 'pill--ink'}">${who}</span><span class="tiny mono bold">${time}</span></div><div class="h3">${title}</div><div class="tiny muted" style="margin-top:0.8mm">${d}</div></div>`).join('')}
      </div>
    </div>

    <div class="g2" style="grid-template-columns:1.04fr 0.96fr;align-items:stretch">
      <div class="card card--cream card--tight">
        <div class="row between" style="margin-bottom:1.2mm"><h2 class="h2">T-10 minutes before joining Zoom</h2><span class="pill pill--amber">Rehearse once</span></div>
        <ul class="clean tiny">
          <li class="green">Open all three <span class="code">/health</span> URLs and load <span class="code">${esc(config.liveUrl.replace(/^https?:\/\//, ''))}</span> so Render containers are awake.</li>
          <li class="green">Check the staff account was registered at <span class="code">/register?role=staff</span> and its e-mail is in <span class="code">STAFF_EMAILS</span>; sign in at <span class="code">/admin</span>, confirm bucket <span class="code">menu-images</span> is public, and keep <span class="code">/track</span> open in a second tab or phone.</li>
          <li class="green">Place one fresh test order two minutes before presenting (optionally signed in, so it also shows in <span class="code">/akun</span>) so there is a live ticket to move through the board.</li>
          <li class="green">Keep the architecture diagram, report PDF, slides and the 23 screenshots open in separate windows in case the network drops.</li>
          <li class="green">Confirm SPADA uploads (report PDF + slides PDF) and the repository link before the session starts; every member speaks and answers.</li>
        </ul>
      </div>
      <div class="card card--tight">
        <div class="row between" style="margin-bottom:1.2mm"><h2 class="h2">References &amp; guide mapping</h2><span class="pill pill--ghost">Sources</span></div>
        <ul class="clean tiny">
          <li><b>Final Project Guide deck</b> — Group 5 (Containers &amp; Microservices), the nine global requirements, grading rubric and submission rules.</li>
          <li><b>Official pricing calculators</b> — AWS Pricing Calculator (<span class="code">calculator.aws</span>), Google Cloud Pricing Calculator, Microsoft Azure Pricing Calculator; list prices checked December 2026.</li>
          <li><b>Provider documentation</b> — Vercel Hobby, Render Blueprint &amp; free plan, Supabase Postgres + Auth + Storage, Upstash Redis Streams, Telegram Bot API, GitHub Actions.</li>
          <li><b>Project docs</b> — <span class="code">README.md</span>, <span class="code">docs/architecture.md</span>, <span class="code">docs/cloud-mapping.md</span>, <span class="code">docs/DEPLOYMENT.md</span>, <span class="code">docs/DEMO_SCRIPT.md</span>, <span class="code">docs/CONTRIBUTION_LOG.md</span>.</li>
        </ul>
      </div>
    </div>`;
  return frame(12, body);
}

export function pagesJ() {
  return [submission()];
}
