import type { MetadataRoute } from 'next';
import { getPublishedSite, renderPage } from '@/lib/site';
import { siteUrl } from '@/lib/config';
import { pageAssets } from '@/lib/seo';
export const dynamic = 'force-dynamic';
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const site = await getPublishedSite();
  return site.payload.pages.map(page => {
    const assets = pageAssets(renderPage(page, site.payload), siteUrl);
    return {
      url: `${siteUrl}${page.path}`,
      lastModified: site.published_at || site.payload.capturedAt,
      images: assets.images,
      ...(assets.video && assets.poster ? { videos: [{ title: page.title, description: page.description, thumbnail_loc: assets.poster, content_loc: assets.video }] } : {}),
    };
  });
}
