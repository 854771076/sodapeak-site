import { test, expect } from '@playwright/test';

const paths = ['/', '/ingredients', '/benefits', '/reviews', '/contact', '/terms', '/privacy', '/cookie', '/disclaimer', '/about/editorial-research-team', '/spk-pv-bk-vsl1-l9-cl1'];

test('every public page exposes consistent crawlable metadata, structured data and internal video links', async ({ request }) => {
  test.setTimeout(120000);
  const titles = new Set<string>();
  const descriptions = new Set<string>();
  for (const path of paths) {
    const response = await request.get(path + '?utm_source=seo-test', { headers: { 'User-Agent': 'Googlebot' } });
    expect(response.status()).toBe(200);
    expect(response.headers()['x-robots-tag'] || '').not.toContain('noindex');
    const html = await response.text();
    const title = html.match(/<title>([^<]+)<\/title>/)?.[1];
    const description = html.match(/<meta name="description" content="([^"]+)"/)?.[1];
    expect(title).toBeTruthy(); expect(description).toBeTruthy();
    titles.add(title!); descriptions.add(description!);
    expect(html).not.toContain('Official Website');
    const canonical = html.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
    expect(canonical).toBeTruthy();
    expect(new URL(canonical!).href).toBe(new URL(path, process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').href);
    expect(html).toMatch(/<meta name="robots" content="index, follow"/);
    expect(html).toContain('max-image-preview:large');
    const json = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1];
    expect(json).toBeTruthy();
    const graph = JSON.parse(json!)['@graph'];
    expect(graph.find((node: { '@type': string }) => node['@type'] === 'WebSite').url).toBe(new URL('/', canonical!).href);
    expect(new URL(graph[1].url).href).toBe(new URL(canonical!).href);
    expect(graph[1].name).toBeDefined();
    if (path !== '/spk-pv-bk-vsl1-l9-cl1') expect(html).toContain('href="/spk-pv-bk-vsl1-l9-cl1"');
    expect(html).not.toContain('sodapeak-gummies.us');
    expect(html).not.toMatch(/href="\/(?:ingredients|benefits|reviews|contact|disclaimer)\/"/);
  }
  expect(titles.size).toBe(paths.length);
  expect(descriptions.size).toBe(paths.length);
});

test('navigation is collapsed before hydration and stays usable when JavaScript is disabled', async ({ browser }) => {
  const blocked = await browser.newContext({ baseURL: process.env.E2E_BASE_URL || 'http://localhost:3000', viewport: { width: 390, height: 844 } });
  const page = await blocked.newPage();
  await page.route('**/_next/static/**', route => route.abort());
  await page.goto('/');
  await expect(page.locator('.site-nav')).toBeHidden();
  await expect(page.getByRole('button', { name: 'Open navigation menu' })).toBeVisible();
  expect((await page.locator('.site-header').boundingBox())!.height).toBeLessThan(90);
  await blocked.close();
  const noScript = await browser.newContext({ baseURL: process.env.E2E_BASE_URL || 'http://localhost:3000', javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
  const fallback = await noScript.newPage();
  await fallback.goto('/');
  await expect(fallback.locator('.site-nav')).toBeVisible();
  await expect(fallback.locator('.mobile-menu-toggle')).toBeHidden();
  await noScript.close();
});

test('pages load only their stylesheet family and compressed fonts', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('link[rel="stylesheet"][href="/reference-0.css"]')).toBeAttached();
  await expect(page.locator('link[href="/vsl.css"]')).toHaveCount(0);
  await expect(page.locator('link[href="/reference.css"]')).toHaveCount(0);
  const fontUrls = await page.locator('link[as="font"]').evaluateAll(links => links.map(link => link.getAttribute('href')));
  expect(fontUrls.length).toBeGreaterThan(0);
  for (const url of fontUrls) expect(url).toMatch(/\/fonts\/optimized\/.*\.woff2$/);
  await page.goto('/spk-pv-bk-vsl1-l9-cl1');
  await expect(page.locator('link[rel="stylesheet"][href="/vsl.css"]')).toBeAttached();
  await expect(page.locator('link[href="/fonts.css"],link[href="/reference-0.css"]')).toHaveCount(0);
});

test('sitemap advertises published pages, images and our hosted video; private areas stay excluded', async ({ request }) => {
  const response = await request.get('/sitemap.xml');
  expect(response.status()).toBe(200);
  const xml = await response.text();
  expect((xml.match(/<loc>/g) || []).length).toBe(paths.length);
  expect(xml).toContain('<image:loc>');
  expect(xml).toContain('<video:content_loc>');
  expect(xml).toContain('sodapeak-public/site/vsl/');
  expect(xml).not.toMatch(/<loc>[^<]*(?:\/admin|\/preview|\/api|\/auth)/);
  const robots = await (await request.get('/robots.txt')).text();
  expect(robots).toContain('Allow: /');
  expect(robots).toContain('Sitemap:');
  for (const path of ['/admin', '/api', '/auth', '/preview']) expect(robots).toContain(`Disallow: ${path}`);
  const login = await request.get('/admin/login');
  expect(login.headers()['x-robots-tag']).toContain('noindex');
  const missing = await request.get('/seo-check-does-not-exist');
  expect(missing.status()).toBe(404);
  expect(await missing.text()).toContain('noindex');
});
