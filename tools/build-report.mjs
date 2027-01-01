// Builds the final report PDF (A4, English, exactly 12 pages):
//   docs/report/Kantin-Online-Group5-Report.pdf
// Team names live in tools/report-config.mjs. Usage:  node tools/build-report.mjs
// Optional env: PREVIEW=0 to skip per-page PNG previews, CHROME_PATH to override Chrome.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { PDFDocument } from 'pdf-lib';
import config from './report-config.mjs';
import { ROOT, BUILD_DIR, prepareAssets } from './doc-assets.mjs';
import { REPORT_CSS } from './report/styles.mjs';
import { FONTS, TOTAL_REPORT_PAGES, esc } from './report/kit.mjs';
import { pagesA } from './report/pages-a.mjs';
import { pagesB } from './report/pages-b.mjs';
import { pagesC } from './report/pages-c.mjs';
import { pagesD } from './report/pages-d.mjs';
import { pagesE } from './report/pages-e.mjs';
import { pagesF } from './report/pages-f.mjs';
import { pagesG } from './report/pages-g.mjs';
import { pagesH } from './report/pages-h.mjs';
import { pagesI } from './report/pages-i.mjs';
import { pagesJ } from './report/pages-j.mjs';

const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const OUT_DIR = path.join(ROOT, 'docs', 'report');
const OUT_PDF = path.join(OUT_DIR, 'Kantin-Online-Group5-Report.pdf');
const HTML_PATH = path.join(BUILD_DIR, 'report.html');
const PREVIEW_DIR = path.join(BUILD_DIR, 'preview');
const WANT_PREVIEW = process.env.PREVIEW !== '0';

// --- Latest commit per contribution area (filled automatically once git has history)
const AREA_PATHS = {
  brand: ['brand', 'tools/render-brand.mjs', 'tools/render-og.mjs'],
  db: ['supabase'],
  api: ['apps/api'],
  worker: ['apps/worker'],
  store: ['apps/web/components/Hero.tsx', 'apps/web/components/MenuSection.tsx', 'apps/web/components/CartDrawer.tsx', 'apps/web/components/TrackClient.tsx', 'apps/web/app/track', 'apps/web/app/page.tsx'],
  admin: ['apps/web/components/admin', 'apps/web/app/admin'],
  infra: ['render.yaml', '.github/workflows/ci.yml'],
  cloud: ['docs/cloud-mapping.md'],
  qa: ['tools/e2e.mjs', 'tools/screenshots.mjs', 'apps/api/src/__tests__', 'apps/worker/src/__tests__'],
  docs: ['README.md', 'docs', 'tools/report', 'tools/report-config.mjs', 'tools/build-report.mjs', 'tools/build-slides.mjs'],
};

