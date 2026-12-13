import fonts from '@/data/font-assets.json';

export function PageStyles({ video }: { video: boolean }) {
  return <>
    {!video && <>
      {fonts.filter(font => (font.family === 'IBM Plex Sans' && font.weight === 400) || (font.family === 'Space Grotesk' && font.weight === 700)).map(font => <link key={font.url} rel="preload" as="font" href={font.url} type="font/woff2" crossOrigin="anonymous" />)}
      <link rel="stylesheet" href="/fonts.css" />
      <link rel="stylesheet" href="/reference-0.css" />
    </>}
    <link rel="stylesheet" href="/replica.css" />
    {video && <link rel="stylesheet" href="/vsl.css" />}
  </>;
}
