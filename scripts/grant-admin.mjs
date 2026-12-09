import { createClient } from '@supabase/supabase-js';
const identifier = process.argv[2];
if (!identifier) throw new Error('Usage: npm run admin:grant -- <existing-auth-email-or-uuid>');
const client = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { db: { schema: process.env.NEXT_PUBLIC_SUPABASE_SCHEMA || 'sodapeak' }, auth: { persistSession: false } });
let userId = /^[a-f0-9-]{36}$/i.test(identifier) ? identifier : undefined;
if (!userId) {
  for (let page = 1; page <= 100; page++) {
    const { data, error } = await client.auth.admin.listUsers({ page, perPage: 100 });
    if (error) throw error;
    userId = data.users.find(user => user.email?.toLowerCase() === identifier.toLowerCase())?.id;
    if (userId || data.users.length < 100) break;
  }
}
if (!userId) throw new Error('No existing Supabase Auth user matches this identifier. Create or invite the intended administrator first.');
const { error } = await client.from('admin_members').upsert({ user_id: userId, enabled: true });
if (error) throw error;
console.log('Administrator access granted for the SodaPeak project only.');
