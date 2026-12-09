import { notFound, redirect } from 'next/navigation';
import { AccessError, requireAdmin } from '@/lib/auth';
import { renderPage } from '@/lib/site';
import { privateBucket } from '@/lib/config';
import { SiteInteractions } from '@/components/site-interactions';
import type { ContentRecord, MediaAsset, SitePage } from '@/lib/types';
export const dynamic = 'force-dynamic';
export const metadata = { title: '草稿预览', robots: { index: false, follow: false } };

export default async function PreviewPage({ params }: { params: Promise<{ slug?: string[] }> }) {
  let auth;
  try { auth = await requireAdmin(); }
  catch (error) { if (error instanceof AccessError && error.status === 401) redirect('/admin/login'); throw error; }
  const { client } = auth;
  const path = '/' + ((await params).slug?.join('/') || '');
  const [p, c, m] = await Promise.all([client.from('pages').select('*'), client.from('content').select('*'), client.from('media').select('*')]);
  if (p.error || c.error || m.error) throw new Error('Draft content is unavailable');
  const pages = p.data as SitePage[];
  const page = pages.find(page => page.path === path);
  if (!page) notFound();
  const media = m.data as MediaAsset[];
  const previewAssets: Record<string, string> = {};
  await Promise.all(media.filter(asset => asset.private_path && !asset.public_path).map(async asset => {
    const { data } = await client.storage.from(privateBucket).createSignedUrl(asset.private_path!, 300);
    if (data) previewAssets[asset.id] = data.signedUrl;
  }));
  let html = renderPage(page, { pages, content: c.data as ContentRecord[], media }, previewAssets);
  html = html.replace(/href="\/(?!\/)([^"#]*)/g, (full, target: string) => target.startsWith('preview') ? full : `href="/preview/${target}`);
  return <><link rel="stylesheet" href="/fonts.css" /><link rel="stylesheet" href="/reference.css" /><link rel="stylesheet" href="/replica.css" /><link rel="stylesheet" href="/vsl.css" /><div style={{ padding: '10px 20px', background: '#ffeebd', color: '#302400', textAlign: 'center', position: 'relative', zIndex: 101 }}>草稿预览 · 仅管理员可见 · <a href="/admin">返回后台</a></div><div dangerouslySetInnerHTML={{ __html: html }} /><SiteInteractions /></>;
}
