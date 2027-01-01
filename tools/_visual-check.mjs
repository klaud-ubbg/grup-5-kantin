import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';

const out = path.join(import.meta.dirname, '_preview');
fs.mkdirSync(out, { recursive: true });
const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const BASE = 'http://localhost:3000';
const API = 'http://localhost:8080';

const errors = [];
function watch(page) {
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`console: ${msg.text()} @ ${page.url()}`);
  });
  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message} @ ${page.url()}`));
}

async function overflow(page) {
  return page.evaluate(() => ({
    scrollW: document.documentElement.scrollWidth,
    innerW: window.innerWidth,
    bodyScrollW: document.body.scrollWidth,
  }));
}

function check(cond, message) {
  if (!cond) {
    console.log('  FAIL', message);
    process.exitCode = 1;
  } else {
    console.log('  ok  ', message);
  }
}

const browser = await chromium.launch({ executablePath: CHROME });

// ------------------------------------------------------------------ desktop EN
{
  console.log('\n== desktop 1440x900 EN');
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'en-US' });
  const page = await ctx.newPage();
  watch(page);
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(400);

  check((await page.locator('html').getAttribute('lang')) === 'en', 'html lang is en by default');
  const ov = await overflow(page);
  check(ov.scrollW <= ov.innerW, `no horizontal overflow 1440 (${ov.scrollW}/${ov.innerW})`);

  const activeCount = await page.locator('.hero-slide.is-active').count();
  check(activeCount === 1, 'exactly one active hero slide');
  const heroName = (await page.locator('.hero-slide.is-active .hero-slide__row strong').innerText()).trim();
  check(heroName === 'Mie Aceh Daging', `active slide starts at Mie Aceh Daging (${heroName})`);

  // Geometry: ticket sits below the deck (no overlap) and caption stays inside the active slide.
  const geo = await page.evaluate(() => {
    const rect = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, width: r.width, height: r.height };
    };
    const deck = rect('.hero-stage__deck');
    const slide = rect('.hero-slide.is-active');
    const caption = rect('.hero-slide.is-active .hero-slide__caption');
    const ticket = rect('.hero-ticket');
    const media = rect('.hero__media');
    const grid = rect('.hero__grid');
    return { deck, slide, caption, ticket, media, grid };
  });
  check(geo.ticket.top >= geo.deck.bottom - 2, `ticket below deck (ticket.top ${geo.ticket.top.toFixed(1)} vs deck.bottom ${geo.deck.bottom.toFixed(1)})`);
  check(geo.caption.bottom <= geo.slide.bottom + 2, 'caption inside active slide vertically');
  check(geo.caption.left >= geo.slide.left - 2 && geo.caption.right <= geo.slide.right + 2, 'caption inside active slide horizontally');
  check(geo.media.right <= geo.grid.right + 2, 'hero media stays inside grid');

  // Screenshot hero only and top of page
  await page.locator('.hero').screenshot({ path: path.join(out, 'visual-hero-desktop-en.png') });
  await page.screenshot({ path: path.join(out, 'visual-top-desktop-en.png') });

  // Carousel controls
  const countText = async () => (await page.locator('.hero-stage__count').innerText()).trim();
  check((await countText()) === '01 / 05', `counter starts 01 / 05 (${await countText()})`);
  await page.getByRole('button', { name: 'Next dish' }).click();
  await page.waitForTimeout(650);
  check((await countText()) === '02 / 05', `next arrow advances to 02 / 05 (${await countText()})`);
  const name2 = (await page.locator('.hero-slide.is-active .hero-slide__row strong').innerText()).trim();
  check(name2 === 'Nasi Gurih Ayam', `second slide is Nasi Gurih Ayam (${name2})`);
  await page.getByRole('tab', { name: 'Show Es Teh Tarik' }).click();
  await page.waitForTimeout(650);
  check((await countText()) === '05 / 05', `dot jumps to 05 / 05 (${await countText()})`);
  await page.getByRole('button', { name: 'Previous dish' }).click();
  await page.waitForTimeout(650);
  check((await countText()) === '04 / 05', `prev arrow goes to 04 / 05 (${await countText()})`);
  await page.mouse.move(10, 10);

  // Autoplay advances after 4.2s when not hovered; wait inside page with mouse at corner
  const beforeAuto = await countText();
  await page.waitForTimeout(4700);
  const afterAuto = await countText();
  check(beforeAuto !== afterAuto, `autoplay advances slide (${beforeAuto} -> ${afterAuto})`);

  // Language toggle EN -> ID
  const heroTitleEN = (await page.locator('.hero__title').innerText()).trim();
  await page.getByRole('button', { name: 'Baca dalam Bahasa Indonesia' }).click();
  await page.waitForTimeout(300);
  check((await page.locator('html').getAttribute('lang')) === 'id', 'html lang switches to id');
  const stored = await page.evaluate(() => localStorage.getItem('kantin-lang-v1'));
  check(stored === 'id', 'language persisted in localStorage');
  const heroTitleID = (await page.locator('.hero__title').innerText()).trim();
  check(heroTitleID !== heroTitleEN, `hero title translated (${heroTitleID.replace(/\n/g, ' / ')})`);
  const navText = (await page.locator('.navbar').innerText()).replace(/\s+/g, ' ');
  console.log('  nav ID:', navText);
  const firstDesc = (await page.locator('.menu-card__desc').first().innerText()).trim();
  console.log('  first menu desc ID:', firstDesc);
  check(!firstDesc.startsWith('Coconut-infused'), 'menu description translated in ID');
  const footerID = (await page.locator('.footer').innerText()).replace(/\s+/g, ' ').slice(0, 220);
  console.log('  footer ID:', footerID);
  await page.locator('.hero').screenshot({ path: path.join(out, 'visual-hero-desktop-id.png') });
  await page.screenshot({ path: path.join(out, 'visual-top-desktop-id.png'), fullPage: false });

  // Toggle back and reload to check persistence
  await page.getByRole('button', { name: 'Read in English' }).click();
  await page.waitForTimeout(250);
  check((await page.locator('html').getAttribute('lang')) === 'en', 'toggle back to en');
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(300);
  check((await page.locator('html').getAttribute('lang')) === 'en', 'stays en after reload');

  // Open cart drawer in ID & check labels
  await page.getByRole('button', { name: 'Baca dalam Bahasa Indonesia' }).click();
  await page.waitForTimeout(250);
  const addBtn = page.locator('button[aria-label^="Tambah satu"]').first();
  if (await addBtn.count()) {
    await addBtn.click();
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(out, 'visual-cart-desktop-id.png') });
    const cartText = (await page.locator('.cart-drawer').innerText()).replace(/\s+/g, ' ').slice(0, 400);
    console.log('  cart ID:', cartText);
    await page.keyboard.press('Escape');
  } else {
    console.log('  (add button in ID not found; skipping cart)');
  }

  // Public pages in ID
  for (const route of ['/login', '/register', '/track', '/track/K5-9XK4']) {
    await page.goto(BASE + route, { waitUntil: 'networkidle' });
    await page.waitForTimeout(500);
    const ovr = await overflow(page);
    check(ovr.scrollW <= ovr.innerW, `no horizontal overflow ${route} ID (${ovr.scrollW}/${ovr.innerW})`);
    const heading = (await page.locator('h1, h2').first().innerText()).replace(/\s+/g, ' ').trim();
    console.log(`  ${route} ID heading:`, heading);
    await page.screenshot({ path: path.join(out, `visual${route.replace(/\//g, '-')}-id.png`) });
  }

  await ctx.close();
}

