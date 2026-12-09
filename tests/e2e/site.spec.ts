import { test, expect } from '@playwright/test';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { randomUUID } from 'node:crypto';
import type { ContentRecord } from '../../src/lib/types';

const paths = ['/', '/ingredients', '/benefits', '/reviews', '/contact', '/terms', '/privacy', '/cookie', '/disclaimer', '/about/editorial-research-team'];
const url = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || '';
const secret = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const schema = process.env.NEXT_PUBLIC_SUPABASE_SCHEMA || 'sodapeak';
const suffix = randomUUID();
const email = `sodapeak-test-admin-${suffix}@example.test`;
const ordinaryEmail = `sodapeak-test-viewer-${suffix}@example.test`;
const password = randomUUID() + 'aA9!';
let service: SupabaseClient<any, any, any>;
let admin: SupabaseClient<any, any, any>;
let ordinary: SupabaseClient<any, any, any>;
let adminId: string;
let ordinaryId: string;
const integration = Boolean(url && key && secret);

test.beforeAll(async () => {
  if (!integration) return;
  service = createClient(url, secret, { db: { schema }, auth: { persistSession: false } });
  for (const userEmail of [email, ordinaryEmail]) {
    const { data, error } = await service.auth.admin.createUser({ email: userEmail, password, email_confirm: true });
    if (error || !data.user) throw error || new Error('Cannot create isolated test user');
    if (userEmail === email) adminId = data.user.id; else ordinaryId = data.user.id;
  }
  const { error } = await service.from('admin_members').insert({ user_id: adminId });
  if (error) throw error;
  admin = createClient(url, key, { db: { schema }, auth: { persistSession: false } });
  ordinary = createClient(url, key, { db: { schema }, auth: { persistSession: false } });
  const a = await admin.auth.signInWithPassword({ email, password });
  const b = await ordinary.auth.signInWithPassword({ email: ordinaryEmail, password });
  if (a.error || b.error) throw a.error || b.error;
});

test.afterAll(async () => {
  if (service && adminId) await service.auth.admin.deleteUser(adminId);
  if (service && ordinaryId) await service.auth.admin.deleteUser(ordinaryId);
});

