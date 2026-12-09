import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';

const origin = 'https://sodapeak-gummies.us';
const session = 'sodapeak-4bd35899646e';
const browserBin = process.env.AGENT_BROWSER_BIN || (process.platform === 'win32' ? [join(dirname(process.execPath), 'node_modules/agent-browser/bin/agent-browser-win32-x64.exe'), 'C:/nvm4w/nodejs/node_modules/agent-browser/bin/agent-browser-win32-x64.exe'].find(existsSync) : 'agent-browser');
const pages = ['/', '/ingredients', '/benefits', '/reviews', '/contact', '/terms', '/privacy', '/cookie', '/disclaimer', '/about/editorial-research-team'];
const browser = (args) => {
  const result = execFileSync(browserBin, ['--session', session, ...args], { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024, timeout: 60000 });
  return result;
};
const evaluate = (script) => JSON.parse(browser(['eval', '-b', Buffer.from(script).toString('base64'), '--json'])).data.result;
const download = (url, path) => {
  mkdirSync(join(path, '..'), { recursive: true });
  execFileSync('curl.exe', ['-f', '-L', '--retry', '2', '--max-time', '40', '-sS', url, '-o', path], { timeout: 130000 });
};
const result = { pages: [], content: [], media: [], capturedAt: new Date().toISOString() };
const records = new Map();
const assets = new Map();
const css = new Set();

for (const path of pages) {
  browser(['open', origin + path]);
  const data = evaluate(`(() => {
    const root = document.body.cloneNode(true);
    root.querySelectorAll('script,style,next-route-announcer,#liveNotify,[data-nextjs-scroll-focus-boundary]').forEach(e => e.remove());
    root.querySelectorAll('.reveal').forEach(e => e.classList.add('visible'));
    root.querySelectorAll('.pricing-grid').forEach(grid => grid.querySelectorAll('.price-card').forEach((card,index) => {
      const quantity=[2,6,3][index] || index;
      for(const [selector,field] of Object.entries({'.price-tier-header':'header','.price-qty-header':'quantity','.price-qty-sub':'supply','.price-now-big':'price','.price-compare':'total','.price-savings-badge':'savings','.price-benefits':'benefits'})) {
        const el=card.querySelector(selector); if(el) el.setAttribute('data-studio-path','packages.'+quantity+'.'+field);
      }
    }));
    root.querySelectorAll('.reviews-grid .review').forEach((card,index) => {
      for(const [selector,field] of Object.entries({'.review-name':'name','.review-location':'location','.review-stars':'stars','.review-text':'text'})) {
        const el=card.querySelector(selector); if(el) el.setAttribute('data-studio-path','testimonials.'+index+'.'+field);
      }
    });
    const fields = [];
    root.querySelectorAll('[data-studio-path]').forEach(e => {
      if (e.querySelector('[data-studio-path]') || ['IMG','INPUT'].includes(e.tagName)) return;
      const key = e.getAttribute('data-studio-path');
      fields.push({ key, value: e.innerHTML, type: 'html' });
      e.innerHTML = '{{field:' + key + '}}';
    });
    const images = [];
    root.querySelectorAll('img').forEach(e => {
      images.push({src:e.getAttribute('src'),alt:e.getAttribute('alt') || ''});
      e.removeAttribute('srcset');
    });
    root.querySelectorAll('a[href]').forEach(e => {
      let href=e.getAttribute('href');
      if(href.startsWith('${origin}')) href=href.slice('${origin}'.length) || '/';
      if(href.includes('mwebscout.com')) href='{{field:site.orderUrl}}';
      e.setAttribute('href',href);
    });
    root.querySelectorAll('*').forEach((e, index) => e.setAttribute('data-cms-node', 'node-' + index));
    root.querySelectorAll('*').forEach(e => Array.from(e.attributes).forEach(a => {
      if(a.name.startsWith('on')) e.removeAttribute(a.name);
    }));
    return {
      title:document.title,
      description:document.querySelector('meta[name="description"]')?.content || '',
      html:root.innerHTML,
      fields,images,
      css:Array.from(document.querySelectorAll('link[rel="stylesheet"]')).map(e=>e.href),
      fonts:Array.from(new Set(Array.from(document.querySelectorAll('body,h1,h2,button')).map(e=>getComputedStyle(e).fontFamily)))
    };
  })()`);
  if (!data.html || !data.title || !data.html.includes('site-footer')) throw new Error(`Incomplete page ${path}`);
  for (const url of data.css.filter(u => u.startsWith(origin))) css.add(url);
  for (const field of data.fields) {
    const segments = field.key.split('.');
    const group = segments.length > 2 && /^\d+$/.test(segments[1]) ? segments.slice(0, 2).join('.') : segments[0];
    if (!records.has(group)) records.set(group, { id: group, category: segments[0], label: group, fields: {}, position: records.size });
    if (!records.get(group).fields[field.key]) records.get(group).fields[field.key] = { label: segments.slice(group.split('.').length).join('.') || field.key, type: field.type, value: field.value };
  }
  for (const image of data.images) {
    if (!image.src || image.src.startsWith('data:')) continue;
    const full = new URL(image.src, origin);
    if (full.origin !== origin) throw new Error(`Unexpected image host ${full.host}`);
    if (!assets.has(full.pathname)) assets.set(full.pathname, { id: `source-${assets.size}`, path: full.pathname, alt: image.alt, type: full.pathname.endsWith('.svg') ? 'image/svg+xml' : 'image/webp' });
    const asset = assets.get(full.pathname);
    data.html = data.html.split('src="' + image.src + '"').join('src="{{field:assets.' + asset.id + '}}"');
  }
  data.html = data.html.replace(/href="\/#how-it-works"/g, 'href="/#how"');
  result.pages.push({ id: path === '/' ? 'home' : path.slice(1).replaceAll('/', '-'), path, title: data.title, description: data.description, html: data.html, position: result.pages.length });
  console.log(`Captured ${path} (${data.html.length} characters, ${data.fields.length} fields)`);
}

