import 'server-only';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { isConfigured, schema, supabaseKey, supabaseUrl } from '../config';

export async function serverClient() {
  if (!isConfigured) throw new Error('Supabase connection is not configured');
  const store = await cookies();
  return createServerClient(supabaseUrl, supabaseKey, {
    db: { schema },
    cookies: {
      getAll: () => store.getAll(),
      setAll: (values) => {
        try { values.forEach(({ name, value, options }) => store.set(name, value, options)); }
        catch { /* Server components are read-only; proxy refreshes auth cookies. */ }
      },
    },
  });
}
