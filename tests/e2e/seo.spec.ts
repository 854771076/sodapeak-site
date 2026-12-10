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
  }
  expect(titles.size).toBe(paths.length);
  expect(descriptions.size).toBe(paths.length);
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
