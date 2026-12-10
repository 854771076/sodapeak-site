import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createClient } from '@supabase/supabase-js';

const initialPath = 'src/data/initial-site.json';
const initial = JSON.parse(readFileSync(initialPath, 'utf8'));
const updates = JSON.parse(readFileSync('src/data/seo-pages.json', 'utf8'));
const previous = Object.fromEntries(initial.pages.map(page => [page.path, { title: page.title, description: page.description }]));
const apply = pages => pages.map(page => updates[page.path] ? { ...page, ...updates[page.path] } : page);

// Change only metadata; preserve page HTML, shared fields, media and unrelated drafts.
if (process.argv.includes('--publish')) {
  const client = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
    db: { schema: process.env.NEXT_PUBLIC_SUPABASE_SCHEMA || 'sodapeak' }, auth: { persistSession: false },
  });
  const { data: current, error } = await client.from('site_state').select('*').eq('id', 'published').single();
  if (error) throw error;
  const payload = structuredClone(current.payload);
  payload.pages = apply(payload.pages);
  if (JSON.stringify(payload) === JSON.stringify(current.payload)) throw new Error('SEO metadata already published.');
  writeFileSync(join(tmpdir(), `sodapeak-before-seo-${Date.now()}.json`), JSON.stringify(current), { mode: 0o600 });
  const { data: drafts, error: draftError } = await client.from('pages').select('id,path,title,description');
  if (draftError) throw draftError;
  for (const draft of drafts) {
    const old = previous[draft.path];
    const update = updates[draft.path];
    if (!old || !update) continue;
    // Skip metadata edited separately by an administrator, including concurrent changes.
    const changes = Object.fromEntries(['title', 'description'].filter(key => draft[key] === old[key]).map(key => [key, update[key]]));
    if (!Object.keys(changes).length) continue;
    const result = await client.from('pages').update(changes).eq('id', draft.id).eq('title', draft.title).eq('description', draft.description);
    if (result.error) throw result.error;
  }
  const revision = current.revision + 1;
  const result = await client.from('site_state').update({ payload, revision, published_at: new Date().toISOString() })
    .eq('id', 'published').eq('revision', current.revision).select('revision');
  if (result.error || result.data.length !== 1) throw result.error || new Error('Concurrent publish; inspect before retrying.');
  const history = await client.from('releases').insert({ revision, payload });
  if (history.error) throw history.error;
  console.log(`Published metadata for ${Object.keys(updates).length} pages in v${revision}.`);
}
initial.pages = apply(initial.pages);
writeFileSync(initialPath, JSON.stringify(initial, null, 2) + '\n');
console.log('Updated initial SEO metadata.');
