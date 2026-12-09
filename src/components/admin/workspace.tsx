'use client';

import { Refine, useList, useUpdate, type AuthProvider } from '@refinedev/core';
import { dataProvider } from '@refinedev/supabase';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { browserClient } from '@/lib/supabase/browser';
import { privateBucket } from '@/lib/config';
import type { ContentRecord, ContentField, MediaAsset, SitePage } from '@/lib/types';

const categoryNames: Record<string, string> = {
  vsl: '视频推广落地页',
  hero: '首屏介绍', editorial: '作者与编辑信息', product: '产品信息', overview: '产品概述', whyChoose: '选择理由', howItWorks: '工作原理', mainBenefits: '产品功效', guarantee: '退款保证', ingredients: '成分信息', howToUse: '使用方法', whereToBuy: '购买说明', prosCons: '优缺点', faqs: '常见问题', featuredTier: '推荐套餐介绍', finalCta: '底部购买引导', infoSources: '参考来源', footerCopy: '页脚介绍', disclaimer: '免责声明', site: '站点设置', assets: '页面图片', packages: '套餐价格', testimonials: '客户评价',
};
const fieldNames: Record<string, string> = { eyebrow: '引导文字', subheadline: '副标题', primaryCtaText: '主要按钮文字', secondaryCtaText: '次要按钮文字', before: '标题前段', emphasis: '标题强调部分', after: '标题后段', author: '作者', lastUpdated: '最后审阅日期', name: '名称', intro: '介绍', title: '标题', description: '描述', question: '问题', answer: '答案', header: '套餐标题', quantity: '瓶数', supply: '供应天数', price: '单价', total: '总价', savings: '优惠说明', benefits: '包含权益', location: '地区', stars: '评分展示', text: '评价内容', orderUrl: '购买链接', supportEmail: '支持邮箱', domain: '站点名称', roleParagraph: '作用说明' };
type View = 'overview' | 'pages' | 'content' | 'media' | 'history';
type Flash = { text: string; error?: boolean } | null;
const formatDate = (value?: string | null) => value ? new Date(value).toLocaleString('zh-CN', { hour12: false }) : '尚未发布';
const stripTags = (value: string) => value.replace(/<[^>]*>/g, '').slice(0, 100);

const authProvider: AuthProvider = {
  login: async ({ email, password }) => {
    const { error } = await browserClient().auth.signInWithPassword({ email, password });
    return error ? { success: false, error } : { success: true, redirectTo: '/admin' };
  },
  logout: async () => { await browserClient().auth.signOut(); return { success: true, redirectTo: '/admin/login' }; },
  check: async () => ({ authenticated: (await fetch('/api/admin/session', { cache: 'no-store' })).ok }),
  onError: async error => ({ error, ...(error.statusCode === 401 ? { logout: true, redirectTo: '/admin/login' } : {}) }),
  getIdentity: async () => (await browserClient().auth.getUser()).data.user,
  getPermissions: async () => (await fetch('/api/admin/session')).ok ? ['admin'] : [],
};

export function AdminWorkspace({ email }: { email: string }) {
  const provider = useMemo(() => dataProvider(browserClient()), []);
  return <Refine dataProvider={provider} authProvider={authProvider}
    accessControlProvider={{ can: async () => ({ can: (await fetch('/api/admin/session', { cache: 'no-store' })).ok }) }}
    resources={['pages', 'content', 'media', 'site_state', 'releases', 'audit_logs'].map(name => ({ name }))}
    options={{ disableTelemetry: true, mutationMode: 'pessimistic', reactQuery: { clientConfig: { defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } } } } }}>
    <Workspace email={email} />
  </Refine>;
}