if (!records.has('site')) records.set('site', { id: 'site', category: 'site', label: '站点设置', fields: {}, position: 0 });
Object.assign(records.get('site').fields, {
  'site.orderUrl': { label: '购买链接', type: 'url', value: 'https://mwebscout.com/13595/658/2/?&subid=HMJaius' },
  'site.supportEmail': { label: '支持邮箱', type: 'text', value: 'support@sodapeak-gummies.us' },
  'site.domain': { label: '站点域名', type: 'text', value: 'Soda Peak Gummies' }
});
const assetRecord = { id: 'assets', category: 'assets', label: '页面图片', fields: {}, position: records.size };
for (const asset of assets.values()) {
  const target = join('public', asset.path);
  if (!existsSync(target)) download(origin + asset.path, target);
  assetRecord.fields['assets.' + asset.id] = { label: asset.alt || asset.path.split('/').pop(), type: 'image', value: asset.path };
  result.media.push({ id: asset.id, name: asset.path.split('/').pop(), alt: asset.alt, public_path: asset.path, private_path: null, mime_type: asset.type, size: 0 });
}
records.set('assets', assetRecord);
result.content = Array.from(records.values());
mkdirSync('src/data', { recursive: true });
writeFileSync('src/data/initial-site.json', JSON.stringify(result, null, 2));
let styles = '';
let index = 0;
for (const url of css) {
  const target = `public/reference-${index++}.css`;
  download(url, target);
  styles += `@import url('/${target.replace('public/', '')}');\n`;
}
writeFileSync('public/reference.css', styles);
if (!existsSync('public/favicon.ico')) download(origin + '/favicon.ico', 'public/favicon.ico');
console.log(`Saved ${result.pages.length} pages, ${result.content.length} content groups, ${assets.size} assets, ${css.size} stylesheets.`);
