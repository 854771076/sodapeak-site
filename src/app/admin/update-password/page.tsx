'use client';
import { useState, type FormEvent } from 'react';
import { browserClient } from '@/lib/supabase/browser';
export default function UpdatePassword() {
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage('');
    const data = new FormData(event.currentTarget);
    const password = String(data.get('password'));
    if (password !== data.get('confirm')) { setMessage('两次输入的密码不一致。'); setBusy(false); return; }
    try {
      const client = browserClient();
      const { data: { user } } = await client.auth.getUser();
      if (!user) throw new Error('重置链接已失效，请重新申请。');
      const { error } = await client.auth.updateUser({ password });
      if (error) throw error;
      await client.auth.signOut(); location.assign('/admin/login');
    } catch (error) { setMessage(error instanceof Error ? error.message : '更新失败。'); }
    finally { setBusy(false); }
  }
  return <main className="standalone-card"><a className="admin-wordmark dark" href="/">SodaPeak™</a><h1>设置新密码</h1><form onSubmit={submit}>
    <label>新密码<input name="password" type="password" minLength={12} autoComplete="new-password" required /></label><label>再次输入<input name="confirm" type="password" minLength={12} autoComplete="new-password" required /></label>
    {message && <div role="alert" className="notice">{message}</div>}<button className="btn primary" disabled={busy}>{busy ? '更新中…' : '更新密码'}</button></form><p><a href="/admin/login">返回登录</a></p>
  </main>;
}