// ------------------------------------------------------------------ desktop ID admin
{
  console.log('\n== admin console ID (staff session)');
  const reg = await fetch(API + '/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Admin Visual',
      email: `visual.staff.${Date.now()}@kantin.test`,
      password: 'rahasia12345',
      role: 'staff',
    }),
  });
  const session = await reg.json();
  check(reg.ok && session.token, 'staff account registered via dev API');
  if (session.token) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'en-US' });
    await ctx.addInitScript((sess) => {
      localStorage.setItem('kantin-lang-v1', 'id');
      localStorage.setItem('kantin-auth-v1', JSON.stringify(sess));
    }, session);
    const page = await ctx.newPage();
    watch(page);
    await page.goto(BASE + '/admin', { waitUntil: 'networkidle' });
    await page.waitForTimeout(900);
    check((await page.locator('html').getAttribute('lang')) === 'id', 'admin html lang id');
    const ovr = await overflow(page);
    check(ovr.scrollW <= ovr.innerW, `no horizontal overflow /admin ID (${ovr.scrollW}/${ovr.innerW})`);
    const board = (await page.locator('.admin-page-head').first().innerText()).replace(/\s+/g, ' ');
    console.log('  admin orders head ID:', board);
    await page.screenshot({ path: path.join(out, 'visual-admin-orders-id.png') });
    await page.getByRole('button', { name: /^Menu/ }).first().click().catch(() => {});
    await page.waitForTimeout(800);
    await page.screenshot({ path: path.join(out, 'visual-admin-menu-id.png') });
    await page.getByRole('button', { name: /^Sistem/ }).first().click().catch(() => {});
    await page.waitForTimeout(900);
    await page.screenshot({ path: path.join(out, 'visual-admin-system-id.png') });
    await ctx.close();
  }
}

