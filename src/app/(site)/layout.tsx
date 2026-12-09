import { SiteInteractions } from '@/components/site-interactions';

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return <>
    <link rel="stylesheet" href="/fonts.css" />
    <link rel="stylesheet" href="/reference.css" />
    <link rel="stylesheet" href="/replica.css" />
    <link rel="stylesheet" href="/vsl.css" />
    <a className="skip-link" href="#site-content">Skip to content</a>
    {children}
    <SiteInteractions />
  </>;
}
