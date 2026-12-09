import { createClient } from '@supabase/supabase-js';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) throw new Error('Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local');
const schema = process.env.NEXT_PUBLIC_SUPABASE_SCHEMA || 'sodapeak';
const bucket = process.env.NEXT_PUBLIC_STORAGE_PUBLIC_BUCKET || 'sodapeak-public';
const client = createClient(url, key, { db: { schema }, auth: { persistSession: false } });
const initial = JSON.parse(readFileSync('src/data/initial-site.json', 'utf8'));
const { data: current, error: currentError } = await client.from('site_state').select('revision').eq('id', 'published').maybeSingle();
if (currentError) throw currentError;
if (current) throw new Error('This site already has published content. Initial import is intentionally non-destructive; edit through the admin instead.');

for (const asset of initial.media) {
  const localPath = asset.public_path;
  const bytes = readFileSync(resolve('public', '.' + localPath));
  const objectPath = `site/source/${asset.name}`;
  const { error } = await client.storage.from(bucket).upload(objectPath, bytes, { contentType: asset.mime_type, upsert: false, cacheControl: '31536000' });
  if (error && !error.message.toLowerCase().includes('already exists')) throw error;
  asset.public_path = client.storage.from(bucket).getPublicUrl(objectPath).data.publicUrl;
  asset.size = bytes.length;
  for (const record of initial.content) for (const field of Object.values(record.fields)) {
    if (field.type === 'image' && field.value === localPath) field.value = `media:${asset.id}`;
  }
  console.log(`Uploaded ${asset.name}`);
}
for (const [table, rows] of [['pages', initial.pages], ['content', initial.content], ['media', initial.media]]) {
  const { error } = await client.from(table).upsert(rows, { onConflict: 'id' });
  if (error) throw error;
  console.log(`Imported ${rows.length} ${table} records`);
}
const snapshot = structuredClone(initial);
snapshot.media = snapshot.media.map(({ private_path, ...asset }) => asset);
const { error } = await client.from('site_state').insert({ id: 'published', revision: 1, payload: snapshot });
if (error) throw error;
const { error: historyError } = await client.from('releases').insert({ revision: 1, payload: snapshot });
if (historyError) throw historyError;
console.log('Initial website published as v1. Set SUPABASE_CONTENT_ENABLED=true to read this content.');
