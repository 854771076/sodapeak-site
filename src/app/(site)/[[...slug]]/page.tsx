import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getPublishedSite, renderPage } from '@/lib/site';
import { siteUrl } from '@/lib/config';
import { pageAssets, pageStructuredData, serializeStructuredData } from '@/lib/seo';
import { PageStyles } from '@/components/page-styles';

export const dynamic = 'force-dynamic';
type Props = { params: Promise<{ slug?: string[] }> };
const pathFrom = (slug?: string[]) => '/' + (slug?.join('/') || '');

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const path = pathFrom((await params).slug);
  const { payload } = await getPublishedSite();
  const page = payload.pages.find(p => p.path === path);
  if (!page) return { title: 'Page not found', robots: { index: false } };
  const image = pageAssets(renderPage(page, payload), siteUrl).image;
  const index = process.env.VERCEL_ENV !== 'preview';
  return {
    title: page.title, description: page.description,
    alternates: { canonical: `${siteUrl}${path}` },
    openGraph: { title: page.title, description: page.description, url: `${siteUrl}${path}`, type: 'website', siteName: 'SodaPeak', locale: 'en_US', images: image ? [{ url: image, alt: page.title }] : [] },
    twitter: { card: image ? 'summary_large_image' : 'summary', title: page.title, description: page.description, images: image ? [image] : [] },
    robots: { index, follow: true, googleBot: { index, follow: true, 'max-image-preview': 'large', 'max-snippet': -1, 'max-video-preview': -1 } },
  };
}

export default async function SitePage({ params }: Props) {
  const { payload } = await getPublishedSite();
  const path = pathFrom((await params).slug);
  const page = payload.pages.find(p => p.path === path);
  if (!page) notFound();
  const html = renderPage(page, payload);
  const structuredData = pageStructuredData(page, siteUrl, pageAssets(html, siteUrl).image);
  return <><PageStyles video={page.id === 'spk-pv-bk-vsl1-l9-cl1'} /><script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeStructuredData(structuredData) }} /><main id="site-content" dangerouslySetInnerHTML={{ __html: html }} /></>;
}
