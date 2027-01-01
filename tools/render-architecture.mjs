// Renders tools/diagrams/architecture.html → docs/architecture.png (1680×1050 @2x).
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const root = path.resolve(import.meta.dirname, '..');
const htmlPath = path.join(root, 'tools', 'diagrams', 'architecture.html');
const outDir = path.join(root, 'docs');
const out = path.join(outDir, 'architecture.png');
const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';

fs.mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ executablePath: CHROME });
const page = await browser.newPage({ viewport: { width: 1680, height: 1050 }, deviceScaleFactor: 2 });
const failures = [];
page.on('requestfailed', (req) => failures.push(`${req.url()} — ${req.failure()?.errorText}`));
await page.goto(pathToFileURL(htmlPath).href, { waitUntil: 'networkidle' });
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(500);
const fonts = await page.evaluate(() => ({
  display: document.fonts.check('800 30px "Bricolage Grotesque"'),
  body: document.fonts.check('600 14px "Plus Jakarta Sans"'),
  mono: document.fonts.check('700 12px "JetBrains Mono"'),
}));
await page.screenshot({ path: out, type: 'png' });
await browser.close();
if (failures.length) console.log('request failures:', failures);
console.log('Architecture diagram written:', out, '| fonts:', fonts);