// ------------------------------------------------------------------ mobile EN + ID (390 / 360) and locale auto-detect
for (const width of [390, 360]) {
  for (const lang of ['en', 'id']) {
    const height = width === 390 ? 844 : 800;
    console.log(`\n== mobile ${width}x${height} ${lang.toUpperCase()}`);
    const ctx = await browser.newContext({
      viewport: { width, height },
      locale: lang === 'id' ? 'id-ID' : 'en-US',
      isMobile: true,
      hasTouch: true,
      deviceScaleFactor: 2,
    });
    if (lang === 'en') {
      await ctx.addInitScript(() => localStorage.setItem('kantin-lang-v1', 'en'));
    }
    const page = await ctx.newPage();
    watch(page);
    await page.goto(BASE + '/', { waitUntil: 'networkidle' });
    await page.waitForTimeout(600);
    if (lang === 'id') {
      check((await page.locator('html').getAttribute('lang')) === 'id', 'id-ID browser auto-selects Indonesian');
    }
    const ov = await overflow(page);
    check(ov.scrollW <= ov.innerW, `no horizontal overflow ${width} ${lang} (${ov.scrollW}/${ov.innerW})`);
    const navBox = await page.evaluate(() => {
      const nav = document.querySelector('.navbar__inner');
      const r = nav.getBoundingClientRect();
      return { left: r.left, right: r.right, height: r.height, scrollW: nav.scrollWidth, clientW: nav.clientWidth };
    });
    check(navBox.scrollW <= navBox.clientW + 1, `navbar content fits at ${width} ${lang} (${navBox.scrollW}/${navBox.clientW})`);
    const ticketGeo = await page.evaluate(() => {
      const deck = document.querySelector('.hero-stage__deck').getBoundingClientRect();
      const ticket = document.querySelector('.hero-ticket').getBoundingClientRect();
      const slide = document.querySelector('.hero-slide.is-active').getBoundingClientRect();
      return { deckBottom: deck.bottom, ticketTop: ticket.top, deckLeft: deck.left, deckRight: deck.right, slideLeft: slide.left, slideRight: slide.right };
    });
    check(ticketGeo.ticketTop >= ticketGeo.deckBottom - 2, `mobile ticket below deck (${ticketGeo.ticketTop.toFixed(0)} >= ${ticketGeo.deckBottom.toFixed(0)})`);
    check(ticketGeo.deckLeft >= 0 && ticketGeo.deckRight <= width + 1, 'mobile hero deck within viewport');
    await page.screenshot({ path: path.join(out, `visual-mobile-${width}-${lang}-top.png`) });
    await page.locator('.hero').screenshot({ path: path.join(out, `visual-mobile-${width}-${lang}-hero.png`) });
    // toggle visible and clickable
    const toggleBox = await page.locator('.nav-auth .lang-toggle, .navbar .lang-toggle').first().boundingBox();
    check(Boolean(toggleBox && toggleBox.width > 20), `language toggle visible at ${width} (${toggleBox ? Math.round(toggleBox.width) : 0}px)`);
    await ctx.close();
  }
}

// ------------------------------------------------------------------ intermediate widths
for (const width of [1100, 960, 768, 520]) {
  console.log(`\n== width ${width}`);
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, locale: 'en-US' });
  const page = await ctx.newPage();
  watch(page);
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(400);
  const ov = await overflow(page);
  check(ov.scrollW <= ov.innerW, `no horizontal overflow ${width} (${ov.scrollW}/${ov.innerW})`);
  await page.locator('.hero').screenshot({ path: path.join(out, `visual-hero-${width}-en.png`) });
  await ctx.close();
}

await browser.close();

const realErrors = errors.filter((e) => !/favicon|404 \(Not Found\)/.test(e));
console.log('\n== console errors:', realErrors.length);
for (const e of realErrors) console.log('  ', e);
if (realErrors.length) process.exitCode = 1;
console.log(process.exitCode ? '\nVISUAL CHECK FAILED' : '\nVISUAL CHECK PASSED');
