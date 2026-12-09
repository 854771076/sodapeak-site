import 'server-only';
import { serverClient } from './supabase/server';

export class AccessError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export async function requireAdmin() {
  const client = await serverClient();
  const { data: { user }, error } = await client.auth.getUser();
  if (error || !user) throw new AccessError(401, '请先登录。');
  const { data: member, error: memberError } = await client.from('admin_members').select('user_id, enabled').eq('user_id', user.id).eq('enabled', true).maybeSingle();
  if (memberError) throw new AccessError(503, '暂时无法验证管理员权限，请稍后再试。');
  if (!member) throw new AccessError(403, '此账户没有本项目管理员权限。');
  return { client, user };
}

export function checkOrigin(request: Request) {
  const origin = request.headers.get('origin');
  const host = request.headers.get('host') || new URL(request.url).host;
  const protocol = (request.headers.get('x-forwarded-proto') || new URL(request.url).protocol.replace(':', '')).split(',')[0].trim() + ':';
  let valid = false;
  try { const source = new URL(origin || ''); valid = source.host === host && source.protocol === protocol; } catch { /* Missing or malformed origin. */ }
  if (!valid) throw new AccessError(403, '请求来源无效。');
}

export function apiError(error: unknown) {
  if (error instanceof AccessError) return Response.json({ error: error.message }, { status: error.status });
  console.error('Admin operation failed', error instanceof Error ? error.message : 'Unknown error');
  return Response.json({ error: '操作失败，请稍后重试。' }, { status: 500 });
}