function Workspace({ email }: { email: string }) {
  const [view, setView] = useState<View>('overview');
  const [category, setCategory] = useState('');
  const [flash, setFlash] = useState<Flash>(null);
  const [publishing, setPublishing] = useState(false);
  const [confirmPublish, setConfirmPublish] = useState(false);
  const [dirty, setDirty] = useState(false);
  const state = useList<{ id: string; revision: number; published_at: string }>({ resource: 'site_state', pagination: { mode: 'off' }, meta: { select: 'id, revision, published_at' } });
  const content = useList<ContentRecord>({ resource: 'content', pagination: { mode: 'off' }, sorters: [{ field: 'position', order: 'asc' }] });
  const pages = useList<SitePage>({ resource: 'pages', pagination: { mode: 'off' }, sorters: [{ field: 'position', order: 'asc' }] });
  const media = useList<MediaAsset>({ resource: 'media', pagination: { mode: 'off' }, sorters: [{ field: 'created_at', order: 'desc' }] });
  const published = state.result.data[0];
  const categories = [...new Set(content.result.data.map(record => record.category))];
  useEffect(() => {
    const beforeUnload = (event: BeforeUnloadEvent) => { if (dirty) event.preventDefault(); };
    window.addEventListener('beforeunload', beforeUnload);
    return () => window.removeEventListener('beforeunload', beforeUnload);
  }, [dirty]);
  useEffect(() => {
    const check = () => { fetch('/api/admin/session', { cache: 'no-store' }).then(response => { if (response.status === 401 || response.status === 403) location.assign('/admin/login'); }).catch(() => {}); };
    window.addEventListener('focus', check);
    const timer = window.setInterval(check, 60000);
    return () => { window.removeEventListener('focus', check); clearInterval(timer); };
  }, []);
  const navigate = (target: View, nextCategory = '') => {
    if (dirty && !window.confirm('有尚未保存的修改。确定离开吗？')) return;
    setDirty(false); setView(target); setCategory(nextCategory); setFlash(null);
  };
  const refresh = () => { void content.query.refetch(); void pages.query.refetch(); void media.query.refetch(); };
  const notify = (text: string, error = false) => { setFlash({ text, error }); };
  async function publish() {
    if (dirty) { notify('请先保存当前修改，再发布。', true); setConfirmPublish(false); return; }
    setPublishing(true); setFlash(null);
    try {
      const response = await fetch('/api/admin/publish', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ revision: published?.revision || 0 }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      notify(`版本 v${result.revision} 已发布，公开网站已更新。`); void state.query.refetch(); refresh();
    } catch (error) { notify(error instanceof Error ? error.message : '发布失败。', true); }
    finally { setPublishing(false); setConfirmPublish(false); }
  }
  const queryError = content.query.error || pages.query.error || media.query.error || state.query.error;
  return <div className="workspace">
    <aside className="sidebar"><a href="/" className="admin-wordmark">SodaPeak<span>™</span></a><span className="workspace-caption">品牌内容工作台</span>
      <nav aria-label="后台导航"><span className="nav-heading">工作空间</span>{([['overview', '◫', '网站概览'], ['pages', '▤', '页面管理'], ['media', '▧', '素材库'], ['history', '◷', '发布与记录']] as const).map(([id, icon, label]) => <button key={id} className={`side-link ${view === id ? 'active' : ''}`} onClick={() => navigate(id)}><span>{icon}</span>{label}</button>)}
      <span className="nav-heading">内容管理</span><button className={`side-link ${view === 'content' && !category ? 'active' : ''}`} onClick={() => navigate('content')}><span>▦</span>全部内容</button>
      {categories.map(name => <button key={name} className={`side-link sub ${view === 'content' && category === name ? 'active' : ''}`} onClick={() => navigate('content', name)}>{categoryNames[name] || name}</button>)}
      </nav><div className="sidebar-bottom"><span className="avatar">{email[0]?.toUpperCase()}</span><div><strong>项目管理员</strong><span title={email}>{email}</span></div><button aria-label="退出登录" title="退出登录" onClick={async () => { if (dirty && !confirm('仍有未保存内容，确定退出吗？')) return; await browserClient().auth.signOut(); location.assign('/admin/login'); }}>↪</button></div>
    </aside>
    <div className="workspace-main"><header className="admin-topbar"><div className="breadcrumbs"><span>工作空间</span><span>/</span><strong>{{ overview: '网站概览', pages: '页面管理', content: categoryNames[category] || '全部内容', media: '素材库', history: '发布与记录' }[view]}</strong></div><div className="topbar-actions"><a className="btn quiet" href="/" target="_blank" rel="noreferrer">查看网站 ↗</a><a className="btn" href="/preview" target="_blank" rel="noreferrer">预览草稿</a><button className="btn primary" onClick={() => setConfirmPublish(true)} disabled={publishing || !!queryError || state.query.isPending}>{publishing ? '正在发布…' : '发布网站'}</button></div></header>
    <main className="admin-content">
      {flash && <div className={`notice toast ${flash.error ? 'error' : 'success'}`} role={flash.error ? 'alert' : 'status'}>{flash.text}<button aria-label="关闭提示" onClick={() => setFlash(null)}>×</button></div>}
      {queryError && <div className="notice error" role="alert">内容加载失败：{queryError.message}。<button className="text-button" onClick={refresh}>重新加载</button></div>}
      {content.query.isPending || pages.query.isPending ? <div className="loading-state"><span className="spinner" />正在加载工作空间…</div> : <>
      {view === 'overview' && <>
        <div className="page-heading"><div><p className="muted">Soda Peak Gummies</p><h1>今天，更新一点好内容。</h1><p className="muted">所有页面、素材和发布，都在这里。</p></div><span className="status-pill"><i /> 网站已连接</span></div>
        <div className="stats-grid">{[['公开页面', pages.result.total ?? 0, '完整的网站内容'], ['内容分组', content.result.total ?? 0, '共享内容统一维护'], ['媒体素材', media.result.total ?? 0, '图片与品牌素材'], ['当前版本', `v${published?.revision || 0}`, formatDate(published?.published_at)]].map(([label, value, note]) => <article className="stat-card" key={label}><span>{label}</span><strong>{value}</strong><small>{note}</small></article>)}</div>
        <div className="overview-grid"><section className="panel preview-panel"><div className="panel-heading"><h2>你的品牌网站</h2><a href="/" target="_blank" rel="noreferrer">打开网站 ↗</a></div><div className="website-art"><img src="/images/soda-peak-gummies-hero-main.webp" alt="Soda Peak Gummies 产品" /><div><span>Everyday vitality.</span><strong>Soda Peak<br />Gummies.</strong><p>Plant-based wellness support.</p></div></div><div className="panel-footer"><span><i className="green-dot" /> {pages.result.data.length} 个页面已就绪</span><button className="text-button" onClick={() => navigate('pages')}>管理全部页面 ↗</button></div></section>
        <section className="panel"><div className="panel-heading"><h2>开始维护</h2><span className="muted">常用操作</span></div>{[['pages', '', '编辑页面', '修改页面文案与搜索展示信息。'], ['content', 'packages', '维护套餐', '统一更新价格、组合与优惠说明。'], ['content', 'faqs', '更新常见问题', '让每个问题都有清楚的回答。'], ['media', '', '上传素材', '为下一次更新准备产品图片。']].map(([target, cat, title, note]) => <button key={title} className="quick-action" onClick={() => navigate(target as View, cat)}><span className="quick-icon">{target === 'pages' ? '▤' : target === 'media' ? '▧' : '▦'}</span><span><strong>{title}</strong><small>{note}</small></span><span>↗</span></button>)}</section></div>
        <section className="publish-guide"><span className="guide-icon">✓</span><div><h3>先保存，再发布。</h3><p>编辑只影响草稿。完成核对后点击“发布网站”，访客才会看到新内容。</p></div><a className="btn" href="/preview" target="_blank" rel="noreferrer">预览当前草稿</a></section>
      </>}
      {view === 'content' && <ContentManager key={category} records={content.result.data.filter(record => !category || record.category === category)} media={media.result.data} onSaved={refresh} setDirty={setDirty} notify={notify} />}
      {view === 'pages' && <PageManager pages={pages.result.data} content={content.result.data} onSaved={refresh} setDirty={setDirty} notify={notify} />}
      {view === 'media' && <MediaManager assets={media.result.data} onSaved={refresh} notify={notify} />}
      {view === 'history' && <History />}
      </>}
      <footer className="admin-footer"><span>SodaPeak 网站管理</span><span>修改先存为草稿，发布后对外展示。</span></footer>
    </main></div>
    {confirmPublish && <div className="modal-backdrop" role="presentation"><section className="modal" role="dialog" aria-modal="true" aria-labelledby="publish-title"><span className="modal-symbol">↗</span><h2 id="publish-title">将当前草稿发布到网站？</h2><p>全部已保存的页面和共享内容将作为一个新版本发布，访客随后会看到更新。</p>{dirty && <p className="notice error">当前还有未保存的修改。请先保存。</p>}<div className="modal-actions"><button className="btn" onClick={() => setConfirmPublish(false)} disabled={publishing}>取消</button><button className="btn primary" onClick={publish} disabled={publishing || dirty}>{publishing ? '发布中…' : '确认发布'}</button></div></section></div>}
  </div>;
}

