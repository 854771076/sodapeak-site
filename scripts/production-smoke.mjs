import assert from 'node:assert/strict';
import { spawn, execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { setTimeout as delay } from 'node:timers/promises';

const run = promisify(execFile);
const origin = process.env.SMOKE_BASE_URL || 'http://127.0.0.1:3100';
const paths = ['/', '/ingredients', '/benefits', '/reviews', '/contact', '/terms', '/privacy', '/cookie', '/disclaimer', '/about/editorial-research-team', '/spk-pv-bk-vsl1-l9-cl1'];
let server;
let output = '';

async function request(path, follow = true) {
  const args = ['-sS', '--max-time', '30', ...(follow ? ['-L'] : []), ...(process.env.SMOKE_PROXY ? ['--proxy', process.env.SMOKE_PROXY] : []), '-w', '\n%{http_code}', origin + path];
  const { stdout } = await run(process.platform === 'win32' ? 'curl.exe' : 'curl', args, { maxBuffer: 3 * 1024 * 1024, timeout: 35000 });
  const split = stdout.lastIndexOf('\n');
  return { status: Number(stdout.slice(split + 1)), html: stdout.slice(0, split) };
}

try {
  if (!process.env.SMOKE_BASE_URL) {
    // Vercel can disable native require(ESM). Exercise the built SSR output
    // with that compatibility constraint, rather than the dev bundler.
    server = spawn(process.execPath, ['--no-experimental-require-module', 'node_modules/next/dist/bin/next', 'start', '--hostname', '127.0.0.1', '--port', '3100'], { stdio: ['ignore', 'pipe', 'pipe'] });
    server.stdout.on('data', bytes => { output += bytes; });
    server.stderr.on('data', bytes => { output += bytes; });
    server.on('error', error => { output += error.message; });
    let ready = false;
    for (let attempt = 0; attempt < 100; attempt++) {
      try { await request('/'); ready = true; break; } catch { await delay(200); }
      if (server.exitCode !== null) break;
    }
    assert.ok(ready, 'Production server did not start');
  }
  for (const path of paths) {
    const { status, html } = await request(path);
    assert.equal(status, 200, `${path}: expected HTTP 200, got ${status}`);
    assert.ok(!html.includes('A server error occurred'), `${path}: server error boundary rendered`);
    assert.match(html, /<h1[\s>]/, `${path}: page heading missing`);
    assert.match(html, /site-footer/, `${path}: page content missing`);
    console.log(`PASS ${path}: HTTP 200 and rendered page content`);
  }
  const login = await request('/admin/login');
  assert.equal(login.status, 200);
  assert.match(login.html, /登录管理后台/);
  const missing = await request('/smoke-page-does-not-exist');
  assert.equal(missing.status, 404);
  console.log('PASS administrator login and 404');
} catch (error) {
  console.error(error.message);
  const moduleFailure = output.split(/\r?\n/).find(line => /ERR_REQUIRE_ESM|Failed to load external module/.test(line));
  if (moduleFailure) console.error(moduleFailure);
  process.exitCode = 1;
} finally {
  server?.kill();
}
