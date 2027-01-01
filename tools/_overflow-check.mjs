import { chromium } from 'playwright-core';
const width = Number(process.argv[2] || 768);
const route = process.argv[3] || '/';
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
const ctx = await browser.newContext({ viewport: { width, height: 900 }, locale: 'en-US' });
const page = await ctx.newPage();
await page.goto('http://localhost:3000' + route, { waitUntil: 'networkidle' });
await page.waitForTimeout(500);
const list = await page.evaluate(() => {
  const out = [];
  for (const el of document.querySelectorAll('body *')) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && (r.right > window.innerWidth + 1 || r.left < -1)) {
      const cs = getComputedStyle(el);
      out.push({
        tag: el.tagName,
        cls: (el.className && el.className.baseVal !== undefined ? el.className.baseVal : el.className) || '',
        left: Math.round(r.left),
        right: Math.round(r.right),
        w: Math.round(r.width),
        pos: cs.position,
        transform: cs.transform.slice(0, 60),
      });
    }
  }
  return out.slice(0, 50);
});
console.log('scrollW', await page.evaluate(() => document.documentElement.scrollWidth));
console.log(JSON.stringify(list, null, 2));
await browser.close();
