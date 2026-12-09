import { redirect } from 'next/navigation';
import { AccessError, requireAdmin } from '@/lib/auth';
import { isConfigured } from '@/lib/config';
import { AdminWorkspace } from '@/components/admin/workspace';
export const dynamic = 'force-dynamic';

export default async function AdminPage() {
  if (!isConfigured) redirect('/admin/login');
  let email: string | undefined;
  try { email = (await requireAdmin()).user.email; }
  catch (error) {
    if (error instanceof AccessError && error.status === 403) return <main className="standalone-card"><h1>没有访问权限</h1><p>此账户未被授权管理 SodaPeak 网站。</p><a href="/admin/login">使用其他账户登录</a></main>;
    if (error instanceof AccessError && error.status === 401) redirect('/admin/login');
    throw error;
  }
  return <AdminWorkspace email={email || '管理员'} />;
}
