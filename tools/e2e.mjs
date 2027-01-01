// End-to-end UI smoke test against the local demo stack:
//   apps/api  -> npm run demo   (http://localhost:8080, fresh seed)
//   apps/web  -> npm run build && npm run start   (http://localhost:3000, .env.local with dev auth)
// Covers: customer register -> login -> account order history, live tracking (SSE),
// staff register-before-login, admin transitions, CSV export, menu toggle, PNG upload, lookup.
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const out = path.join(import.meta.dirname, '_preview');
fs.mkdirSync(out, { recursive: true });
const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const BASE = process.env.WEB_URL || 'http://localhost:3000';
const API = process.env.API_URL || 'http://localhost:8080';
const PNG = path.join(root, 'apps', 'web', 'public', 'menu', 'pisang-goreng-keju.png');

function step(label) {
  console.log(`\n== ${label}`);
}
function ok(label) {
  console.log(`  ok ${label}`);
}
function check(cond, message) {
  if (!cond) throw new Error(message);
}

const errors = [];
function watch(ctx) {
  ctx.on('page', (p) => {
    p.on('console', (msg) => {
      if (msg.type() !== 'error') return;
      // The final tests intentionally open a non-existent order (404s are expected there).
      if (p.url().includes('K5-ZZZZ')) return;
      errors.push(`console: ${msg.text()}`);
    });
    p.on('pageerror', (err) => {
      if (p.url().includes('K5-ZZZZ')) return;
      errors.push(`pageerror: ${err.message}`);
    });
  });
}

const browser = await chromium.launch({ executablePath: CHROME });
const stamp = Date.now().toString().slice(-5);
const PASSWORD = 'KantinE2E123';
let code = '';