for (const width of [1440, 390]) {
  for (const path of paths) test(`public ${path} at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 1000 });
    const response = await page.goto(path);
    expect(response?.status()).toBe(200);
    await expect(page.locator('h1').first()).toBeVisible();
    await expect(page.locator('.site-footer')).toBeAttached();
    expect(await page.locator('body').innerHTML()).not.toContain('{{field:');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    const canonical = await page.locator('link[rel=canonical]').getAttribute('href');
    expect(canonical).toContain('localhost:3000');
    if (path === '/') {
      const hero = page.locator('.hero img').first();
      await expect.poll(() => hero.evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0)).toBe(true);
    }
  });
}

test('FAQ responds to click and keyboard, and purchase links retain their destination', async ({ page }) => {
  await page.goto('/');
  const triggers = page.locator('.faq-trigger');
  await expect(triggers.first()).toHaveAttribute('aria-expanded', 'true');
  await triggers.nth(1).click();
  await expect(triggers.nth(1)).toHaveAttribute('aria-expanded', 'true');
  await triggers.nth(1).focus(); await page.keyboard.press('Enter');
  await expect(triggers.nth(1)).toHaveAttribute('aria-expanded', 'false');
  expect(await page.locator('.price-cta-nitric').first().getAttribute('href')).toMatch(/^https:\/\//);
  await page.goto('/reviews');
  await expect(page.locator('a[href="/#how"]').first()).toBeAttached();
});

test('unknown routes return 404 and sitemap covers all eleven public pages', async ({ page, request }) => {
  const response = await page.goto('/this-page-does-not-exist');
  expect(response?.status()).toBe(404);
  await expect(page.getByRole('link', { name: 'Back to homepage' })).toBeVisible();
  const xml = await (await request.get('/sitemap.xml')).text();
  expect((xml.match(/<loc>/g) || []).length).toBe(11);
  expect(xml).not.toContain('/admin');
  const robots = await (await request.get('/robots.txt')).text();
  expect(robots).toContain('Disallow: /admin');
});

test('anonymous administrator endpoints cannot read or mutate content', async ({ request }) => {
  test.skip(!url || !key, 'Supabase connection is not configured');
  expect((await request.get('/api/admin/session')).status()).toBe(401);
  expect((await request.post('/api/admin/publish', { headers: { Origin: 'http://localhost:3000' }, data: { revision: 1 } })).status()).toBe(401);
  expect((await request.post('/api/admin/publish', { headers: { Origin: 'https://untrusted.example' }, data: { revision: 1 } })).status()).toBe(403);
});

test('ordinary auth and spoofed metadata never confer project administrator rights', async () => {
  test.skip(!integration, 'Supabase integration credentials not configured');
  await ordinary.auth.updateUser({ data: { role: 'admin', is_admin: true } });
  const { data } = await ordinary.from('content').select('*');
  expect(data).toEqual([]);
  const { error } = await ordinary.rpc('publish_site', { expected_revision: 1 });
  expect(error).toBeTruthy();
  const { error: memberError } = await ordinary.from('admin_members').insert({ user_id: ordinaryId });
  expect(memberError).toBeTruthy();
  const { data: publicState, error: publicError } = await ordinary.from('site_state').select('revision').single();
  expect(publicError).toBeNull(); expect(publicState?.revision).toBeGreaterThan(0);
});

test('private Storage objects and writes are restricted to current project administrators', async () => {
  test.skip(!integration, 'Supabase integration credentials not configured');
  const bucket = process.env.NEXT_PUBLIC_STORAGE_PRIVATE_BUCKET || 'sodapeak-private';
  const object = `site/test-${suffix}.png`;
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64');
  const denied = await ordinary.storage.from(bucket).upload(object, png, { contentType: 'image/png' });
  expect(denied.error).toBeTruthy();
  const uploaded = await admin.storage.from(bucket).upload(object, png, { contentType: 'image/png' });
  expect(uploaded.error).toBeNull();
  try {
    expect((await ordinary.storage.from(bucket).createSignedUrl(object, 60)).error).toBeTruthy();
    expect((await admin.storage.from(bucket).createSignedUrl(object, 60)).data?.signedUrl).toBeTruthy();
    const publicUrl = admin.storage.from(bucket).getPublicUrl(object).data.publicUrl;
    expect((await fetch(publicUrl)).ok).toBe(false);
  } finally { await admin.storage.from(bucket).remove([object]); }
});

test('revoking membership blocks the next write using the existing session token', async () => {
  test.skip(!integration, 'Supabase integration credentials not configured');
  await service.from('admin_members').update({ enabled: false }).eq('user_id', adminId);
  try {
    const { data } = await admin.from('content').update({ label: 'unauthorized-change' }).eq('id', 'hero').select('id');
    expect(data).toEqual([]);
    const result = await admin.rpc('publish_site', { expected_revision: 1 });
    expect(result.error).toBeTruthy();
  } finally { await service.from('admin_members').update({ enabled: true }).eq('user_id', adminId); }
});

test('administrator can find the VSL page, preview it and inspect its editable video URL', async ({ page }) => {
  test.skip(!integration, 'Supabase integration credentials not configured');
  test.setTimeout(90000);
  await page.goto('/admin/login');
  await page.getByLabel('邮箱地址').fill(email);
  await page.getByLabel('登录密码').fill(password);
  await page.getByRole('button', { name: '登录后台', exact: true }).click();
  await expect(page.getByRole('heading', { name: '今天，更新一点好内容。' })).toBeVisible({ timeout: 30000 });
  await page.getByRole('button', { name: '页面管理' }).click();
  const row = page.locator('tr').filter({ hasText: 'SodaPeak Video Presentation & Discount Packages' });
  await row.getByRole('button', { name: '编辑页面', exact: true }).click();
  await expect(page.frameLocator('iframe').locator('.vsl-video')).toBeAttached();
  await page.getByRole('button', { name: '视频推广落地页', exact: true }).click();
  await page.locator('.record-item').first().click();
  await expect(page.getByLabel('视频地址（本站 Storage HLS）', { exact: true })).toHaveValue(/storage\/v1\/object\/public\/sodapeak-public\/site\/vsl/);
});

test('administrator can save a draft, preview it, publish, and sign out', async ({ page, request }) => {
  test.skip(!integration, 'Supabase integration credentials not configured');
  test.setTimeout(120000);
  const { data: original } = await service.from('content').select('*').eq('id', 'hero').single();
  const record = original as ContentRecord;
  const marker = `Preview ${suffix.slice(0, 8)}`;
  try {
    await page.goto('/admin/login');
    await page.getByLabel('邮箱地址').fill(email);
    await page.getByLabel('登录密码').fill(password);
    await page.getByRole('button', { name: '登录后台', exact: true }).click();
    await expect(page.getByRole('heading', { name: '今天，更新一点好内容。' })).toBeVisible({ timeout: 30000 });
    await page.getByRole('button', { name: '首屏介绍', exact: true }).click();
    await page.locator('.record-item').first().click();
    await page.getByLabel('引导文字', { exact: true }).fill(marker);
    await page.getByRole('button', { name: '保存草稿', exact: true }).click();
    await expect(page.getByRole('status')).toContainText('草稿已保存');
    expect(await (await request.get('/')).text()).not.toContain(marker);
    const preview = await page.context().newPage();
    await preview.goto('/preview');
    await expect(preview.locator('.hero')).toContainText(marker);
    await preview.close();
    await page.getByRole('button', { name: '发布网站', exact: true }).click();
    await page.getByRole('button', { name: '确认发布', exact: true }).click();
    await expect(page.getByRole('status')).toContainText('已发布', { timeout: 30000 });
    expect(await (await request.get('/')).text()).toContain(marker);
    await page.getByRole('button', { name: '退出登录', exact: true }).click();
    await expect(page.getByRole('heading', { name: '登录管理后台' })).toBeVisible();
  } finally {
    await service.from('content').update({ fields: record.fields }).eq('id', 'hero');
    const { data: state } = await admin.from('site_state').select('revision').single();
    const restored = await admin.rpc('publish_site', { expected_revision: state?.revision });
    if (restored.error) throw restored.error;
  }
});


test('visual page editing and private media selection survive preview and publishing', async ({ page, request }) => {
  test.skip(!integration, 'Supabase integration credentials not configured');
  test.setTimeout(180000);
  const { data: originalPage } = await service.from('pages').select('*').eq('id', 'home').single();
  const { data: originalAssets } = await service.from('content').select('*').eq('id', 'assets').single();
  const { data: originalHero } = await service.from('content').select('*').eq('id', 'hero').single();
  const marker = `Media ${suffix.slice(0, 8)}`;
  let uploadedId: string | undefined;
  let unusedId: string | undefined;
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64');
  try {
    await page.goto('/admin/login');
    await page.getByLabel('邮箱地址').fill(email);
    await page.getByLabel('登录密码').fill(password);
    await page.getByRole('button', { name: '登录后台', exact: true }).click();
    await expect(page.getByRole('heading', { name: '今天，更新一点好内容。' })).toBeVisible();
    await page.getByRole('button', { name: '页面管理' }).click();
    await page.getByRole('button', { name: '编辑页面', exact: true }).first().click();
    await expect(page.frameLocator('iframe').locator('html')).toHaveAttribute('data-editor-ready', 'true');
    await expect(page.frameLocator('iframe').locator('[data-studio-path="hero.eyebrow"]')).toHaveAttribute('data-cms-node', /.+/);
    await page.frameLocator('iframe').locator('[data-studio-path="hero.eyebrow"]').click();
    await expect(page.getByLabel('共享文字内容')).toBeVisible();
    await page.getByLabel('共享文字内容').fill(marker);
    await page.getByLabel('页面标题', { exact: true }).fill(marker + ' title');
    await page.getByRole('button', { name: '保存草稿', exact: true }).click();
    await expect(page.getByRole('status')).toContainText('页面草稿已保存');
    const preview = await page.context().newPage();
    await preview.goto('/preview');
    await expect(preview).toHaveTitle('草稿预览');
    const { data: savedPage } = await service.from('pages').select('title').eq('id', 'home').single();
    expect(savedPage?.title).toBe(marker + ' title');
    await expect(preview.locator('.hero')).toContainText(marker);
    await preview.close();
    await page.getByRole('button', { name: '素材库' }).click();
    const uploadResponse = page.waitForResponse(r => r.url().endsWith('/api/admin/media') && r.request().method() === 'POST');
    await page.locator('input[type=file]').setInputFiles({ name: marker + '.png', mimeType: 'image/png', buffer: png });
    const upload = await uploadResponse;
    expect(upload.status()).toBe(201);
    uploadedId = (await upload.json()).id;
    await expect(page.getByRole('status')).toContainText('素材已上传');
    const card = page.locator('.media-card').filter({ hasText: marker + '.png' });
    await expect(card).toContainText('私有草稿');
    page.once('dialog', dialog => dialog.accept(marker + ' alt'));
    await card.getByRole('button', { name: '编辑说明' }).click();
    await expect(page.getByRole('status')).toContainText('替代文本已保存');
    // An unused draft must never appear in the anonymously readable snapshot.
    unusedId = randomUUID();
    await service.from('media').insert({ id: unusedId, name: 'unused-private.png', alt: 'private', mime_type: 'image/png', size: 1, private_path: `site/${unusedId}.png` });
    await page.getByRole('button', { name: '页面图片', exact: true }).click();
    await page.locator('.record-item').first().click();
    await page.locator('.image-field select').first().selectOption(`media:${uploadedId}`);
    await page.getByRole('button', { name: '保存草稿', exact: true }).click();
    await expect(page.getByRole('status')).toContainText('草稿已保存');
    const signedPreview = await page.context().newPage();
    await signedPreview.goto('/preview');
    await expect(signedPreview.locator(`img[alt="${marker} alt"]`).first()).toHaveAttribute('src', /storage\/v1\/object\/sign/);
    await signedPreview.close();
    expect(await (await request.get('/')).text()).not.toContain(marker);
    await page.getByRole('button', { name: '发布网站', exact: true }).click();
    await page.getByRole('button', { name: '确认发布', exact: true }).click();
    await expect(page.getByRole('status')).toContainText('已发布', { timeout: 30000 });
    const { data: state } = await service.from('site_state').select('payload').single();
    if (!state) throw new Error('Published state missing');
    expect(state.payload.media.some((asset: { id: string }) => asset.id === unusedId)).toBe(false);
    expect(JSON.stringify(state.payload.media)).not.toContain('private_path');
    const html = await (await request.get('/')).text();
    expect(html).toContain(marker + ' alt');
    expect(html).toContain('sodapeak-public/site/');
    await page.getByRole('button', { name: '素材库' }).click();
    page.once('dialog', dialog => dialog.accept());
    await page.locator('.media-card').filter({ hasText: marker + '.png' }).getByRole('button', { name: '删除', exact: true }).click();
    await expect(page.locator('.notice[role=alert]')).toContainText('不能直接删除');
    await page.screenshot({ path: 'docs/visual/admin-media.png', fullPage: false });
    await page.getByRole('button', { name: '网站概览' }).click();
    await page.screenshot({ path: 'docs/visual/admin-overview.png', fullPage: false });
  } finally {
    await service.from('pages').update({ html: originalPage.html, title: originalPage.title, description: originalPage.description }).eq('id', 'home');
    await service.from('content').update({ fields: originalAssets.fields }).eq('id', 'assets');
    await service.from('content').update({ fields: originalHero.fields }).eq('id', 'hero');
    if (uploadedId) {
      const { data: asset } = await service.from('media').select('private_path').eq('id', uploadedId).single();
      if (asset?.private_path) for (const bucket of ['sodapeak-public', 'sodapeak-private']) await service.storage.from(bucket).remove([asset.private_path]);
      await service.from('media').delete().eq('id', uploadedId);
    }
    if (unusedId) await service.from('media').delete().eq('id', unusedId);
    const { data: state } = await admin.from('site_state').select('revision').single();
    const restored = await admin.rpc('publish_site', { expected_revision: state?.revision });
    if (restored.error) throw restored.error;
  }
});
