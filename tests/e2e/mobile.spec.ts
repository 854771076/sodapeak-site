import { test, expect } from '@playwright/test';

const paths = ['/', '/ingredients', '/benefits', '/reviews', '/contact', '/terms', '/privacy', '/cookie', '/disclaimer', '/about/editorial-research-team'];

for (const width of [320, 375, 430, 768, 1024]) {
  test(`all public pages fit a ${width}px mobile viewport`, async ({ page }) => {
    await page.setViewportSize({ width, height: 812 });
    for (const path of paths) {
      expect((await page.goto(path))?.status()).toBe(200);
      const menu = page.getByRole('button', { name: 'Open navigation menu' });
      await expect(menu).toBeVisible();
      const layout = await page.evaluate(() => {
        const header = document.querySelector('.site-header')!.getBoundingClientRect();
        const targets = [...document.querySelectorAll<HTMLElement>('.brand-logo, .nav-cta, h1, .hero-ctas .btn, .price-cta-nitric')];
        return {
          width: innerWidth,
          scroll: document.documentElement.scrollWidth,
          headerHeight: header.height,
          bounds: targets.map(element => {
            const rect = element.getBoundingClientRect();
            return { left: rect.left, right: rect.right, height: rect.height, text: element.textContent };
          }),
        };
      });
      expect(layout.scroll, path).toBeLessThanOrEqual(width + 1);
      expect(layout.headerHeight, path).toBeLessThan(90);
      for (const rect of layout.bounds) {
        expect(rect.left, `${path}: ${rect.text}`).toBeGreaterThanOrEqual(-1);
        expect(rect.right, `${path}: ${rect.text}`).toBeLessThanOrEqual(width + 1);
      }
      expect(await page.locator('body').innerText()).not.toContain('support@sodapeak-gummies.us');
      await expect(page.locator('a[href="mailto:contact@customercs.com"]').first()).toBeAttached();
      const cta = await page.locator('.nav-cta').boundingBox();
      expect(cta!.height).toBeGreaterThanOrEqual(44);
    }
  });
}

test('mobile navigation supports touch, Escape, outside dismissal and page links', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/contact');
  const menu = page.locator('.mobile-menu-toggle');
  const nav = page.locator('.site-nav');
  await expect(nav).toBeHidden();
  await menu.click();
  await expect(menu).toHaveAttribute('aria-expanded', 'true');
  await expect(nav).toBeVisible();
  for (const link of await nav.getByRole('link').all()) {
    const rect = await link.boundingBox();
    expect(rect!.height).toBeGreaterThanOrEqual(44);
  }
  await page.keyboard.press('Escape');
  await expect(nav).toBeHidden();
  await expect(menu).toBeFocused();
  await menu.click();
  await page.locator('h1').click();
  await expect(nav).toBeHidden();
  await menu.click();
  await nav.getByRole('link', { name: 'Ingredients', exact: true }).click();
  await expect(page).toHaveURL(/\/ingredients$/);
  await expect(page.locator('.site-nav')).toBeHidden();
});

test('landscape, reduced motion and desktop navigation remain usable', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 844, height: 390 });
  await page.goto('/');
  await page.locator('.mobile-menu-toggle').click();
  await expect(page.locator('.site-nav')).toBeVisible();
  const navBounds = await page.locator('.site-nav').boundingBox();
  expect(navBounds!.y + navBounds!.height).toBeLessThanOrEqual(390);
  expect(await page.locator('.hero-product-image').evaluate(element => getComputedStyle(element).animationName)).toBe('none');
  await page.setViewportSize({ width: 1440, height: 1000 });
  await expect(page.locator('.site-nav')).toBeVisible();
  await expect(page.locator('.mobile-menu-toggle')).toBeHidden();
  await expect(page.locator('.nav-cta')).toBeVisible();
});
