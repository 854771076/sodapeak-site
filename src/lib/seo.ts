import type { SitePage } from './types';

export function pageAssets(html: string, origin: string) {
  const absolute = (value?: string) => {
    if (!value) return undefined;
    try {
      const url = new URL(value.replaceAll('&amp;', '&'), origin);
      return ['https:', 'http:'].includes(url.protocol) ? url.href : undefined;
    } catch { return undefined; }
  };
  const images = [...new Set([...html.matchAll(/<img\b[^>]*\bsrc="([^"]+)"/gi)]
    .map(match => absolute(match[1])).filter((url): url is string => Boolean(url)))];
  const video = absolute(html.match(/<source\b[^>]*\bsrc="([^"]+)"/i)?.[1]);
  const poster = absolute(html.match(/<video\b[^>]*\bposter="([^"]+)"/i)?.[1]);
  return { images, video, poster, image: poster || images[0] };
}

export function pageStructuredData(page: SitePage, origin: string, image?: string) {
  const url = `${origin}${page.path}`;
  return {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'WebSite', '@id': `${origin}/#website`, url: `${origin}/`, name: 'SodaPeak', inLanguage: 'en' },
      {
        '@type': page.path === '/contact' ? 'ContactPage' : page.path.startsWith('/about/') ? 'AboutPage' : 'WebPage',
        '@id': `${url}#webpage`, url, name: page.title, description: page.description,
        inLanguage: 'en', isPartOf: { '@id': `${origin}/#website` },
        ...(image ? { primaryImageOfPage: { '@type': 'ImageObject', url: image } } : {}),
      },
    ],
  };
}

export const serializeStructuredData = (value: unknown) => JSON.stringify(value).replace(/</g, '\\u003c');
