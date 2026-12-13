import { SiteInteractions } from '@/components/site-interactions';

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return <>
    <noscript><style>{'@media(max-width:1080px){.mobile-nav-ready>.site-nav{display:grid!important}.mobile-menu-toggle{display:none!important}}'}</style></noscript>
    <a className="skip-link" href="#site-content">Skip to content</a>
    {children}
    <SiteInteractions />
  </>;
}
