import { chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

const origin = new URL(process.env.SEO_BASE_URL || 'https://sodapeak.xyz').origin;
const output = process.env.SEO_REPORT || '.env.seo-audit.json';
const browser = await chromium.launch({ channel: 'chrome', ...(process.env.SEO_PROXY ? { proxy: { server: process.env.SEO_PROXY } } : {}) });
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true });
const report = { origin, measuredAt: new Date().toISOString(), viewport: '390x844', fieldMetrics: 'not measured; Search Console/CrUX access not configured', pages: [], redirects: [], history: [] };
try {
  const robots = await context.request.get(origin + '/robots.txt');
  report.robots = { status: robots.status(), text: await robots.text() };
  const sitemap = await context.request.get(origin + '/sitemap.xml');
  const xml = await sitemap.text();
  report.sitemap = { status: sitemap.status(), imageCount: (xml.match(/<image:loc>/g) || []).length, videoCount: (xml.match(/<video:video>/g) || []).length };
  const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1]);
  if (!urls.length) throw new Error('Sitemap has no page URLs');
  for (const url of urls) {
    const page = await context.newPage();
    const response = await page.goto(url, { waitUntil: 'load', timeout: 60000 });
    await page.evaluate(() => Promise.race([document.fonts.ready, new Promise(resolve => setTimeout(resolve, 2000))]));
    const data = await page.evaluate(() => {
      const text = node => node?.textContent?.replace(/\s+/g, ' ').trim() || '';
      const headings = [...document.querySelectorAll('h1,h2,h3')].map(node => ({ level: Number(node.tagName[1]), text: text(node) }));
      const schemas = [...document.querySelectorAll('script[type="application/ld+json"]')].map(node => {
        try { return JSON.parse(node.textContent); } catch { return { error: 'invalid JSON' }; }
      });
      return {
        url: location.href, title: document.title, description: document.querySelector('meta[name="description"]')?.content,
        canonical: document.querySelector('link[rel="canonical"]')?.href,
        robots: document.querySelector('meta[name="robots"]')?.content,
        h1: headings.filter(item => item.level === 1).map(item => item.text), headings,
        mainWordCount: text(document.querySelector('main')).split(/\s+/).length,
        schemas,
        images: [...document.images].map(img => ({ src: img.currentSrc || img.src, alt: img.getAttribute('alt'), width: img.getAttribute('width'), height: img.getAttribute('height'), loading: img.loading, priority: img.fetchPriority, naturalWidth: img.naturalWidth })),
        links: [...new Set([...document.querySelectorAll('a[href]')].map(link => link.href).filter(href => href.startsWith(location.origin)))],
        overflow: document.documentElement.scrollWidth > innerWidth + 1,
        stylesheets: [...document.styleSheets].map(sheet => sheet.href).filter(Boolean),
        resources: performance.getEntriesByType('resource').map(item => ({ url: item.name, type: item.initiatorType, bytes: item.transferSize, duration: Math.round(item.duration) })),
        ttfbMs: Math.round(performance.getEntriesByType('navigation')[0].responseStart),
      };
    });
    report.pages.push({ status: response.status(), headers: { robots: response.headers()['x-robots-tag'], cache: response.headers()['cache-control'] }, ...data });
    console.log(`${response.status()} ${new URL(url).pathname}: H1=${data.h1.length}, images=${data.images.length}, overflow=${data.overflow}`);
    await page.close();
  }
  const paths = new Set(urls.map(url => new URL(url).pathname));
  report.nonCanonicalInternalPaths = [...new Set(report.pages.flatMap(page => page.links).map(url => new URL(url).pathname).filter(path => !paths.has(path) && path !== '/'))];
  report.internalLinkChecks = [];
  for (const path of report.nonCanonicalInternalPaths) {
    try {
      const response = await context.request.get(origin + path);
      report.internalLinkChecks.push({ path, status: response.status(), finalUrl: response.url() });
    } catch (error) { report.internalLinkChecks.push({ path, status: 'not measured', error: error.message.split('\n')[0] }); }
  }
  report.brokenInternalPaths = report.internalLinkChecks.filter(item => typeof item.status === 'number' && item.status >= 400).map(item => item.path);
  for (const url of [`http://${new URL(origin).host}/`, `https://www.${new URL(origin).host}/`, `${origin}/ingredients/`]) {
    const chain = [];
    let current = url;
    for (let hop = 0; hop < 5; hop++) {
      let response;
      try { response = await context.request.get(current, { maxRedirects: 0 }); }
      catch (error) { chain.push({ url: current, error: error.message.split('\n')[0], status: 'not measured' }); break; }
      chain.push({ url: current, status: response.status(), location: response.headers().location || null });
      if (response.status() < 300 || response.status() >= 400 || !response.headers().location) break;
      current = new URL(response.headers().location, current).href;
    }
    report.redirects.push(chain);
  }
  // A controlled referrer; do not click an affiliate/paid advertising URL.
  await context.route('https://seo-audit.invalid/', route => route.fulfill({ contentType: 'text/html', body: '<title>Controlled referrer</title><p>SEO audit referrer</p>' }));
  for (const width of [390, 1440]) {
    for (const path of ['/', '/spk-pv-bk-vsl1-l9-cl1']) {
      const page = await context.newPage();
      await page.setViewportSize({ width, height: 900 });
      await page.goto('https://seo-audit.invalid/');
      await page.goto(`${origin}${path}?utm_source=seo-audit&subid=controlled-test`, { waitUntil: 'domcontentloaded' });
      await page.goBack({ waitUntil: 'domcontentloaded' });
      const immediate = page.url() === 'https://seo-audit.invalid/';
      await page.goto(`${origin}${path}?utm_source=seo-audit&subid=controlled-test`, { waitUntil: 'load' });
      await page.evaluate(() => window.scrollTo(0, 500));
      await page.keyboard.press('Tab');
      await page.goBack({ waitUntil: 'domcontentloaded' });
      report.history.push({ width, path, returnsToReferrer: immediate, returnsAfterInteraction: page.url() === 'https://seo-audit.invalid/' });
      await page.close();
    }
  }
  mkdirSync(dirname(output), { recursive: true });
  writeFileSync(output, JSON.stringify(report, null, 2) + '\n');
  console.log(`Saved ${report.pages.length}-page audit to ${output}`);
} finally { await browser.close(); }
