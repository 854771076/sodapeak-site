export const schema = process.env.NEXT_PUBLIC_SUPABASE_SCHEMA || 'sodapeak';
export const publicBucket = process.env.NEXT_PUBLIC_STORAGE_PUBLIC_BUCKET || 'sodapeak-public';
export const privateBucket = process.env.NEXT_PUBLIC_STORAGE_PRIVATE_BUCKET || 'sodapeak-private';
export const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
export const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || '';
export const isConfigured = Boolean(supabaseUrl && supabaseKey);
export const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : 'http://localhost:3000')).replace(/\/$/, '');
