// Quick visual QA helper: captures preview screenshots into tools/_preview.
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';

const out = path.join(import.meta.dirname, '_preview');
fs.mkdirSync(out, { recursive: true });
const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const BASE = process.env.WEB_URL || 'http://localhost:3000';
const only = process.argv[2] || 'all';

const browser = await chromium.launch({ executablePath: CHROME });
const errors = [];

async function newPage(width, height, mobile = false) {
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: mobile ? 2 : 1,
    isMobile: mobile,
    hasTouch: mobile,
    userAgent: mobile
      ? 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36'
      : undefined,
  });
  const page = await context.newPage();
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`[${width}px] console: ${msg.text()}`);
  });
  page.on('pageerror', (err) => errors.push(`[${width}px] pageerror: ${err.message}`));
  return { context, page };
}

async function shot(page, name, opts = {}) {
  await page.screenshot({ path: path.join(out, name), ...opts });
  console.log('shot', name);
}

async function waitReady(page) {
  await page.waitForLoadState('networkidle').catch(() => {});
  await page.waitForTimeout(700);
}

if (only === 'all' || only === 'home') {
  const { context, page } = await newPage(1440, 900);
  await page.goto(BASE + '/', { waitUntil: 'domcontentloaded' });
  await waitReady(page);
  await shot(page, 'home-desktop-hero.png');
  await shot(page, 'home-desktop-full.png', { fullPage: true });
  // menu section viewport
  await page.locator('#menu').scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);
  await shot(page, 'home-desktop-menu.png');
  await context.close();

  const m = await newPage(390, 844, true);
  await m.page.goto(BASE + '/', { waitUntil: 'domcontentloaded' });
  await waitReady(m.page);
  await shot(m.page, 'home-mobile-hero.png');
  await shot(m.page, 'home-mobile-full.png', { fullPage: true });
  await m.context.close();
}

if (only === 'all' || only === 'track') {
  const { context, page } = await newPage(1440, 900);
  await page.goto(BASE + '/track', { waitUntil: 'domcontentloaded' });
  await waitReady(page);
  await shot(page, 'track-lookup.png');
  await page.goto(BASE + '/track/K5-9XK4', { waitUntil: 'domcontentloaded' });
  await waitReady(page);
  await page.waitForTimeout(800);
  await shot(page, 'track-preparing.png', { fullPage: true });
  await page.goto(BASE + '/track/K5-3HTR', { waitUntil: 'domcontentloaded' });
  await waitReady(page);
  await page.waitForTimeout(600);
  await shot(page, 'track-ready.png', { fullPage: true });
  await context.close();

  const m = await newPage(390, 844, true);
  await m.page.goto(BASE + '/track/K5-3HTR', { waitUntil: 'domcontentloaded' });
  await waitReady(m.page);
  await m.page.waitForTimeout(600);
  await shot(m.page, 'track-mobile.png', { fullPage: true });
  await m.context.close();
}

if (only === 'all' || only === 'admin') {
  const { context, page } = await newPage(1440, 900);
  await page.goto(BASE + '/admin', { waitUntil: 'domcontentloaded' });
  await waitReady(page);
  await page.waitForTimeout(900);
  await shot(page, 'admin-orders.png', { fullPage: true });
  await page.getByRole('button', { name: /^Menu/ }).click();
  await page.waitForTimeout(900);
  await shot(page, 'admin-menu.png', { fullPage: true });
  await page.getByRole('button', { name: /^System/ }).click();
  await page.waitForTimeout(900);
  await shot(page, 'admin-system.png', { fullPage: true });
  await context.close();
}

await browser.close();
if (errors.length) {
  console.log('\nERRORS:');
  for (const line of errors) console.log(' -', line);
} else {
  console.log('\nNo console/page errors.');
}
