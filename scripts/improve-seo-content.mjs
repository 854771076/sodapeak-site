import { readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createClient } from '@supabase/supabase-js';

const initialPath = 'src/data/initial-site.json';
const initial = JSON.parse(readFileSync(initialPath, 'utf8'));
const headings = {
  '/ingredients': 'SodaPeak Gummies <em data-cms-node="23">ingredients</em> and formula guide.',
  '/benefits': 'SodaPeak Gummies <em data-cms-node="23">benefits</em> and product information.',
  '/reviews': 'SodaPeak Gummies <em data-cms-node="23">reviews</em> and customer feedback.',
  '/contact': 'Contact and <em data-cms-node="18">support</em> for SodaPeak Gummies.',
  '/terms': 'Terms &amp; Conditions for sodapeak.xyz',
  '/privacy': 'Privacy Policy for sodapeak.xyz',
  '/cookie': 'Cookie Policy for sodapeak.xyz',
  '/disclaimer': 'SodaPeak affiliate and medical disclaimer',
};
const values = {
  'hero.headline.before': 'SodaPeak Gummies: ',
  'hero.headline.emphasis': 'ingredients, benefits',
  'hero.headline.after': ' and buying guide.',
  'vsl.headline': '<span>SodaPeak Video Presentation</span>Compare Bottle Packages<br />&amp; Prices',
  'site.domain': 'sodapeak.xyz',
};
const updatePage = page => headings[page.path] ? { ...page, html: page.html.replace(/(<h1\b[^>]*>)[\s\S]*?(<\/h1>)/i, `$1${headings[page.path]}$2`) } : page;
const updateRecord = record => ({ ...record, fields: Object.fromEntries(Object.entries(record.fields).map(([key, field]) => [key, key in values ? { ...field, value: values[key] } : field])) });
const updateSnapshot = snapshot => ({ ...snapshot, pages: snapshot.pages.map(updatePage), content: snapshot.content.map(updateRecord) });

if (process.argv.includes('--publish')) {
  const client = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { db: { schema: process.env.NEXT_PUBLIC_SUPABASE_SCHEMA || 'sodapeak' }, auth: { persistSession: false } });
  const result = await client.from('site_state').select('*').eq('id', 'published').single();
  if (result.error) throw result.error;
  const current = result.data;
  const payload = updateSnapshot(current.payload);
  if (JSON.stringify(payload) === JSON.stringify(current.payload)) throw new Error('SEO content already published; do not reapply.');
  const pages = await client.from('pages').select('*');
  const content = await client.from('content').select('*');
  if (pages.error || content.error) throw pages.error || content.error;
  writeFileSync(join(tmpdir(), `sodapeak-before-seo-content-${Date.now()}.json`), JSON.stringify({ current, pages: pages.data, content: content.data }), { mode: 0o600 });
  for (const [table, rows, update, column] of [['pages', pages.data, updatePage, 'html'], ['content', content.data, updateRecord, 'fields']]) {
    for (const row of rows) {
      const changed = update(row);
      if (JSON.stringify(changed[column]) === JSON.stringify(row[column])) continue;
      const saved = await client.from(table).update({ [column]: changed[column] }).eq('id', row.id).eq('updated_at', row.updated_at).select('id');
      if (saved.error) throw saved.error;
      if (saved.data.length !== 1) throw new Error(`Concurrent draft edit for ${table}/${row.id}; inspect backup before retrying.`);
    }
  }
  const revision = current.revision + 1;
  const publish = await client.from('site_state').update({ payload, revision, published_at: new Date().toISOString() }).eq('id', 'published').eq('revision', current.revision).select('revision');
  if (publish.error || publish.data.length !== 1) throw publish.error || new Error('Concurrent publish; inspect backup before retrying.');
  const history = await client.from('releases').insert({ revision, payload });
  if (history.error) throw history.error;
  console.log(`Published search-aligned headings and site identity in v${revision}.`);
}
writeFileSync(initialPath, JSON.stringify(updateSnapshot(initial), null, 2) + '\n');
console.log('Updated initial content; no review counts, credentials or research claims added.');
