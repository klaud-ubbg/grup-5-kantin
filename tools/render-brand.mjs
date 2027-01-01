// Renders brand SVGs to PNG using the locally installed Chrome (no downloads).
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const brand = path.join(root, 'brand');
const out = path.join(brand, 'png');
fs.mkdirSync(out, { recursive: true });

const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';

const sizes = {
  'logo-mark.svg': { w: 512, h: 512 },
  'logo-horizontal-light.svg': { w: 468, h: 128 },
  'logo-horizontal-dark.svg': { w: 468, h: 128 },
  'logo-stacked-light.svg': { w: 360, h: 300 },
  'logo-stacked-dark.svg': { w: 360, h: 300 },
};

const jobs = [
  ['logo-mark.svg', 'logo-mark-1024.png', 1024],
  ['logo-mark.svg', 'logo-mark-512.png', 512],
  ['logo-mark.svg', 'logo-mark-192.png', 192],
  ['logo-mark.svg', 'logo-mark-180.png', 180],
  ['logo-mark.svg', 'logo-mark-64.png', 64],
  ['logo-mark.svg', 'logo-mark-32.png', 32],
  ['logo-mark.svg', 'logo-mark-16.png', 16],
  ['logo-horizontal-light.svg', 'logo-horizontal-light.png', 1404],
  ['logo-horizontal-dark.svg', 'logo-horizontal-dark.png', 1404],
  ['logo-stacked-light.svg', 'logo-stacked-light.png', 1080],
  ['logo-stacked-dark.svg', 'logo-stacked-dark.png', 1080],
];

const browser = await chromium.launch({ executablePath: CHROME });
for (const [src, dst, width] of jobs) {
  const svg = fs.readFileSync(path.join(brand, src), 'utf8');
  const { w, h } = sizes[src];
  const height = Math.round((width * h) / w);
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  await page.setContent(
    `<html><head><link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,400..800&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet"></head><body style="margin:0;background:transparent"><div style="width:${width}px;height:${height}px">${svg.replace('<svg ', `<svg style="width:100%;height:100%;display:block" `)}</div></body></html>`,
    { waitUntil: 'networkidle' }
  );
  await page.evaluate(() => document.fonts.ready).catch(() => undefined);
  await page.screenshot({ path: path.join(out, dst), omitBackground: true });
  await page.close();
  console.log('rendered', dst, `${width}x${height}`);
}
await browser.close();
