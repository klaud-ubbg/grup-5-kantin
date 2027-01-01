// Captures the final documentation screenshots from the production build.
// Prerequisites:
//   - apps/api: npm run demo          (http://localhost:8080, fresh seed recommended)
//   - apps/web: npm run build && npm run start   (http://localhost:3000, .env.local with dev auth)
// Output: docs/screenshots/*.png
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const out = path.join(root, 'docs', 'screenshots');
fs.mkdirSync(out, { recursive: true });
const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const BASE = process.env.WEB_URL || 'http://localhost:3000';
const PNG = path.join(root, 'apps', 'web', 'public', 'menu', 'pisang-goreng-keju.png');
const log = (msg) => console.log('-', msg);

const browser = await chromium.launch({ executablePath: CHROME });
const errors = [];
const watch = (ctx) => {
  ctx.on('page', (p) => {
    p.on('console', (m) => m.type() === 'error' && errors.push(`console: ${m.text()}`));
    p.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  });
};
const newDesktop = async () => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  watch(ctx);
  return ctx;
};
const settle = async (page, ms = 700) => {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(ms);
};
const shot = async (page, name, opts = {}) => {
  await page.screenshot({ path: path.join(out, name), ...opts });
  log(`saved ${name}`);
};

try {
  // ------------------------------------------------------------- sign in page
  const guestCtx = await newDesktop();
  const guest = await guestCtx.newPage();
  await guest.goto(BASE + '/login', { waitUntil: 'domcontentloaded' });
  await guest.locator('.auth-card').waitFor({ timeout: 20000 });
  await settle(guest);
  await shot(guest, '16-login.png');
  await guestCtx.close();

  // --------------------------------------------------------- customer flow
  const custCtx = await newDesktop();
  const page = await custCtx.newPage();

  await page.goto(BASE + '/register', { waitUntil: 'domcontentloaded' });
  await page.locator('.auth-card').waitFor({ timeout: 20000 });
  await page.locator('input[name="name"]').fill('Nadia Rahma');
  await page.locator('input[name="email"]').fill('nadia@kantinubbg.id');
  await page.locator('input[name="password"]').fill('KantinOnline8');
  await page.locator('input[name="confirmPassword"]').fill('KantinOnline8');
  await settle(page);
  await shot(page, '15-register-customer.png');

  await page.locator('.auth-card button[type="submit"]').click();
  await page.waitForURL((url) => url.pathname === '/akun', { timeout: 15000 });
  await page.locator('.account-profile').waitFor({ timeout: 15000 });
  await page.locator('.account-empty').waitFor({ timeout: 15000 });

  // ------------------------------------------------------------ 01 hero
  await page.goto(BASE + '/', { waitUntil: 'domcontentloaded' });
  await page.locator('.menu-card').first().waitFor({ timeout: 20000 });
  await settle(page, 1000);
  await shot(page, '01-storefront-hero.png');

  // ------------------------------------------------------------ 02 menu
  await page.evaluate(() => {
    const el = document.querySelector('#menu');
    if (el) window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 84);
  });
  await settle(page, 900);
  await shot(page, '02-storefront-menu.png');

  // ------------------------------------------------------------ 03 cart
  const addCard = page.locator('.menu-card', { hasText: 'Mie Aceh Daging' }).first();
  await page.locator('#menu').scrollIntoViewIfNeeded();
  await addCard.locator('.add-btn').click();
  const teaCard = page.locator('.menu-card', { hasText: 'Es Teh Tarik' }).first();
  await teaCard.locator('.add-btn').click();
  await page.waitForTimeout(300);
  await page.locator('.cart-btn').click();
  await page.locator('.cart-layer.is-open').waitFor();
  await page.locator('.cart-account').waitFor();
  await page.locator('textarea[name="note"]').fill('Less spicy, extra crackers please');
  await page.locator('.cart-drawer button[role="radio"]', { hasText: 'Pickup' }).click();
  await settle(page, 700);
  await shot(page, '03-cart-drawer.png');

  // ------------------------------------------------------- 04 confirmed
  await page.locator('.cart-form button[type="submit"]').click();
  await page.locator('.code-ticket__code').waitFor({ timeout: 15000 });
  const code = (await page.locator('.code-ticket__code').innerText()).trim();
  log(`order placed: ${code}`);
  await page.waitForTimeout(600);
  await shot(page, '04-order-confirmed.png');

  // --------------------------------------------------------- 17 my orders
  const akun = await custCtx.newPage();
  await akun.goto(BASE + '/akun', { waitUntil: 'domcontentloaded' });
  await akun.locator('.account-order', { hasText: code }).waitFor({ timeout: 15000 });
  await settle(akun, 800);
  await shot(akun, '17-akun-orders.png', { fullPage: true });
  await akun.close();

  // ------------------------------------------------------- 05 track live
  await page.locator('a', { hasText: 'Track my order live' }).click();
  await page.waitForURL(new RegExp(`/track/${code}$`));
  await page.locator('.track-eta').waitFor({ timeout: 20000 });
  await page.locator('.conn-pill.is-live').waitFor({ timeout: 15000 });
  await settle(page, 600);
  await shot(page, '05-track-received.png', { fullPage: true });

  // ------------------------------------------------------------ staff flow
  const staffCtx = await newDesktop();
  const admin = await staffCtx.newPage();
  await admin.goto(BASE + '/admin', { waitUntil: 'domcontentloaded' });
  await admin.locator('.login-card').waitFor({ timeout: 20000 });
  await settle(admin, 600);
  await shot(admin, '18-admin-login.png');

  await admin.getByRole('link', { name: /Register a staff account first/i }).click();
  await admin.waitForURL(/\/register\?.*role=staff/, { timeout: 15000 });
  await admin.locator('.auth-card').waitFor({ timeout: 15000 });
  await admin.locator('input[name="name"]').fill('Rizal Pratama');
  await admin.locator('input[name="email"]').fill('rizal@kantinubbg.id');
  await admin.locator('input[name="password"]').fill('DapurKantin8');
  await admin.locator('input[name="confirmPassword"]').fill('DapurKantin8');
  await settle(admin, 500);
  await shot(admin, '19-staff-register.png');

  await admin.locator('.auth-card button[type="submit"]').click();
  await admin.waitForURL((url) => url.pathname === '/admin', { timeout: 15000 });
  await admin.locator('.order-card').first().waitFor({ timeout: 20000 });
  const newCard = admin.locator('.board-col--amber .order-card', { hasText: code });
  await newCard.waitFor({ timeout: 15000 });
  await settle(admin, 800);
  await shot(admin, '06-admin-orders.png', { fullPage: true });

  // Start preparing → live SSE update on the tracking tab
  await newCard.getByRole('button', { name: /Start preparing/i }).click();
  await page.waitForFunction(() => /The kitchen is on it/.test(document.querySelector('.track-hero__text h1')?.textContent || ''), null, { timeout: 12000 });
  await admin.locator('.board-col--orange .order-card', { hasText: code }).waitFor({ timeout: 12000 });
  await admin.waitForTimeout(2400); // let the toast fade so the screenshot is clean
  await admin.evaluate(() => window.scrollTo(0, 0));
  await admin.waitForTimeout(300);
  await shot(admin, '07-admin-orders-preparing.png', { fullPage: true });
  await page.waitForTimeout(800);
  await shot(page, '08-track-preparing.png', { fullPage: true });

  // Menu tab
  await admin.getByRole('button', { name: /^Menu/ }).click();
  await admin.locator('.menu-row').first().waitFor({ timeout: 15000 });
  await settle(admin, 900);
  await shot(admin, '09-admin-menu.png', { fullPage: true });

  // Add a dish with a PNG photo upload
  await admin.getByRole('button', { name: /Add menu item/i }).click();
  await admin.locator('.modal-card').waitFor();
  await admin.locator('input[name="imageFile"]').setInputFiles(PNG);
  await admin.waitForFunction(() => (document.querySelector('.photo-preview__img')?.getAttribute('src') || '').includes('/uploads/'), null, { timeout: 15000 });
  await admin.locator('.form-field input[type="text"]').first().fill('Pisang Goreng Keju Spesial');
  await admin.locator('.menu-form select').selectOption({ label: 'Desserts' });
  await admin.locator('.menu-form input[type="number"]').first().fill('15000');
  await admin.locator('.menu-form textarea').fill('Golden fried banana with melted cheese and chocolate drizzle — limited batch.');
  await admin.waitForTimeout(600);
  await shot(admin, '20-admin-menu-upload.png');
  await admin.getByRole('button', { name: /Add to menu/i }).click();
  await admin.locator('.modal-card').waitFor({ state: 'detached', timeout: 15000 });
  const uploadedRow = admin.locator('.menu-row', { hasText: 'Pisang Goreng Keju Spesial' });
  await uploadedRow.waitFor({ timeout: 15000 });
  await uploadedRow.scrollIntoViewIfNeeded();
  await admin.waitForTimeout(700);
  await shot(admin, '21-admin-menu-uploaded.png');

  // System tab (wait for auto-refresh + toast fade)
  await admin.getByRole('button', { name: /^System/ }).click();
  await admin.locator('.pipeline').waitFor({ timeout: 15000 });
  await admin.waitForTimeout(2600);
  await admin.evaluate(() => window.scrollTo(0, 0));
  await admin.waitForTimeout(250);
  await shot(admin, '10-admin-system.png', { fullPage: true });

  // Ready → tracking celebration
  await admin.getByRole('button', { name: /^Orders/ }).click();
  const prepCard = admin.locator('.board-col--orange .order-card', { hasText: code });
  await prepCard.waitFor({ timeout: 15000 });
  await prepCard.getByRole('button', { name: /Mark as ready/i }).click();
  await page.waitForFunction(() => /Ready for pickup!/.test(document.querySelector('.track-hero__text h1')?.textContent || ''), null, { timeout: 12000 });
  await page.waitForTimeout(1100);
  await shot(page, '11-track-ready.png', { fullPage: true });
  await staffCtx.close();

  // ------------------------------------------------------------------ lookup
  await page.goto(BASE + '/track', { waitUntil: 'domcontentloaded' });
  await page.locator('.track-form').waitFor({ timeout: 15000 });
  await settle(page, 700);
  await shot(page, '12-track-lookup.png');
  await custCtx.close();

  // ------------------------------------------------------------------ mobile
  const mobile = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
  });
  watch(mobile);
  const m = await mobile.newPage();
  await m.goto(BASE + '/', { waitUntil: 'domcontentloaded' });
  await m.locator('.menu-card').first().waitFor({ timeout: 20000 });
  await settle(m, 900);
  await m.screenshot({ path: path.join(out, '13-mobile-storefront.png') });
  log('saved 13-mobile-storefront.png');
  await m.goto(`${BASE}/track/${code}`, { waitUntil: 'domcontentloaded' });
  await m.locator('.track-eta').waitFor({ timeout: 20000 });
  await settle(m, 1100);
  await m.screenshot({ path: path.join(out, '14-mobile-track.png'), fullPage: true });
  log('saved 14-mobile-track.png');
  await m.goto(BASE + '/login', { waitUntil: 'domcontentloaded' });
  await m.locator('.auth-card').waitFor({ timeout: 15000 });
  await settle(m, 700);
  await m.screenshot({ path: path.join(out, '22-mobile-login.png'), fullPage: true });
  log('saved 22-mobile-login.png');
  await m.goto(BASE + '/register?role=staff', { waitUntil: 'domcontentloaded' });
  await m.locator('.auth-card').waitFor({ timeout: 15000 });
  await settle(m, 700);
  await m.screenshot({ path: path.join(out, '23-mobile-register.png'), fullPage: true });
  log('saved 23-mobile-register.png');
  await mobile.close();
} catch (error) {
  console.error('FAIL screenshot run failed:', error.message);
  errors.push(error.message);
} finally {
  await browser.close();
}

if (errors.length) {
  console.log('\nERRORS:');
  for (const line of errors) console.log(' -', line);
  process.exitCode = 1;
} else {
  console.log('\nAll screenshots captured with no console/page errors.');
}