type EditorProps = { onSaved: () => void; setDirty: (value: boolean) => void; notify: (text: string, error?: boolean) => void };
function ContentManager({ records, media, onSaved, setDirty, notify }: { records: ContentRecord[]; media: MediaAsset[] } & EditorProps) {
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<string | null>(null);
  const [draft, setDraft] = useState<ContentRecord | null>(null);
  const [page, setPage] = useState(1);
  const [changed, setChanged] = useState(false);
  const { mutateAsync, mutation } = useUpdate<ContentRecord>();
  const filtered = records.filter(record => `${record.label} ${categoryNames[record.category]} ${Object.values(record.fields).map(field => field.value).join(' ')}`.toLowerCase().includes(search.toLowerCase()));
  function choose(record: ContentRecord) {
    if (changed && !confirm('有未保存的修改，确定切换吗？')) return;
    setSelected(record.id); setDraft(structuredClone(record)); setChanged(false); setDirty(false);
  }
  const change = (key: string, value: string) => { if (!draft) return; setDraft({ ...draft, fields: { ...draft.fields, [key]: { ...draft.fields[key], value } } }); setDirty(true); setChanged(true); };
  async function save(event: FormEvent) {
    event.preventDefault(); if (!draft) return;
    try { await mutateAsync({ resource: 'content', id: draft.id, values: { fields: draft.fields, label: draft.label, position: draft.position } }); setDirty(false); setChanged(false); onSaved(); notify('草稿已保存。预览确认后可发布。'); }
    catch { notify('保存失败，请检查权限和网络连接。', true); }
  }
  return <><div className="page-heading"><div><h1>{records[0] && records.every(r => r.category === records[0].category) ? categoryNames[records[0].category] : '全部内容'}</h1><p className="muted">共享字段更新后，会同步到引用它们的页面。</p></div><span className="subtle-badge">{filtered.length} 个分组</span></div>
    <div className="editor-grid"><section className="panel record-list"><div className="list-toolbar"><input aria-label="搜索内容" placeholder="搜索内容…" value={search} onChange={event => { setSearch(event.target.value); setPage(1); }} /></div>
    {!filtered.length && <div className="empty-state">没有匹配的内容。试试其他关键词。</div>}
    {filtered.slice((page - 1) * 12, page * 12).map(record => <button key={record.id} className={`record-item ${selected === record.id ? 'selected' : ''}`} onClick={() => choose(record)}><span><strong>{record.id.includes('.') ? `${categoryNames[record.category] || record.label} ${Number(record.id.split('.').at(-1)) + 1}` : categoryNames[record.category] || record.label}</strong><small>{stripTags(Object.values(record.fields)[0]?.value || '')}</small></span><span className="subtle-badge">{Object.keys(record.fields).length}</span></button>)}
    {filtered.length > 12 && <div className="pagination"><button className="btn" disabled={page === 1} onClick={() => setPage(page - 1)}>上一页</button><span>{page} / {Math.ceil(filtered.length / 12)}</span><button className="btn" disabled={page * 12 >= filtered.length} onClick={() => setPage(page + 1)}>下一页</button></div>}</section>
    <section className="panel edit-panel">{draft ? <form onSubmit={save}><div className="panel-heading"><h2>{categoryNames[draft.category] || draft.label}</h2><span className={changed ? 'draft-badge' : 'subtle-badge'}>{changed ? '有未保存的修改' : '草稿'}</span></div><div className="form-body"><label>分组名称<input value={draft.label} onChange={event => { setDraft({ ...draft, label: event.target.value }); setChanged(true); setDirty(true); }} /></label><label>显示顺序<input type="number" value={draft.position} onChange={event => { setDraft({ ...draft, position: Number(event.target.value) }); setChanged(true); setDirty(true); }} /></label>
      {Object.entries(draft.fields).map(([key, field]) => <FieldEditor key={key} field={field} name={fieldNames[field.label] || fieldNames[key.split('.').at(-1)!] || field.label} media={media} onChange={value => change(key, value)} />)}</div><div className="sticky-save"><span>{changed ? '保存后可在预览中查看。' : '访客只会看到已发布的版本。'}</span><button className="btn primary" disabled={mutation.isPending || !changed}>{mutation.isPending ? '保存中…' : '保存草稿'}</button></div></form> : <div className="empty-state"><span className="empty-icon">▤</span><h3>选择一组内容开始编辑</h3><p>左侧选中内容，在这里修改和保存。</p></div>}</section></div></>;
}

