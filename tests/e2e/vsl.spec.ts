import { test, expect } from '@playwright/test';

const path = '/spk-pv-bk-vsl1-l9-cl1';
const affiliate = 'https://trk0y7c.com/c?p=3696&o=8182&cr=13531&s2=hh';
const storage = 'https://dnxsksdoipdctstpqtsa.supabase.co/storage/v1/object/public/sodapeak-public/';

test('VSL assets load from our Storage, video plays and can seek near the end', async ({ page }) => {
  const remote = new Set<string>();
  page.on('request', request => { if (request.url().startsWith('https://')) remote.add(request.url()); });
  expect((await page.goto(path))?.status()).toBe(200);
  const video = page.locator('video');
  await expect.poll(() => video.evaluate((element: HTMLVideoElement) => element.readyState), { timeout: 45000 }).toBeGreaterThanOrEqual(2);
  expect(await video.evaluate((element: HTMLVideoElement) => element.duration)).toBeGreaterThan(3900);
  await video.evaluate(async (element: HTMLVideoElement) => { element.muted = true; await element.play(); });
  await expect.poll(() => video.evaluate((element: HTMLVideoElement) => element.currentTime)).toBeGreaterThan(0.1);
  await video.evaluate((element: HTMLVideoElement) => { element.pause(); element.currentTime = element.duration - 6; });
  await expect.poll(() => video.evaluate((element: HTMLVideoElement) => !element.seeking && element.readyState >= 2), { timeout: 30000 }).toBe(true);
  await expect(page.locator('.vsl-video-status')).toBeHidden();
  expect(remote.size).toBeGreaterThan(2);
  for (const url of remote) expect(url).toMatch(new RegExp('^' + storage.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  const playlist = await (await page.request.get(await page.locator('video source').getAttribute('src') || '')).text();
  expect(playlist).not.toMatch(/https?:\/\/|converteai|vturb/);
  expect(playlist).toContain('segment_988.ts');
});

test('all four purchasing links use the exact affiliate URL and packages fit small screens', async ({ page }) => {
  await page.goto(path);
  const external = page.locator('.vsl-page a[href^="https:"]');
  await expect(external).toHaveCount(4);
  for (const link of await external.all()) {
    await expect(link).toHaveAttribute('href', affiliate);
    await expect(link).toHaveAttribute('rel', /sponsored/);
  }
  await expect(page.locator('a[href="mailto:contact@customercs.com"]').first()).toBeVisible();
  for (const width of [320, 375, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width + 1);
    for (const button of await page.locator('.vsl-buy').all()) {
      const rect = await button.boundingBox();
      expect(rect!.height).toBeGreaterThanOrEqual(44);
      expect(rect!.x).toBeGreaterThanOrEqual(0);
      expect(rect!.x + rect!.width).toBeLessThanOrEqual(width + 1);
    }
    const bounds = await page.locator('video').boundingBox();
    expect(bounds!.width / bounds!.height).toBeCloseTo(9 / 16, 1);
  }
});
