import type { Metadata, Viewport } from 'next';
import { siteUrl } from '@/lib/config';

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: 'Soda Peak Gummies',
  description: 'Soda Peak Gummies product information, ingredients and customer reviews.',
  icons: { icon: '/favicon.ico' },
  verification: {
    google: process.env.GOOGLE_SITE_VERIFICATION || undefined,
    other: process.env.BING_SITE_VERIFICATION ? { 'msvalidate.01': process.env.BING_SITE_VERIFICATION } : undefined,
  },
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#0c1e3e' };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body style={{ margin: 0 }}>{children}</body></html>;
}
