'use client';
export default function ErrorPage({ reset }: { reset: () => void }) {
  return <main style={{ maxWidth: 640, margin: '120px auto', padding: 24, fontFamily: 'Arial, sans-serif' }}>
    <h1>This page is temporarily unavailable.</h1><p>Please try again in a moment.</p><button onClick={reset}>Try again</button><p><a href="/">Back to homepage</a></p>
  </main>;
}
