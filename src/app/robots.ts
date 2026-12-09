import type { MetadataRoute } from 'next';
import { siteUrl } from '@/lib/config';
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: '*', allow: process.env.VERCEL_ENV === 'preview' ? [] : ['/'], disallow: process.env.VERCEL_ENV === 'preview' ? ['/'] : ['/admin', '/api', '/auth', '/preview'] }, sitemap: `${siteUrl}/sitemap.xml` };
}