function FieldEditor({ field, name, media, onChange }: { field: ContentField; name: string; media: MediaAsset[]; onChange: (value: string) => void }) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    if (field.type !== 'image') return;
    const asset = media.find(asset => field.value === `media:${asset.id}` || asset.public_path === field.value);
    if (asset?.public_path) { setUrl(asset.public_path); return; }
    if (asset?.private_path) { browserClient().storage.from(privateBucket).createSignedUrl(asset.private_path, 300).then(({ data }: { data: { signedUrl: string } | null }) => setUrl(data?.signedUrl || '')); return; }
    setUrl(field.value.startsWith('media:') ? '' : field.value);
  }, [field.value, field.type, media]);
  return <label>{name}{field.type === 'image' ? <><div className="image-field">{url && <img src={url} alt={name} />}<select aria-label={name} value={field.value} onChange={event => onChange(event.target.value)}><option value={field.value}>当前图片</option>{media.map(asset => <option key={asset.id} value={`media:${asset.id}`}>{asset.name}</option>)}</select></div><small className="muted">在素材库上传新图片后，可以在这里选择。</small></> : field.type === 'url' ? <input aria-label={name} type="url" pattern="https://.*" value={field.value} required onChange={event => onChange(event.target.value)} /> : <textarea aria-label={name} rows={field.value.length > 300 ? 6 : field.value.length > 100 ? 3 : 2} value={field.value} onChange={event => onChange(event.target.value)} />}</label>;
}

