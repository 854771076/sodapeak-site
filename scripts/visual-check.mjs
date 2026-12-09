import { chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
mkdirSync('docs/visual', { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const report = [];
for (const width of [1440, 390]) {
  for (const [label, origin] of [['reference', 'https://sodapeak-gummies.us'], ['local', 'http://localhost:3000']]) {
    const page = await browser.newPage({ viewport: { width, height: 1000 } });
    await page.goto(origin, { waitUntil: 'load' });
    await page.locator('.hero h1').waitFor();
    await page.evaluate(() => document.fonts.ready);
    const screenshot = `docs/visual/${label}-${width}.png`;
    await page.screenshot({ path: screenshot });
    report.push({ label, width, screenshot, ...(await page.evaluate(() => {
      const h1 = document.querySelector('h1');
      const hero = document.querySelector('.hero');
      const image = document.querySelector('.hero img');
      const rect = element => { const r = element.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; };
      return { font: getComputedStyle(document.body).fontFamily, headingFont: getComputedStyle(h1).fontFamily, heading: rect(h1), hero: rect(hero), image: rect(image), horizontalOverflow: document.documentElement.scrollWidth > innerWidth };
    })) });
    await page.close();
  }
}
await browser.close();
writeFileSync('docs/visual/comparison.json', JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