function gitEvidence() {
  const out = {};
  if (!fs.existsSync(path.join(ROOT, '.git'))) return out;
  for (const [key, paths] of Object.entries(AREA_PATHS)) {
    try {
      const line = execFileSync('git', ['log', '-1', '--format=%h|%an', '--', ...paths], { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
      if (!line) continue;
      const [hash, author] = line.split('|');
      out[key] = { hash, author };
    } catch { /* no history yet */ }
  }
  return out;
}

const evidence = gitEvidence();
await prepareAssets();
fs.mkdirSync(OUT_DIR, { recursive: true });
fs.mkdirSync(BUILD_DIR, { recursive: true });

const pages = [
  ...pagesA(), ...pagesB(), ...pagesC(), ...pagesD(), ...pagesE(), ...pagesF(),
  ...pagesG(), ...pagesH(), ...pagesI({ evidence }), ...pagesJ(),
];
if (pages.length !== TOTAL_REPORT_PAGES) {
  throw new Error(`Expected ${TOTAL_REPORT_PAGES} report pages, assembled ${pages.length}.`);
}

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${esc(config.reportTitle)}</title>
<meta name="author" content="Group 5 — Cloud Computing ILKOM REG-01 UBBG">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="${FONTS}" rel="stylesheet">
<style>${REPORT_CSS}
  /* preview only: show pages on a neutral canvas */
  @media screen { body { padding: 24px 0; } .page { margin: 0 auto 24px; box-shadow: 0 10px 30px rgba(0,0,0,.18); } }
</style>
</head>
<body>
${pages.join('\n')}
</body>
</html>`;

fs.writeFileSync(HTML_PATH, html, 'utf8');

const browser = await chromium.launch({ executablePath: CHROME });
const page = await browser.newPage({ viewport: { width: 1024, height: 1400 }, deviceScaleFactor: 1 });
const failures = [];
page.on('requestfailed', (req) => failures.push(`${req.url()} — ${req.failure()?.errorText}`));
await page.goto(pathToFileURL(HTML_PATH).href, { waitUntil: 'networkidle', timeout: 120000 });
await page.evaluate(async () => {
  await document.fonts.ready;
  await Promise.all([...document.images].map((img) => (img.complete ? Promise.resolve() : new Promise((resolve) => { img.onload = resolve; img.onerror = resolve; }))));
});
await page.waitForTimeout(400);

// --- Static layout audit: fonts, image loads, per-page overflow -----------------
const audit = await page.evaluate(() => {
  const fonts = {
    display: document.fonts.check('800 24px "Bricolage Grotesque"'),
    body: document.fonts.check('600 12px "Plus Jakarta Sans"'),
    mono: document.fonts.check('700 10px "JetBrains Mono"'),
  };
  const broken = [...document.images].filter((img) => !img.complete || img.naturalWidth === 0).map((img) => img.getAttribute('src'));
  const pages = [...document.querySelectorAll('section.page')].map((el, i) => {
    const content = el.querySelector(':scope > .content');
    const pageOverflow = el.scrollHeight - el.clientHeight;
    const contentOverflow = content ? content.scrollHeight - content.clientHeight : 0;
    const contentBox = content ? content.getBoundingClientRect() : null;
    const footer = el.querySelector(':scope > .footer');
    const last = contentBox && footer ? contentBox.bottom - footer.getBoundingClientRect().top : 0;
    return { n: i + 1, pageOverflow, contentOverflow, lastBottomGap: Math.round(last), heightPx: Math.round(el.getBoundingClientRect().height) };
  });
  return { fonts, broken, pages };
});

console.log(`Report HTML: ${pages.length} sections · fonts ${JSON.stringify(audit.fonts)} · broken images: ${audit.broken.length ? audit.broken.join(', ') : 'none'}`);
for (const p of audit.pages) {
  const flag = p.pageOverflow > 1 || p.contentOverflow > 1 ? '  <-- OVERFLOW' : '';
  console.log(`  page ${String(p.n).padStart(2, '0')}: height ${p.heightPx}px · page overflow ${p.pageOverflow}px · content overflow ${p.contentOverflow}px${flag}`);
}
const overflows = audit.pages.filter((p) => p.pageOverflow > 1 || p.contentOverflow > 1);
if (failures.length) console.log(`Request failures:\n  ${failures.join('\n  ')}`);

// --- Per-page PNG previews (for visual QA; not part of the deliverable) --------
if (WANT_PREVIEW) {
  fs.mkdirSync(PREVIEW_DIR, { recursive: true });
  const preview = await browser.newPage({ viewport: { width: 960, height: 1240 }, deviceScaleFactor: 1.5 });
  await preview.goto(pathToFileURL(HTML_PATH).href, { waitUntil: 'networkidle', timeout: 120000 });
  await preview.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].map((img) => (img.complete ? Promise.resolve() : new Promise((resolve) => { img.onload = resolve; img.onerror = resolve; }))));
  });
  const count = await preview.locator('section.page').count();
  for (let i = 0; i < count; i++) {
    const name = `report-${String(i + 1).padStart(2, '0')}.png`;
    await preview.locator('section.page').nth(i).screenshot({ path: path.join(PREVIEW_DIR, name) });
  }
  await preview.close();
  console.log(`Previews: ${path.relative(ROOT, PREVIEW_DIR)} (${count} PNGs)`);
}

// --- PDF -------------------------------------------------------------------------
await page.emulateMedia({ media: 'print' });
await page.pdf({ path: OUT_PDF, printBackground: true, preferCSSPageSize: true, margin: { top: '0', right: '0', bottom: '0', left: '0' } });
await browser.close();

const pdfBytes = fs.readFileSync(OUT_PDF);
const pdf = await PDFDocument.load(pdfBytes);
const count = pdf.getPageCount();
const size = (await pdf.getPage(0)).getSize();
console.log(`PDF: ${path.relative(ROOT, OUT_PDF)} · ${count} pages · ${(pdfBytes.length / 1024).toFixed(0)} KB · first page ${(size.width / 72 * 25.4).toFixed(0)} × ${(size.height / 72 * 25.4).toFixed(0)} mm`);
if (count !== TOTAL_REPORT_PAGES) console.warn(`WARNING: PDF has ${count} pages, expected ${TOTAL_REPORT_PAGES}. Check page overflow in print layout.`);
if (overflows.length) console.warn(`WARNING: ${overflows.length} page(s) report overflow in the browser layout — inspect previews: ${overflows.map((p) => p.n).join(', ')}.`);
if (!audit.fonts.display || !audit.fonts.body || !audit.fonts.mono) console.warn('WARNING: a webfont did not load; layout may differ. Check the network connection to fonts.googleapis.com.');
if (config.hasPlaceholders) console.log('NOTE: team names are still placeholders — edit tools/report-config.mjs, then run `npm run docs:report` again.');
console.log(JSON.stringify({ evidence }));
