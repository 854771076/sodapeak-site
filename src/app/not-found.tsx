export default function NotFound() {
  return <main style={{ maxWidth: 640, margin: '120px auto', padding: 24, fontFamily: 'Arial, sans-serif', color: '#0c1e3e' }}>
    <p>404 · Page not found</p><h1>We couldn’t find that page.</h1><p>The page may have moved. You can continue from the homepage.</p>
    <a href="/" style={{ display: 'inline-block', padding: '14px 24px', color: 'white', background: '#0c1e3e', borderRadius: 8 }}>Back to homepage</a>
  </main>;
}
