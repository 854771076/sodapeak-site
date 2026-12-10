import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pageAssets, serializeStructuredData } from '../src/lib/seo.ts';

test('CMS metadata cannot terminate the JSON-LD script element', () => {
  const value = { name: '</script><script>alert(1)</script>', description: 'A & B' };
  const json = serializeStructuredData(value);
  assert.doesNotMatch(json, /</);
  assert.deepEqual(JSON.parse(json), value);
});

test('sitemap assets resolve relative URLs, deduplicate images and exclude unsafe schemes', () => {
  const assets = pageAssets('<img src="/hero.webp"><img src="/hero.webp"><img src="data:image/png,x"><video poster="/poster.jpg"><source src="https://storage.example/video.m3u8?a=1&amp;b=2"></video>', 'https://sodapeak.xyz');
  assert.deepEqual(assets.images, ['https://sodapeak.xyz/hero.webp']);
  assert.equal(assets.image, 'https://sodapeak.xyz/poster.jpg');
  assert.equal(assets.video, 'https://storage.example/video.m3u8?a=1&b=2');
});
