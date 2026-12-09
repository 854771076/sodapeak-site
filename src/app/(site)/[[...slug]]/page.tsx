import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getPublishedSite, renderPage } from '@/lib/site';
import { siteUrl } from '@/lib/config';

export const dynamic = 'force-dynamic';
type Props = { params: Promise<{ slug?: string[] }> };
const pathFrom = (slug?: string[]) => '/' + (slug?.join('/') || '');

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const path = pathFrom((await params).slug);
  const { payload } = await getPublishedSite();
  const page = payload.pages.find(p => p.path === path);
  if (!page) return { title: 'Page not found', robots: { index: false } };
  const image = payload.media.find(m => m.name.includes('hero'))?.public_path || '/images/soda-peak-gummies-hero-main.webp';
  return {
    title: page.title, description: page.description,
    alternates: { canonical: `${siteUrl}${path}` },
    openGraph: { title: page.title, description: page.description, url: `${siteUrl}${path}`, type: 'website', siteName: 'Soda Peak Gummies', images: [image] },
    twitter: { card: 'summary_large_image', title: page.title, description: page.description, images: [image] },
    robots: { index: process.env.VERCEL_ENV !== 'preview', follow: true },
  };
}

export default async function SitePage({ params }: Props) {
  const { payload } = await getPublishedSite();
  const path = pathFrom((await params).slug);
  const page = payload.pages.find(p => p.path === path);
  if (!page) notFound();
  return <main id="site-content" dangerouslySetInnerHTML={{ __html: renderPage(page, payload) }} />;
}