function PageManager({ pages, content, onSaved, setDirty, notify }: { pages: SitePage[]; content: ContentRecord[] } & EditorProps) {
  const [selected, setSelected] = useState<SitePage | null>(null);
  const [changed, setChanged] = useState(false);
  const [selection, setSelection] = useState<{ node: string; field?: string; recordId?: string; text: string } | null>(null);
  const [sharedDrafts, setSharedDrafts] = useState<Record<string, ContentRecord>>({});
  const currentDrafts = useRef(sharedDrafts);
  currentDrafts.current = sharedDrafts;
  const [frameKey, setFrameKey] = useState(0);
  const [mobile, setMobile] = useState(false);
  const frame = useRef<HTMLIFrameElement>(null);
  const { mutateAsync, mutation } = useUpdate();
  const markChanged = () => { setChanged(true); setDirty(true); };
  function choose(page: SitePage) { if (changed && !confirm('有未保存的修改，确定切换页面吗？')) return; setSelected(structuredClone(page)); setSelection(null); setSharedDrafts({}); setChanged(false); setDirty(false); }
  function attachEditor() {
    const doc = frame.current?.contentDocument;
    if (!doc) return;
    doc.documentElement.dataset.editorReady = 'true';
    const style = doc.createElement('style');
    style.textContent = '[data-cms-node]:hover{outline:1px dashed #0d9488;outline-offset:3px;cursor:text}';
    doc.head.append(style);
    doc.addEventListener('click', event => {
      event.preventDefault(); event.stopPropagation();
      const target = event.target as Element;
      const element = target.closest<HTMLElement>('[data-studio-path]') || target.closest<HTMLElement>('h1,h2,h3,h4,p,li,a,span');
      if (!element || !element.dataset.cmsNode) return;
      const field = element.dataset.studioPath;
      const record = field ? content.find(record => record.fields[field]) : undefined;
      if (!record && element.querySelector('[data-studio-path]')) { notify('请点击具体文字以编辑共享内容。'); return; }
      setSelection({ node: element.dataset.cmsNode, field: record ? field : undefined, recordId: record?.id, text: record && field ? (currentDrafts.current[record.id] || record).fields[field].value : element.textContent || '' });
    }, true);
  }
  function updateText(value: string) {
    if (!selected || !selection) return;
    if (selection.recordId && selection.field) {
      const record = sharedDrafts[selection.recordId] || content.find(record => record.id === selection.recordId)!;
      setSharedDrafts({ ...sharedDrafts, [record.id]: { ...record, fields: { ...record.fields, [selection.field]: { ...record.fields[selection.field], value } } } });
    } else {
      const doc = new DOMParser().parseFromString(selected.html, 'text/html');
      const element = doc.querySelector(`[data-cms-node="${selection.node}"]`);
      if (!element) return;
      element.textContent = value;
      setSelected({ ...selected, html: doc.body.innerHTML });
      const visible = frame.current?.contentDocument?.querySelector(`[data-cms-node="${selection.node}"]`);
      if (visible) visible.textContent = value;
    }
    setSelection({ ...selection, text: value }); markChanged();
  }
  async function save(event: FormEvent) {
    event.preventDefault(); if (!selected) return;
    try {
      await mutateAsync({ resource: 'pages', id: selected.id, values: { title: selected.title, description: selected.description, html: selected.html } });
      for (const record of Object.values(sharedDrafts)) await mutateAsync({ resource: 'content', id: record.id, values: { fields: record.fields } });
      setChanged(false); setDirty(false); setSharedDrafts({}); onSaved(); setFrameKey(frameKey + 1); notify('页面草稿已保存。');
    } catch { notify('保存失败，请稍后重试。未成功的修改会保留在编辑器中。', true); }
  }
  if (selected) return <form onSubmit={save}><div className="page-heading"><div><button type="button" className="text-button" onClick={() => { if (changed && !confirm('有未保存的修改，确定返回吗？')) return; setSelected(null); setDirty(false); }}>← 全部页面</button><h1>{selected.path === '/' ? '首页' : selected.title.split(' — ')[0]}</h1><p className="muted">{selected.path} · 点击预览中的文字进行编辑。</p></div><div className="inline-actions"><button type="button" className="btn" onClick={() => setMobile(!mobile)}>{mobile ? '桌面预览' : '手机预览'}</button><button className="btn primary" disabled={!changed || mutation.isPending}>{mutation.isPending ? '保存中…' : '保存草稿'}</button></div></div>
    <div className="visual-editor"><section className={`frame-panel ${mobile ? 'mobile-frame' : ''}`}><div className="browser-chrome"><i /><i /><i /><span>{selected.path}</span></div><iframe key={frameKey + selected.id} ref={frame} title="页面草稿可视化编辑" src={'/preview' + (selected.path === '/' ? '' : selected.path)} onLoad={attachEditor} /></section>
    <aside className="panel inspector"><div className="panel-heading"><h2>页面设置</h2><span className="draft-badge">{changed ? '未保存' : '草稿'}</span></div><div className="form-body"><label>页面标题<input value={selected.title} maxLength={300} required onChange={event => { setSelected({ ...selected, title: event.target.value }); markChanged(); }} /></label><label>搜索摘要<textarea rows={4} value={selected.description} onChange={event => { setSelected({ ...selected, description: event.target.value }); markChanged(); }} /></label><hr />{selection ? <label>{selection.field ? '共享文字内容' : '选中的文字'}<textarea rows={10} value={selection.text} onChange={event => updateText(event.target.value)} /><small className="muted">{selection.field ? '此内容也会同步到其他引用它的页面。' : '保存后可以在草稿中查看效果。'}</small></label> : <div className="inspector-tip"><span>↖</span><p>点击左侧页面中的文字，在这里修改。</p></div>}</div></aside></div></form>;
  return <><div className="page-heading"><div><h1>页面管理</h1><p className="muted">完整维护网站的每一页，包括搜索展示信息。</p></div><span className="subtle-badge">{pages.length} 个页面</span></div><section className="panel"><table className="admin-table"><thead><tr><th>页面</th><th>地址</th><th>最近修改</th><th>操作</th></tr></thead><tbody>{pages.map(page => <tr key={page.id}><td><div className="table-title"><span className="page-file">▤</span><div><strong>{page.path === '/' ? '首页' : page.title.split(' — ')[0].split(' | ')[0]}</strong><small>{page.description.slice(0, 75)}</small></div></div></td><td><code>{page.path}</code></td><td>{formatDate(page.updated_at)}</td><td><div className="inline-actions"><button className="text-button" onClick={() => choose(page)}>编辑页面</button><a className="text-button" href={'/preview' + (page.path === '/' ? '' : page.path)} target="_blank" rel="noreferrer">预览 ↗</a></div></td></tr>)}</tbody></table></section></>;
}

