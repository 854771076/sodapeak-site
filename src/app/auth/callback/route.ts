import { NextResponse } from 'next/server';
import type { EmailOtpType } from '@supabase/supabase-js';
import { serverClient } from '@/lib/supabase/server';

export async function GET(request: Request) {
  const url = new URL(request.url);
  const next = url.searchParams.get('next') === '/admin/update-password' ? '/admin/update-password' : '/admin';
  const client = await serverClient();
  const code = url.searchParams.get('code');
  const token_hash = url.searchParams.get('token_hash');
  const type = url.searchParams.get('type');
  if (code) {
    const { error } = await client.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(next, url.origin));
  } else if (token_hash && ['recovery', 'invite'].includes(type || '')) {
    const { error } = await client.auth.verifyOtp({ token_hash, type: type as EmailOtpType });
    if (!error) return NextResponse.redirect(new URL(type === 'recovery' ? '/admin/update-password' : next, url.origin));
  }
  return NextResponse.redirect(new URL('/admin/login?error=expired-link', url.origin));
}
