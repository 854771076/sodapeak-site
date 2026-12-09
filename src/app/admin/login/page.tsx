'use client';
import { useState, type FormEvent } from 'react';
import { browserClient } from '@/lib/supabase/browser';
import { isConfigured } from '@/lib/config';

export default function LoginPage() {
  const [mode, setMode] = useState<'login' | 'recovery'>('login');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage('');
    const form = new FormData(event.currentTarget);
    try {
      const client = browserClient();
      const email = String(form.get('email')).trim();
      if (mode === 'recovery') {
        const { error } = await client.auth.resetPasswordForEmail(email, { redirectTo: `${location.origin}/auth/callback?next=/admin/update-password` });
        if (error) throw error;
        setMessage('如果该邮箱已注册，你将收到密码重置邮件，请检查收件箱和垃圾邮件。');
      } else {
        const { error } = await client.auth.signInWithPassword({ email, password: String(form.get('password')) });
        if (error) throw new Error('邮箱或密码不正确，或账户暂时无法登录。');
        const response = await fetch('/api/admin/session', { cache: 'no-store' });
        if (response.status === 403) { await client.auth.signOut(); throw new Error('登录成功，但此账户没有本项目管理员权限。'); }
        if (!response.ok) { await client.auth.signOut(); throw new Error('暂时无法验证管理员权限，请稍后重试。'); }
        location.assign('/admin');
      }
    } catch (error) { setMessage(error instanceof Error ? error.message : '操作失败，请重试。'); }
    finally { setBusy(false); }
  }
  return <div className="login-layout">
    <aside className="login-story"><a href="/" className="admin-wordmark">SodaPeak<span>™</span></a><div><span className="small-label">Website workspace</span><h1>让每一次更新，<br />都清晰可控。</h1><p>维护页面、管理素材，在发布前预览。<br />为你的品牌保留一致的体验。</p></div><span className="login-footer">Soda Peak Gummies · 内容管理</span></aside>
    <main className="login-main"><div className="login-card"><span className="login-icon">S</span><p className="muted">欢迎回来</p><h2>{mode === 'login' ? '登录管理后台' : '重置登录密码'}</h2><p className="muted">{mode === 'login' ? '使用已授权的管理员账户继续。' : '输入管理员账户邮箱，我们会发送重置链接。'}</p>
      {!isConfigured && <div className="notice">尚未配置 Supabase。请按项目部署说明设置连接信息后重启。</div>}
      <form onSubmit={submit}><label>邮箱地址<input name="email" type="email" autoComplete="username" placeholder="you@example.com" required disabled={busy || !isConfigured} /></label>
      {mode === 'login' && <label>登录密码<input name="password" type="password" autoComplete="current-password" placeholder="输入密码" required disabled={busy || !isConfigured} /></label>}
      {message && <div className="notice" role="status">{message}</div>}
      <button className="btn primary full" disabled={busy || !isConfigured}>{busy ? '处理中…' : mode === 'login' ? '登录后台' : '发送重置邮件'}</button></form>
      <button className="text-button" onClick={() => { setMode(mode === 'login' ? 'recovery' : 'login'); setMessage(''); }}>{mode === 'login' ? '忘记密码？' : '返回登录'}</button>
      <div className="login-note">仅限已授权管理员访问。<a href="/">查看网站 ↗</a></div>
    </div></main>
  </div>;
}
