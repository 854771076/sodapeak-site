import type { MetadataRoute } from 'next';
import { getPublishedSite } from '@/lib/site';
import { siteUrl } from '@/lib/config';
export const dynamic = 'force-dynamic';
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const site = await getPublishedSite();
  return site.payload.pages.map(page => ({ url: `${siteUrl}${page.path}`, lastModified: site.published_at || site.payload.capturedAt, changeFrequency: page.path === '/' ? 'weekly' : 'monthly', priority: page.path === '/' ? 1 : 0.7 }));
}
