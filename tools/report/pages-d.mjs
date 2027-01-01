// Report page 06: Cloud provider mapping + AWS cost estimate.
import { frame, eyebrow, barRow, pill } from './kit.mjs';

function cloudCost() {
  const mapping = [
    ['Storefront', 'Vercel Hobby · Next.js 16', 'Amplify Hosting', 'Firebase Hosting', 'Static Web Apps'],
    ['API service', 'Render Docker · Express 5', 'ECS Fargate + ALB', 'Cloud Run', 'Container Apps'],
    ['Worker', 'Render Docker · Node 22', 'ECS Fargate task', 'Cloud Run worker', 'Container Apps + KEDA'],
    ['Queue', 'Upstash Redis Streams', 'ElastiCache Redis', 'Memorystore Redis', 'Azure Cache for Redis'],
    ['Database', 'Supabase PostgreSQL 15', 'RDS for PostgreSQL', 'Cloud SQL Postgres', 'Flexible Server'],
    ['Accounts', 'Supabase Auth (allow-list)', 'Cognito user pool', 'Identity Platform', 'Entra External ID'],
    ['Dish photos', 'Supabase Storage <span class="code">menu-images</span>', 'S3 + CloudFront', 'Cloud Storage + CDN', 'Blob + Front Door'],
    ['Secrets', 'Render env · Vercel env', 'Secrets Manager', 'Secret Manager', 'Key Vault'],
    ['Logs &amp; metrics', 'JSON logs · /health', 'CloudWatch', 'Cloud Logging', 'Azure Monitor'],
    ['DNS + TLS', 'Portal DNS → Vercel/Render', 'Route 53 + ACM', 'Cloud DNS + certs', 'Azure DNS + certs'],
  ];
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
    ['C · Hybrid: managed DB/Redis free tiers', 43, '$44.50', ''],
    ['D · What Kantin Online pays today', 2, '$0.00', 'bar__fill--green'],
  ];
  const free = [
    ['Vercel Hobby', 'Web + Console', '100 GB fast data transfer/mo · 1M edge requests · 100 deployments/day · 6,000 build minutes. Personal, non-commercial.'],
    ['Render Free × 2', 'API + worker containers', '750 instance-hours/mo shared · spins down after 15 idle minutes · cold start ≈ 1 min · 750 h equals one always-on service.'],
    ['Supabase Free', 'Postgres 15 + Auth + Storage', '500 MB DB · 5 GB egress · 50k MAU · 1 GB Storage (bucket <span class="code">menu-images</span>) · pauses after ~1 week idle.'],
    ['Upstash Redis Free', 'Stream + Pub/Sub', '10,000 commands/day · 256 MB max storage · 500 MB monthly bandwidth · one order uses ≈ 10–15 Redis commands.'],
  ];
  const body = `
    <div class="head">
      ${eyebrow('05 · Cloud mapping &amp; cost estimate')}
      <h1 class="title">The same design on AWS, GCP or Azure — <em>$103.50 reference, $0 actual.</em></h1>
      <p class="sub">Kantin Online runs on managed free tiers, but nothing is tied to those vendors: every capability maps to a like-for-like service on AWS, GCP or Azure. We priced the fully AWS-native variant on public list prices (us-east-1, December 2026) and compared it with what the live project really pays.</p>
    </div>

    <div class="g2" style="grid-template-columns:1.1fr 0.9fr;align-items:start">
      <div class="card">
        <div class="row between" style="margin-bottom:1.4mm"><h2 class="h2">Capability mapping</h2><span class="tiny mono muted">OUR STACK → AWS · GCP · AZURE</span></div>
        <table class="tbl tbl--compact" style="font-size:6.3pt;line-height:1.32">
          <thead><tr><th style="width:17%">Capability</th><th style="width:21%">Kantin Online today</th><th style="width:21%">Amazon Web Services</th><th style="width:20%">Google Cloud</th><th style="width:21%">Microsoft Azure</th></tr></thead>
          <tbody>${mapping.map(([c, o, a, g, z]) => `<tr><td><b>${c}</b></td><td>${o}</td><td>${a}</td><td>${g}</td><td>${z}</td></tr>`).join('')}</tbody>
        </table>
        <div class="callout callout--amber" style="margin-top:2mm;padding:1.8mm 2.4mm"><div class="tiny"><b>Container equivalence.</b> The API and worker Dockerfiles deploy unchanged to ECS Fargate, Cloud Run or Azure Container Apps; only the environment variables and the health-check path stay the same (<span class="code">/health</span> on both services).</div></div>
      </div>

      <div class="stack">
        <div class="card">
          <div class="row between" style="margin-bottom:1mm"><h2 class="h2">AWS reference bill</h2><span class="tiny mono muted">us-east-1 · 730 h/mo · USD</span></div>
          <table class="tbl tbl--compact">
            <thead><tr><th style="width:76%">Line item (list price, on-demand)</th><th style="width:24%" class="r">USD / month</th></tr></thead>
            <tbody>
              ${costs.map(([c, v]) => `<tr><td>${c}</td><td class="r"><b>${v}</b></td></tr>`).join('')}
              <tr class="total"><td>Total — Variant A, Linux, no credits or Savings Plans</td><td class="r">≈ $103.50</td></tr>
            </tbody>
          </table>
          <div class="tiny muted" style="margin-top:1.2mm">Excluded as negligible: data transfer beyond 100 GB, CloudWatch alarms (first 10 free), ACM certificates, KMS CMK, Telegram traffic.</div>
        </div>
        <div class="card card--cream">
          <div class="row between" style="margin-bottom:1.8mm"><h2 class="h2">Four ways to run it</h2><span class="tiny mono muted">USD / MONTH</span></div>
          <div class="stack stack--sm" style="gap:1.8mm">
            ${variants.map(([l, w, v, c]) => barRow(l, w, v, c)).join('')}
          </div>
        </div>
      </div>
    </div>

    <div>
      <div class="row between" style="margin-bottom:1.6mm"><h2 class="h2">Free-tier accounting — why the real bill is $0</h2><span class="tiny mono muted">NO CREDIT CARD · NO PAID PLAN</span></div>
      <div class="g4">
        ${free.map(([t, k, d]) => `<div class="card card--tight"><div class="row between" style="margin-bottom:0.8mm"><div class="h3">${t}</div>${pill('Free', 'done')}</div><div class="kpi-label" style="margin-bottom:1mm">${k}</div><div class="tiny muted">${d}</div></div>`).join('')}
      </div>
    </div>

    <div class="g2" style="grid-template-columns:1.05fr 0.95fr;align-items:stretch">
      <div class="card card--tight">
        <div class="row between" style="margin-bottom:1.2mm"><h2 class="h2">How the estimate was produced</h2><span class="pill pill--live">Official calculator inputs</span></div>
        <div class="tiny" style="display:flex;flex-direction:column;gap:1mm">
          <div><b>1 · Size the pilot.</b> One canteen, ≈ 300–600 orders/day, &lt; 20 req/s at lunch peak, two containers, single-AZ database.</div>
          <div><b>2 · Choose the reference.</b> Fully AWS-native, <span class="code">us-east-1</span>, on-demand Linux, 730 hours per month, no Savings Plans or credits.</div>
          <div><b>3 · Price every line</b> from public list prices and reproduce the total in the official <b>AWS Pricing Calculator</b> (ECS Fargate ×2, ALB, NAT, RDS, ElastiCache, Secrets Manager, Route 53, CloudWatch, ECR). Links for all three clouds: <span class="code">docs/cloud-mapping.md</span>.</div>
          <div><b>4 · Compare variants</b> A–D. Prices are a December 2026 snapshot — re-run the calculators before quoting them in Q&amp;A.</div>
        </div>
      </div>
      <div class="card card--ink card--tight">
        <div class="row between" style="margin-bottom:1.2mm"><h2 class="h2" style="color:#F7F1E4">Q&amp;A ammunition</h2><span class="pill pill--dark">Be ready to defend it</span></div>
        <div class="tiny" style="display:flex;flex-direction:column;gap:1.2mm;color:#F7F1E4">
          <div><b style="color:#F0B24A">Why not AWS App Runner?</b> It was the simplest container option, but AWS closed App Runner to new customers on <b>31 March 2026</b>. A new AWS deployment today uses ECS Fargate + ALB; on GCP/Azure the equivalents are Cloud Run and Container Apps.</div>
          <div><b style="color:#F0B24A">Why is the live bill $0?</b> Every managed component sits inside a free tier. The trade-offs — Render cold starts after 15 idle minutes and Supabase pausing after a week of inactivity — are documented in the deployment runbook and are acceptable for a campus pilot.</div>
          <div><b style="color:#F0B24A">GCP / Azure ballpark.</b> Cloud Run + Cloud SQL small tier ≈ $10–30/month for the database, Memorystore ≈ $40/month; Azure Container Apps + Flexible Server lands in a similar range. Verify in each official calculator.</div>
        </div>
      </div>
    </div>`;
  return frame(6, body);
}

export function pagesD() {
  return [cloudCost()];
}