function MediaManager({ assets, onSaved, notify }: { assets: MediaAsset[]; onSaved: () => void; notify: EditorProps['notify'] }) {
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState('');
  const [urls, setUrls] = useState<Record<string, string>>({});
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => { let active = true; Promise.all(assets.map(async asset => {
    if (asset.public_path) return [asset.id, asset.public_path];
    const { data } = await browserClient().storage.from(privateBucket).createSignedUrl(asset.private_path!, 300);
    return [asset.id, data?.signedUrl || ''];
  })).then(entries => { if (active) setUrls(Object.fromEntries(entries)); }); return () => { active = false; }; }, [assets]);
  async function upload(file: File) {
    setBusy(true);
    try {
      const data = new FormData(); data.set('file', file); data.set('alt', file.name);
      const response = await fetch('/api/admin/media', { method: 'POST', body: data });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      notify('素材已上传。现在可以在“页面图片”中选择，发布前仅管理员可见。'); onSaved();
    } catch (error) { notify(error instanceof Error ? error.message : '上传失败。', true); }
    finally { setBusy(false); if (input.current) input.current.value = ''; }
  }
  async function remove(asset: MediaAsset) {
    if (!confirm(`删除“${asset.name}”？已引用或已发布的素材不能删除。`)) return;
    try {
      const response = await fetch('/api/admin/media', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: asset.id }) });
      const result = await response.json(); if (!response.ok) throw new Error(result.error);
      notify('素材已删除。'); onSaved();
    } catch (error) { notify(error instanceof Error ? error.message : '删除失败。', true); }
  }
  async function updateAlt(asset: MediaAsset) {
    const alt = prompt('图片替代文本', asset.alt); if (alt === null || alt === asset.alt) return;
    const response = await fetch('/api/admin/media', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: asset.id, alt }) });
    if (!response.ok) { notify('替代文本保存失败。', true); return; } onSaved(); notify('替代文本已保存。');
  }
  return <><div className="page-heading"><div><h1>素材库</h1><p className="muted">管理产品图片、内容配图与品牌素材。</p></div><button className="btn primary" disabled={busy} onClick={() => input.current?.click()}>{busy ? '上传中…' : '+ 上传图片'}</button><input ref={input} hidden type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={event => { const file = event.target.files?.[0]; if (file) void upload(file); }} /></div>
    <div className="media-toolbar"><input placeholder="搜索素材名称…" aria-label="搜索素材" value={search} onChange={event => setSearch(event.target.value)} /><span className="muted">PNG、JPG、WebP、GIF · 最大 10 MB</span></div><div className="media-grid">{assets.filter(asset => asset.name.toLowerCase().includes(search.toLowerCase())).map(asset => <article className="media-card" key={asset.id}><div className="media-image">{urls[asset.id] ? <img src={urls[asset.id]} alt={asset.alt} /> : <span className="muted">正在加载…</span>}<span className={asset.public_path ? 'media-state' : 'media-state private'}>{asset.public_path ? '可公开访问' : '私有草稿'}</span></div><div className="media-info"><strong title={asset.name}>{asset.name}</strong><small>{asset.size ? `${(asset.size / 1024).toFixed(0)} KB` : '原始素材'} · {asset.mime_type.split('/')[1]}</small><p title={asset.alt}>{asset.alt || '尚未填写替代文本'}</p><div className="inline-actions"><button className="text-button" onClick={() => updateAlt(asset)}>编辑说明</button><button className="text-button danger" onClick={() => remove(asset)}>删除</button></div></div></article>)}</div>{!assets.length && <div className="empty-state">还没有素材。上传第一张图片开始维护。</div>}</>;
}

