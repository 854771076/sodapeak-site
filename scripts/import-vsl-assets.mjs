import { createClient } from '@supabase/supabase-js';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdirSync, readFileSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';

const run = promisify(execFile);
const source = 'https://sodapeak.com/spk-pv-bk-vsl1-l9-cl1/';
const videoSource = 'https://cdn.converteai.net/e451b1fd-5061-402e-b7d3-3c5addf178dd/6ae3173a217265d6b6178bd1/';
const prefix = 'site/vsl/20261209';
const cache = '.vsl-cache';
const bucket = process.env.NEXT_PUBLIC_STORAGE_PUBLIC_BUCKET || 'sodapeak-public';
const client = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {auth:{persistSession:false}});
mkdirSync(cache,{recursive:true});
const journalPath = join(cache,'uploaded.json');
const uploaded = new Set(existsSync(journalPath) ? JSON.parse(readFileSync(journalPath,'utf8')) : []);
const publicUrl = path => client.storage.from(bucket).getPublicUrl(`${prefix}/${path}`).data.publicUrl;
const {data: settings,error: bucketError} = await client.storage.getBucket(bucket);
if(bucketError) throw bucketError;
const {error: settingsError} = await client.storage.updateBucket(bucket,{
  public: settings.public, fileSizeLimit:settings.file_size_limit,
  allowedMimeTypes:[...new Set([...(settings.allowed_mime_types || []),'video/mp2t','application/vnd.apple.mpegurl','font/woff2'])],
});
if(settingsError) throw settingsError;

async function retry(action) {
  for(let attempt=0;;attempt++) {
    try { return await action(); }
    catch(error) { if(attempt===2) throw error; await new Promise(resolve=>setTimeout(resolve,1000*(attempt+1))); }
  }
}
async function download(url,path) {
  const local=join(cache,path);
  if(existsSync(local) && statSync(local).size>0) return local;
  mkdirSync(dirname(local),{recursive:true});
  await retry(()=>run('curl.exe',['-f','-L','--max-time','60','--retry','1','-sS',...(process.env.ASSET_PROXY ? ['--proxy',process.env.ASSET_PROXY] : []),url,'-o',local],{timeout:130000,maxBuffer:1024*1024}));
  return local;
}
async function upload(path,type) {
  if(uploaded.has(path)) return;
  const bytes=readFileSync(join(cache,path));
  if(!bytes.length || bytes.length>10485760) throw new Error(`Invalid object size: ${path}`);
  await retry(async()=>{
    const {error}=await client.storage.from(bucket).upload(`${prefix}/${path}`,bytes,{contentType:type,cacheControl:'31536000',upsert:false});
    if(error && !error.message.toLowerCase().includes('already exists') && error.statusCode!=='409') throw error;
  });
  uploaded.add(path);
  writeFileSync(journalPath,JSON.stringify([...uploaded]));
}
async function asset(name,sourcePath,type) {
  await download(new URL(sourcePath,source).href,name);
  await upload(name,type);
  return publicUrl(name);
}
const files={
  two:'1_sodapeak-2-frascos.png.webp',six:'17_sodapeak-6-frascos.png.webp',three:'22_sodapeak-3-frascos.png.webp',
  cards:'5_cards.webp',cardsDark:'12_cards-dark.webp',guarantee:'23_guarantee-badge.webp',
  gmp:'24_gmp.png',fda:'26_fda.png.webp',usa:'43_foreign.png.webp',gmo:'47_gmo.png',
};
const assets={};
for(const [id,file] of Object.entries(files)) assets[id]=await asset(`images/${file}`,`assets/${file}`,file.endsWith('.png')?'image/png':'image/webp');
assets.font=await asset('fonts/inter-latin.woff2','assets/149_inter-ucc73fwrk3iltehus_nvmrmxcp50sjia1zl7.woff2','font/woff2');
const playlist=readFileSync(await download(videoSource+'video_0.m3u8','index.m3u8'),'utf8');
if(/#EXT-X-KEY/.test(playlist)) throw new Error('Encrypted streams are not supported.');
const segments=playlist.split(/\r?\n/).filter(line=>line && !line.startsWith('#'));
if(segments.some(path=>!/^video\/720p\/segment_\d+\.ts$/.test(path))) throw new Error('Unexpected playlist URI');
let cursor=0,completed=0;
console.log(`Importing ${segments.length} video segments to ${bucket}/${prefix}`);
await Promise.all(Array.from({length:12},async()=>{
  while(cursor<segments.length) {
    const path=segments[cursor++];
    await download(new URL(path,videoSource).href,path);
    await upload(path,'video/mp2t');
    completed++;
    if(completed%50===0 || completed===segments.length) console.log(`Video segments: ${completed}/${segments.length}`);
  }
}));
await upload('index.m3u8','application/vnd.apple.mpegurl');
const poster=join(cache,'images/poster.jpg');
if(!existsSync(poster)) await run('ffmpeg',['-hide_banner','-loglevel','error','-i',join(cache,segments[0]),'-frames:v','1','-q:v','3',poster],{timeout:30000});
await upload('images/poster.jpg','image/jpeg');
assets.poster=publicUrl('images/poster.jpg');
assets.video=publicUrl('index.m3u8');
assets.segmentCount=segments.length;
assets.duration=playlist.split(/\r?\n/).filter(line=>line.startsWith('#EXTINF:')).reduce((sum,line)=>sum+Number(line.slice(8).replace(',','')),0);
writeFileSync('src/data/vsl-assets.json',JSON.stringify(assets,null,2)+'\n');
const check=await fetch(assets.video);
if(!check.ok || (await check.text()).includes('converteai.net')) throw new Error('Published playlist verification failed');
console.log(`Verified ${uploaded.size} persisted assets; video duration ${Math.round(assets.duration)} seconds.`);
