import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanHtml, escapeHtml, isSafeUrl } from '../src/lib/content-security.ts';

test('CMS content cannot introduce scripts, event handlers, frames or unsafe URLs', () => {
  const result = cleanHtml('<script>alert(1)</script><p onclick="alert(1)">Safe</p><a href="javascript:alert(1)">Bad</a><iframe src="https://evil.example"></iframe><img src="/ok.webp" onerror="alert(1)"><svg onload="alert(1)"><foreignObject><iframe></iframe></foreignObject><path d="M0 0" /></svg>');
  assert.match(result, /Safe/);
  assert.match(result, /\/ok.webp/);
  assert.doesNotMatch(result, /<script|onclick|onerror|onload|javascript:|<iframe|foreignObject/i);
});

test('CMS inline styles preserve layout but cannot make remote CSS requests', () => {
  const result = cleanHtml('<p style="color:red;padding:12px;background:url(https://evil.example/x)">Content</p>');
  assert.match(result, /color:red/);
  assert.match(result, /padding:12px/);
  assert.doesNotMatch(result, /evil\.example|url\(/);
});

test('URL validation rejects disguised schemes, protocol-relative URLs and credentials', () => {
  for (const url of ['javascript:alert(1)', '//evil.example', '/\\evil.example', 'java\nscript:alert(1)', 'data:text/html,x', 'https://user:pass@example.com']) assert.equal(isSafeUrl(url, true), false, url);
  assert.equal(isSafeUrl('/ingredients'), true);
  assert.equal(isSafeUrl('#faq'), true);
  assert.equal(isSafeUrl('https://checkout.example.com/?a=1&b=2', true), true);
  assert.equal(isSafeUrl('mailto:help@example.com'), true);
  assert.equal(isSafeUrl('http://checkout.example.com', true), false);
});

test('Plain text and attribute output is escaped', () => {
  assert.equal(escapeHtml('<img src="x">&'), '&lt;img src=&quot;x&quot;&gt;&amp;');
});

test('Video controls survive sanitizing while unsafe sources and event handlers are removed', () => {
  const result = cleanHtml('<video controls playsinline preload="metadata" poster="https://storage.example/poster.jpg" onerror="alert(1)"><source src="https://storage.example/index.m3u8" type="application/vnd.apple.mpegurl"><source src="javascript:alert(1)"></video>');
  assert.match(result, /<video[^>]*controls/);
  assert.match(result, /playsinline/);
  assert.match(result, /https:\/\/storage\.example\/index\.m3u8/);
  assert.doesNotMatch(result, /onerror|javascript:/);
});