function History() {
  const releases = useList<{ id: number; revision: number; published_at: string; published_by: string }>({ resource: 'releases', pagination: { currentPage: 1, pageSize: 20 }, sorters: [{ field: 'id', order: 'desc' }], meta: { select: 'id,revision,published_at,published_by' } });
  const logs = useList<{ id: number; resource: string; record_id: string; action: string; created_at: string }>({ resource: 'audit_logs', pagination: { currentPage: 1, pageSize: 30 }, sorters: [{ field: 'id', order: 'desc' }] });
  return <><div className="page-heading"><div><h1>发布与记录</h1><p className="muted">追踪网站发布和近期内容变更。</p></div></div><section className="panel"><div className="panel-heading"><h2>发布历史</h2><span className="muted">最近 20 次发布</span></div><table className="admin-table"><thead><tr><th>版本</th><th>发布时间</th><th>状态</th></tr></thead><tbody>{releases.result.data.map((release, index) => <tr key={release.id}><td><strong>v{release.revision}</strong></td><td>{formatDate(release.published_at)}</td><td><span className={index === 0 ? 'status-pill' : 'subtle-badge'}>{index === 0 ? '当前版本' : '历史版本'}</span></td></tr>)}</tbody></table>{!releases.result.data.length && <div className="empty-state">尚无发布记录。</div>}</section><section className="panel history-panel"><div className="panel-heading"><h2>近期操作</h2><span className="muted">最近 30 条记录</span></div><table className="admin-table"><thead><tr><th>操作</th><th>内容</th><th>时间</th></tr></thead><tbody>{logs.result.data.map(log => <tr key={log.id}><td>{{ insert: '新增', update: '更新', delete: '删除' }[log.action] || log.action}</td><td>{log.resource} / {log.record_id}</td><td>{formatDate(log.created_at)}</td></tr>)}</tbody></table></section></>;
}
