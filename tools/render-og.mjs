// Renders the 1200x630 Open Graph / social preview image with the local Chrome.
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const outWeb = path.join(root, 'apps', 'web', 'public', 'brand', 'og-image.png');
const outBrand = path.join(root, 'brand', 'png', 'og-image-1200x630.png');
const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const foodPath = path.join(root, 'apps', 'web', 'public', 'menu', 'hero-mie-aceh.png');
const foodData = `data:image/png;base64,${fs.readFileSync(foodPath).toString('base64')}`;

const markSvg = `
<svg width="76" height="76" viewBox="0 0 512 512" fill="none" xmlns="http://www.w3.org/2000/svg">
  <rect width="512" height="512" rx="116" fill="#1F5D42"/>
  <circle cx="404" cy="108" r="26" fill="#F0B24A"/>
  <path d="M192 200c-11-18 11-31 0-50M256 190c-11-18 11-31 0-50M320 200c-11-18 11-31 0-50" stroke="#F7F1E4" stroke-width="22" stroke-linecap="round" fill="none"/>
  <rect x="96" y="250" width="320" height="28" rx="14" fill="#F7F1E4"/>
  <path d="M120 278h272c-10 76-64 126-136 126S130 354 120 278Z" fill="#F7F1E4"/>
  <rect x="208" y="400" width="96" height="26" rx="13" fill="#F7F1E4"/>
</svg>`;

const html = `<!doctype html>
<html><head><meta charset="utf-8"/>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,400..800&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=JetBrains+Mono:wght@700;800&display=swap" rel="stylesheet">
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  html, body { width: 1200px; height: 630px; overflow: hidden; }
  body { font-family: 'Plus Jakarta Sans', sans-serif; background: #17221C; color: #F7F1E4; }
  .wrap { display: flex; height: 100%; }
  .left { width: 720px; padding: 52px 54px 48px 60px; display: flex; flex-direction: column; }
  .brand { display: flex; align-items: center; gap: 16px; }
  .brand svg { display: block; }
  .brand-word { font-family: 'Bricolage Grotesque', sans-serif; font-weight: 800; font-size: 40px; letter-spacing: -1.5px; line-height: 1; color: #F7F1E4; }
  .brand-word span { color: #F0B24A; margin-left: 3px; }
  .brand-tag { margin-top: 7px; font-size: 11.5px; font-weight: 700; letter-spacing: 3px; text-transform: uppercase; color: #A9B8AC; }
  .kicker { display: inline-flex; align-items: center; gap: 10px; margin-top: 46px; font-size: 14px; font-weight: 700; letter-spacing: 2.2px; text-transform: uppercase; color: #F0B24A; }
  .kicker i { width: 9px; height: 9px; border-radius: 50%; background: #6FCF97; display: inline-block; }
  h1 { margin-top: 16px; font-family: 'Bricolage Grotesque', sans-serif; font-weight: 800; font-size: 78px; line-height: .96; letter-spacing: -3.6px; color: #F7F1E4; }
  h1 span { display: block; color: #F0B24A; }
  .lead { margin-top: 20px; max-width: 540px; font-size: 18px; line-height: 1.55; font-weight: 500; color: #C9D4CB; }
  .foot { margin-top: auto; display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
  .chip { padding: 8px 14px; border: 1px solid rgba(247, 241, 228, .25); border-radius: 8px; font-size: 13px; font-weight: 700; color: #F7F1E4; }
  .right { flex: 1; position: relative; padding: 40px 40px 40px 0; }
  .photo { width: 100%; height: 100%; border-radius: 22px; background-image: url('${foodData}'); background-size: cover; background-position: center; }
  .card { position: absolute; left: -34px; bottom: 62px; background: #F7F1E4; color: #17221C; border-radius: 14px; padding: 18px 22px; box-shadow: 0 18px 40px rgba(0,0,0,.28); min-width: 236px; }
  .card small { display: block; font-size: 11px; font-weight: 800; letter-spacing: 2px; text-transform: uppercase; color: #5D665F; }
  .card strong { display: block; margin-top: 6px; font-family: 'JetBrains Mono', monospace; font-size: 27px; letter-spacing: 1px; }
  .card em { display: block; margin-top: 10px; font-style: normal; font-size: 13px; font-weight: 700; color: #C8451B; }
</style></head>
<body>
  <div class="wrap">
    <div class="left">
      <div class="brand">
        ${markSvg}
        <div>
          <div class="brand-word">Kantin<span>Online</span></div>
          <div class="brand-tag">Kantin UBBG · Pre-order canteen</div>
        </div>
      </div>
      <div class="kicker"><i></i> Live at g5.cloud-projects.web.id</div>
      <h1>Skip the queue.<span>Lunch is ready.</span></h1>
      <p class="lead">Pre-order canteen favourites, follow your ticket live from the kitchen, and pick up the moment your meal is ready.</p>
      <div class="foot">
        <span class="chip">Group 5 · Cloud Computing</span>
        <span class="chip">Vercel · Render · Upstash · Supabase</span>
      </div>
    </div>
    <div class="right">
      <div class="photo"></div>
      <div class="card">
        <small>Pickup code</small>
        <strong>K5-7Q2M</strong>
        <em>Estimated ready in ~12 min</em>
      </div>
    </div>
  </div>
</body></html>`;

const browser = await chromium.launch({ executablePath: CHROME });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
await page.setContent(html, { waitUntil: 'networkidle' }).catch(async () => {
  await page.setContent(html, { waitUntil: 'load' });
});
await page.evaluate(() => document.fonts.ready).catch(() => undefined);
await page.waitForTimeout(300);
await page.screenshot({ path: outWeb });
fs.copyFileSync(outWeb, outBrand);
await browser.close();
console.log('rendered og-image.png');