try {
  // =========================================================== customer ---
  step('Register a customer account on /register');
  const custCtx = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
  watch(custCtx);
  const cust = await custCtx.newPage();
  await cust.goto(BASE + '/register', { waitUntil: 'domcontentloaded' });
  await cust.locator('.auth-card').waitFor({ timeout: 20000 });
  check((await cust.locator('.role-option[data-role="customer"]').getAttribute('aria-checked')) === 'true', 'Customer role should be preselected');
  const custName = `Nadia E2E ${stamp}`;
  const custEmail = `nadia.${stamp}@example.com`;
  await cust.locator('input[name="name"]').fill(custName);
  await cust.locator('input[name="email"]').fill(custEmail);
  await cust.locator('input[name="password"]').fill(PASSWORD);
  await cust.locator('input[name="confirmPassword"]').fill(PASSWORD);
  await cust.locator('.auth-card button[type="submit"]').click();
  await cust.waitForURL((url) => url.pathname === '/akun', { timeout: 15000 });
  await cust.locator('.account-profile').waitFor({ timeout: 15000 });
  await cust.locator('.account-empty').waitFor({ timeout: 15000 });
  check((await cust.locator('.account-profile').innerText()).includes(custEmail), 'Account profile should show the registered email');
  ok('registered customer lands on /akun with an empty order history');

  step('Customer cannot open the Kitchen Console (staff registration required)');
  await cust.goto(BASE + '/admin', { waitUntil: 'domcontentloaded' });
  await cust.locator('.login-card--blocked').waitFor({ timeout: 15000 });
  check(/isn.t kitchen staff yet/i.test(await cust.locator('.login-card--blocked').innerText()), 'Blocked screen copy missing');
  ok('non-staff account is blocked with a register-as-staff prompt');

  step('Sign out, then sign back in via /login');
  await cust.goto(BASE + '/akun', { waitUntil: 'domcontentloaded' });
  await cust.getByRole('button', { name: /Sign out/i }).click();
  await cust.waitForURL((url) => url.pathname === '/', { timeout: 12000 });
  await cust.goto(BASE + '/login', { waitUntil: 'domcontentloaded' });
  await cust.locator('.auth-card').waitFor({ timeout: 15000 });
  await cust.locator('input[name="email"]').fill(custEmail);
  await cust.locator('input[name="password"]').fill(PASSWORD);
  await cust.locator('.auth-card button[type="submit"]').click();
  await cust.waitForURL((url) => url.pathname === '/akun', { timeout: 15000 });
  await cust.locator('.account-profile').waitFor({ timeout: 15000 });
  ok('login returns the customer to /akun');

  step('Signed-in customer adds Mie Aceh Daging x2 + Es Teh Tarik, opens the cart');
  await cust.goto(BASE + '/', { waitUntil: 'domcontentloaded' });
  await cust.locator('.menu-card').first().waitFor({ timeout: 20000 });
  const card = cust.locator('.menu-card', { hasText: 'Mie Aceh Daging' }).first();
  await card.locator('.add-btn').click();
  await cust.locator('.cart-btn__badge').waitFor();
  check((await cust.locator('.cart-btn__badge').innerText()).trim() === '1', 'Expected cart badge 1');
  await card.locator('button[aria-label="Add one more Mie Aceh Daging"]').click();
  await cust.waitForTimeout(200);
  check((await cust.locator('.cart-btn__badge').innerText()).trim() === '2', 'Expected cart badge 2');
  await cust.locator('.menu-card', { hasText: 'Es Teh Tarik' }).first().locator('.add-btn').click();
  await cust.waitForTimeout(200);
  await cust.locator('.cart-btn').click();
  await cust.locator('.cart-layer.is-open').waitFor();
  await cust.locator('.cart-account').waitFor();
  check((await cust.locator('input[name="customerName"]').inputValue()) === custName, 'Account name should prefill the cart');
  const note = 'Less spicy, extra crackers';
  await cust.locator('textarea[name="note"]').fill(note);
  await cust.locator('.cart-drawer button[role="radio"]', { hasText: 'Dine-in' }).click();
  await cust.waitForTimeout(500);
  await cust.screenshot({ path: path.join(out, 'e2e-cart.png') });
  ok('cart shows the signed-in account, prefilled name and 3 items');

  step('Place order and capture the pickup code');
  await cust.locator('.cart-form button[type="submit"]').click();
  await cust.locator('.code-ticket__code').waitFor({ timeout: 15000 });
  code = (await cust.locator('.code-ticket__code').innerText()).trim();
  check(/^K5-[A-Z2-9]{4}$/.test(code), `Unexpected pickup code: ${code}`);
  const saved = await (await fetch(`${API}/api/orders/${code}`)).json();
  const savedOrder = saved.order ?? saved;
  check(savedOrder.customerName === custName, `Customer name mismatch: ${savedOrder.customerName}`);
  check(savedOrder.note === note, `Note mismatch: ${savedOrder.note}`);
  check(savedOrder.orderType === 'dine_in', 'Order type mismatch');
  check(savedOrder.total === 43000, `Total mismatch: ${savedOrder.total}`);
  ok(`order ${code} saved with note, dine-in type and total Rp ${savedOrder.total}`);
  await cust.waitForTimeout(500);
  await cust.screenshot({ path: path.join(out, 'e2e-success.png') });

  step('/akun lists the new order in My orders');
  const akun = await custCtx.newPage();
  await akun.goto(BASE + '/akun', { waitUntil: 'domcontentloaded' });
  const acctOrder = akun.locator('.account-order', { hasText: code });
  await acctOrder.waitFor({ timeout: 15000 });
  check((await acctOrder.innerText()).includes('Mie Aceh Daging'), 'Account order should list Mie Aceh Daging');
  const token = await cust.evaluate(() => JSON.parse(localStorage.getItem('kantin-auth-v1') || '{}').token || '');
  const mine = await (await fetch(`${API}/api/orders/mine`, { headers: { Authorization: `Bearer ${token}` } })).json();
  check(JSON.stringify(mine).includes(code), 'GET /api/orders/mine does not include the new order');
  await akun.screenshot({ path: path.join(out, 'e2e-akun.png'), fullPage: true });
  await akun.close();
  ok('/akun and GET /api/orders/mine show the order');

  step('Follow "Track my order live" (SSE)');
  await cust.locator('a', { hasText: 'Track my order live' }).click();
  await cust.waitForURL(new RegExp(`/track/${code}$`));
  await cust.locator('.track-hero__text h1').waitFor({ timeout: 15000 });
  await cust.waitForFunction(() => /Order received!|The kitchen is on it/.test(document.querySelector('.track-hero__text h1')?.textContent || ''), null, { timeout: 15000 });
  await cust.locator('.conn-pill.is-live').waitFor({ timeout: 15000 });
  await cust.locator('.track-eta').waitFor({ timeout: 15000 });
  ok(`tracking page live for ${code} with ETA attached`);
  await cust.screenshot({ path: path.join(out, 'e2e-track-received.png'), fullPage: true });

  // ============================================================== staff ---
  step('Open /admin anonymously: staff must register before signing in');
  const staffCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  watch(staffCtx);
  const admin = await staffCtx.newPage();
  await admin.goto(BASE + '/admin', { waitUntil: 'domcontentloaded' });
  await admin.locator('.login-card').waitFor({ timeout: 20000 });
  check((await admin.locator('.login-card h2').innerText()).includes('Staff sign in'), 'Staff sign-in card missing');
  check((await admin.locator('.admin-shell').count()) === 0, 'Console should stay locked before login');
  await admin.screenshot({ path: path.join(out, 'e2e-admin-login.png') });
  ok('staff sign-in screen shown; console locked');

  step('Register a staff account from the console link');
  await admin.getByRole('link', { name: /Register a staff account first/i }).click();
  await admin.waitForURL(/\/register\?.*role=staff/, { timeout: 15000 });
  await admin.locator('.auth-card').waitFor({ timeout: 15000 });
  check((await admin.locator('.role-option[data-role="staff"]').getAttribute('aria-checked')) === 'true', 'Staff role should be preselected');
  await admin.locator('.auth-callout--staff').waitFor();
  const staffName = `Chef E2E ${stamp}`;
  const staffEmail = `chef.${stamp}@example.com`;
  await admin.locator('input[name="name"]').fill(staffName);
  await admin.locator('input[name="email"]').fill(staffEmail);
  await admin.locator('input[name="password"]').fill(PASSWORD);
  await admin.locator('input[name="confirmPassword"]').fill(PASSWORD);
  await admin.screenshot({ path: path.join(out, 'e2e-staff-register.png') });
  await admin.locator('.auth-card button[type="submit"]').click();
  await admin.waitForURL((url) => url.pathname === '/admin', { timeout: 15000 });
  await admin.locator('.order-card').first().waitFor({ timeout: 20000 });
  check((await admin.locator('.staff-chip__email').innerText()).trim() === staffEmail, 'Staff chip should show the registered email');
  ok('staff account created and console opened');

  const newCard = admin.locator('.board-col--amber .order-card', { hasText: code });
  await newCard.waitFor({ timeout: 15000 });
  ok('new order appears under "New orders"');
  await admin.screenshot({ path: path.join(out, 'e2e-admin-board.png'), fullPage: true });

  step('Admin: Start preparing → tracking updates live (SSE)');
  await newCard.getByRole('button', { name: /Start preparing/i }).click();
  await cust.waitForFunction(() => /The kitchen is on it/.test(document.querySelector('.track-hero__text h1')?.textContent || ''), null, { timeout: 12000 });
  ok('tracking headline changed to "The kitchen is on it" without reload');
  const prepCard = admin.locator('.board-col--orange .order-card', { hasText: code });
  await prepCard.waitFor({ timeout: 12000 });
  ok('order moved to Preparing column');

  step('Admin: Mark as ready → tracking celebrates');
  await prepCard.getByRole('button', { name: /Mark as ready/i }).click();
  await cust.waitForFunction(() => /Ready for pickup!/.test(document.querySelector('.track-hero__text h1')?.textContent || ''), null, { timeout: 12000 });
  await cust.locator('.celebrate-banner').waitFor({ timeout: 5000 }).catch(() => {});
  await cust.waitForTimeout(900);
  ok('tracking headline changed to "Ready for pickup!"');
  await cust.screenshot({ path: path.join(out, 'e2e-track-ready.png'), fullPage: true });

  step('Admin: Complete pickup → tracking shows completed; history lists it');
  const readyCard = admin.locator('.board-col--green .order-card', { hasText: code });
  await readyCard.waitFor({ timeout: 12000 });
  await readyCard.getByRole('button', { name: /Complete pickup/i }).click();
  await cust.waitForFunction(() => /Enjoy your meal!/.test(document.querySelector('.track-hero__text h1')?.textContent || ''), null, { timeout: 12000 });
  ok('tracking headline changed to "Enjoy your meal!"');
  await admin.waitForTimeout(1200);
  const historyRow = admin.locator('.history-table tbody tr', { hasText: code });
  await historyRow.waitFor({ timeout: 12000 });
  ok(`history row: ${(await historyRow.innerText()).replace(/\s+/g, ' ').slice(0, 90)}…`);

  step('Admin: System tab → export CSV (today)');
  await admin.getByRole('button', { name: /^System/ }).click();
  await admin.locator('.pipeline').waitFor({ timeout: 15000 });
  await admin.waitForTimeout(800);
  await admin.screenshot({ path: path.join(out, 'e2e-admin-system.png'), fullPage: true });
  const [download] = await Promise.all([
    admin.waitForEvent('download', { timeout: 15000 }),
    admin.getByRole('button', { name: /Download CSV/i }).click(),
  ]);
  const suggested = download.suggestedFilename();
  const csvPath = await download.path();
  const csv = fs.readFileSync(csvPath, 'utf8');
  check(/^kantin-orders-today-\d{12}\.csv$/.test(suggested), `Unexpected CSV filename: ${suggested}`);
  check(csv.includes(code), 'CSV does not include the new order');
  check(csv.includes('Order Code'), 'CSV header missing');
  check(/Dine-in/.test(csv), 'CSV missing the dine-in order type');
  check(csv.charCodeAt(0) === 0xfeff, 'CSV missing UTF-8 BOM');
  ok(`downloaded ${suggested} (${csv.split('\n').length} lines, BOM ok, contains ${code})`);
  fs.copyFileSync(csvPath, path.join(out, 'e2e-export.csv'));

  step('Admin: Menu tab → toggle "Martabak Mini" back in stock, then sold out again');
  await admin.getByRole('button', { name: /^Menu/ }).click();
  await admin.locator('.menu-row').first().waitFor({ timeout: 15000 });
  const martabak = admin.locator('.menu-row', { hasText: 'Martabak Mini' });
  const sw = martabak.locator('button[role="switch"]');
  check((await sw.getAttribute('aria-checked')) === 'false', 'Martabak Mini should start sold out');
  await sw.click();
  await admin.waitForFunction(() => {
    const row = [...document.querySelectorAll('.menu-row')].find((el) => el.textContent?.includes('Martabak Mini'));
    return row?.querySelector('button[role="switch"]')?.getAttribute('aria-checked') === 'true';
  }, null, { timeout: 8000 });
  ok('Martabak Mini toggled to available');
  await martabak.locator('button[role="switch"]').click();
  await admin.waitForFunction(() => {
    const row = [...document.querySelectorAll('.menu-row')].find((el) => el.textContent?.includes('Martabak Mini'));
    return row?.querySelector('button[role="switch"]')?.getAttribute('aria-checked') === 'false';
  }, null, { timeout: 8000 });
  ok('Martabak Mini toggled back to sold out');

  step('Admin: add a new dish with a PNG photo upload');
  await admin.getByRole('button', { name: /Add menu item/i }).click();
  await admin.locator('.modal-card').waitFor();
  await admin.locator('input[name="imageFile"]').setInputFiles(PNG);
  await admin.waitForFunction(() => (document.querySelector('.photo-preview__img')?.getAttribute('src') || '').includes('/uploads/'), null, { timeout: 15000 });
  const uploadedSrc = await admin.locator('.photo-preview__img').getAttribute('src');
  check((await admin.locator('.photo-controls__hint').innerText()).includes('PNG uploaded'), 'Upload hint should confirm the PNG upload');
  await admin.locator('.form-field input[type="text"]').first().fill('Pisang Goreng Keju Spesial');
  await admin.locator('.menu-form select').selectOption({ label: 'Desserts' });
  await admin.locator('.menu-form input[type="number"]').first().fill('15000');
  await admin.locator('.menu-form textarea').fill('Golden fried banana with melted cheese and chocolate drizzle — limited batch.');
  await admin.screenshot({ path: path.join(out, 'e2e-admin-upload.png') });
  await admin.getByRole('button', { name: /Add to menu/i }).click();
  await admin.locator('.modal-card').waitFor({ state: 'detached', timeout: 15000 });
  const uploadedRow = admin.locator('.menu-row', { hasText: 'Pisang Goreng Keju Spesial' });
  await uploadedRow.waitFor({ timeout: 15000 });
  const rowSrc = await uploadedRow.locator('.menu-row__thumb').getAttribute('src');
  check(rowSrc === uploadedSrc, `Menu row photo mismatch: ${rowSrc} vs ${uploadedSrc}`);
  const rowLoaded = await uploadedRow.locator('.menu-row__thumb').evaluate((img) => img.complete && img.naturalWidth > 0);
  check(rowLoaded, 'Uploaded dish photo did not load');
  const menuData = await (await fetch(`${API}/api/menu`)).json();
  const added = menuData.items.find((item) => item.name === 'Pisang Goreng Keju Spesial');
  check(
    added && /^\/uploads\/[0-9a-f-]+\.png$/i.test(added.imageUrl) && uploadedSrc.endsWith(added.imageUrl) && added.price === 15000,
    `API /api/menu does not expose the uploaded dish: ${JSON.stringify(added)}`
  );
  await admin.screenshot({ path: path.join(out, 'e2e-admin-menu-uploaded.png'), fullPage: true });
  ok(`PNG uploaded to ${uploadedSrc} and attached to ${added.name}`);

  step('Track lookup accepts a code without prefix in lowercase');
  await cust.goto(BASE + '/track', { waitUntil: 'domcontentloaded' });
  await cust.waitForFunction(() => {
    const input = document.querySelector('#order-code');
    return Boolean(input && Object.keys(input).some((key) => key.startsWith('__reactProps')));
  }, null, { timeout: 20000 });
  await cust.locator('.track-form__input input').fill(code.replace('K5-', '').toLowerCase());
  await cust.locator('.track-form button[type="submit"]').click();
  await cust.waitForURL(new RegExp(`/track/${code}$`), { timeout: 12000 });
  await cust.locator('.track-hero__text h1').waitFor({ timeout: 15000 });
  ok(`lookup navigated to /track/${code}`);

  step('Tracking a missing code shows a friendly empty state');
  await cust.goto(BASE + '/track/K5-ZZZZ', { waitUntil: 'domcontentloaded' });
  await cust.locator('.track-missing').waitFor({ timeout: 15000 });
  ok('not-found state rendered');

  await staffCtx.close();
  await custCtx.close();
} catch (error) {
  console.error('\nFAIL E2E FAILED:', error.message);
  errors.push(`E2E: ${error.message}`);
} finally {
  await browser.close();
}

if (errors.length) {
  console.log('\nERRORS:');
  for (const line of errors) console.log(' -', line);
  process.exitCode = 1;
} else {
  console.log('\nE2E flow passed with no console or page errors.');
}
