import 'server-only';
import { createClient } from '@supabase/supabase-js';
import { cache } from 'react';
import initial from '@/data/initial-site.json';
import type { ContentField, PublishedSite, SitePage, SiteSnapshot } from './types';
import { isConfigured, schema, supabaseKey, supabaseUrl, siteUrl } from './config';
import { cleanHtml, escapeHtml, isSafeUrl } from './content-security';

export const initialSnapshot = initial as unknown as SiteSnapshot;

export const getPublishedSite = cache(async (): Promise<PublishedSite> => {
  if (!isConfigured || process.env.SUPABASE_CONTENT_ENABLED !== 'true') return { payload: initialSnapshot, revision: 0, published_at: null };
  const client = createClient(supabaseUrl, supabaseKey, { db: { schema }, auth: { persistSession: false }, global: { fetch: (url, options) => fetch(url, { ...options, cache: 'no-store' }) } });
  const { data, error } = await client.from('site_state').select('payload, revision, published_at').eq('id', 'published').single();
  if (error || !data) throw new Error('Published content is unavailable. Verify Supabase schema, grants and initial import.');
  return data as PublishedSite;
});

export function renderPage(page: SitePage, snapshot: SiteSnapshot, previewAssets: Record<string, string> = {}) {
  const fields: Record<string, ContentField> = {};
  snapshot.content.forEach(record => Object.assign(fields, record.fields));
  const template = page.html.replace(/<img\b[^>]*>/gi, tag => {
    const key = tag.match(/src="\{\{field:([^}]+)\}\}"/)?.[1];
    const value = key ? fields[key]?.value : undefined;
    const asset = snapshot.media.find(asset => value === `media:${asset.id}` || value === asset.public_path);
    if (!asset) return tag;
    const withoutAlt = tag.replace(/\s+alt="[^"]*"/i, '');
    return withoutAlt.replace(/<img/i, `<img alt="${escapeHtml(asset.alt)}"`);
  });
  let html = template.replace(/\{\{field:([^}]+)\}\}/g, (_token, key: string) => {
    const field = fields[key];
    if (!field) return '';
    let value = field.value;
    if (field.type === 'image' && value.startsWith('media:')) {
      const id = value.slice(6);
      value = previewAssets[id] || snapshot.media.find(asset => asset.id === id)?.public_path || '';
    }
    if (field.type === 'url' || field.type === 'image') return isSafeUrl(value) ? escapeHtml(value) : '';
    return field.type === 'html' ? cleanHtml(value) : escapeHtml(value);
  });
  const name = fields['product.name']?.value;
  if (name && name !== 'Soda Peak Gummies') html = html.replaceAll('Soda Peak Gummies', escapeHtml(name));
  const email = fields['site.supportEmail']?.value;
  if (email && email !== 'support@sodapeak-gummies.us') html = html.replaceAll('support@sodapeak-gummies.us', escapeHtml(email));
  html = html.replaceAll('https://sodapeak-gummies.us', siteUrl);
  html = html.replaceAll('sodapeak-gummies.us', escapeHtml(new URL(siteUrl).hostname));
  html = html.replace(/href="(\/[^"?#]*)\/([?#][^"]*)?"/g, 'href="$1$2"');
  if (html.includes('class="site-header-inner"') && html.includes('class="site-nav"') && html.includes('class="nav-cta"')) {
    html = html.replace('class="site-header-inner"', 'class="site-header-inner mobile-nav-ready"');
    html = html.replace('class="site-nav"', 'id="site-navigation" class="site-nav"');
    html = html.replace(/(<a\b[^>]*class="nav-cta"[^>]*>[\s\S]*?<\/a>)/i, '$1<button type="button" class="mobile-menu-toggle" aria-label="Open navigation menu" aria-expanded="false" aria-controls="site-navigation"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16" /></svg></button>');
  }
  const videoPage = snapshot.pages.find(item => item.id === 'spk-pv-bk-vsl1-l9-cl1');
  if (videoPage && page.id !== videoPage.id && !html.includes(`href="${videoPage.path}"`)) {
    html = html.replace(/(<footer\b[\s\S]*?<nav\b[^>]*>)/i, `$1<a href="${escapeHtml(videoPage.path)}">Video &amp; Packages</a>`);
  }
  return cleanHtml(html);
}
