import { createClient } from '@supabase/supabase-js';
import { readFileSync, writeFileSync, statSync } from 'node:fs';
import { basename, join } from 'node:path';
import { tmpdir } from 'node:os';

const id = 'spk-pv-bk-vsl1-l9-cl1';
const assets = JSON.parse(readFileSync('src/data/vsl-assets.json','utf8'));
const initialPath = 'src/data/initial-site.json';
const initial = JSON.parse(readFileSync(initialPath,'utf8'));
const fields = {};
const text = (key,label,value,type='text') => {
  fields[`vsl.${key}`]={label,type,value};
  return `<span data-studio-path="vsl.${key}">{{field:vsl.${key}}}</span>`;
};
const media=[];
for(const key of ['two','six','three','cards','cardsDark','guarantee','gmp','fda','usa','gmo','poster']) {
  const name=basename(new URL(assets[key]).pathname);
  const type=name.endsWith('.png')?'image/png':name.endsWith('.jpg')?'image/jpeg':'image/webp';
  media.push({id:`vsl-${key}`,name,alt:key==='poster'?'SodaPeak video presentation':key==='two'?'SodaPeak two-bottle package':key==='six'?'SodaPeak six-bottle package':key==='three'?'SodaPeak three-bottle package':`SodaPeak ${key}`,mime_type:type,size:statSync(join('.vsl-cache','images',name)).size,public_path:assets[key],private_path:null});
  fields[`vsl.image.${key}`]={label:`图片 · ${key}`,type:'image',value:`media:vsl-${key}`};
}
fields['vsl.video']={label:'视频地址（本站 Storage HLS）',type:'url',value:assets.video};
const image=(key,alt,cls,width,height)=>`<img src="{{field:vsl.image.${key}}}" alt="${alt}" class="${cls}" width="${width}" height="${height}" loading="lazy" />`;
const cart='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 3h2l2.4 12h11.2L21 6H6M9 20h.01M18 20h.01" /></svg>';
const buy=(label,extra='')=>`<a class="vsl-buy" href="{{field:site.orderUrl}}" target="_blank" rel="sponsored nofollow noopener noreferrer" ${extra}>${cart}${label}</a>`;
const packageHtml=(quantity,key,label,price,total,oldTotal,savings,featured=false)=>`<article class="vsl-package${featured?' featured':''}">
  <div class="vsl-package-label">${text(`package.${key}.label`,`${quantity} 瓶 · 套餐标签`,label)}</div>
  <div class="vsl-package-body"><h3>${text(`package.${key}.quantity`,`${quantity} 瓶 · 标题`,`${quantity} BOTTLES`)}</h3>
  <p class="vsl-supply">${text(`package.${key}.supply`,`${quantity} 瓶 · 供应天数`,`${quantity*30} Day Supply`)}</p>
  ${image(key,`SodaPeak ${quantity}-bottle package`,'vsl-product-image',1200,1200)}
  <div class="vsl-price"><span class="vsl-dollar">$</span><strong>${text(`package.${key}.price`,`${quantity} 瓶 · 单瓶价格`,price)}</strong><span class="vsl-per">Per<br />Bottle</span></div>
  <ul><li>${text(`package.${key}.savings`,`${quantity} 瓶 · 优惠金额`,`YOU SAVE $${savings}`)}</li>${featured?'<li>BIGGEST DISCOUNT</li>':''}<li>60 DAYS GUARANTEE</li></ul>
  ${buy(text(`package.${key}.button`,`${quantity} 瓶 · 按钮文字`,'BUY NOW!'))}
  <p class="vsl-total">TOTAL: <del>$${oldTotal}</del> ${text(`package.${key}.total`,`${quantity} 瓶 · 总价`,`$${total}`)}</p>
  <p class="vsl-shipping">${text(`package.${key}.shipping`,`${quantity} 瓶 · 运费`,quantity===2?'+ $9.99 SHIPPING':'+ FREE SHIPPING')}</p>
  ${image(featured?'cardsDark':'cards','Accepted payment methods','vsl-cards',391,58)}</div></article>`;

let html=`<div class="vsl-page">
  <div class="vsl-alert">${text('notice','顶部提示','Attention: Watch the complete SodaPeak presentation below.')}</div>
  <section class="vsl-presentation"><h1>${text('headline','视频标题','<span>The Horse Soda Trick</span>Discovery Behind 3.4<br />Inches in 9 Days','html')}</h1>
  <div class="vsl-player"><video class="vsl-video" controls playsinline preload="metadata" poster="{{field:vsl.image.poster}}" width="404" height="720" aria-label="SodaPeak product presentation"><source src="{{field:vsl.video}}" type="application/vnd.apple.mpegurl" /></video><p class="vsl-video-status" role="status" hidden></p><button class="vsl-video-retry" type="button" hidden>Retry video</button></div>
  <p class="vsl-watch-note">${text('watchNote','视频下方说明','Watch the presentation, then choose the package that suits you.')}</p>
  ${buy(text('heroButton','视频下方购买按钮','GET SODAPEAK NOW'))}</section>
  <section class="vsl-offers" id="vsl-packages"><h2>${text('packagesTitle','套餐区标题','STEP 1: SELECT YOUR DISCOUNT PACKAGE')}</h2><div class="vsl-packages">
  ${packageHtml(2,'two','Basic Offer','79','158','358','200')}
  ${packageHtml(6,'six','BEST OFFER!','49','294','1074','780',true)}
  ${packageHtml(3,'three','Most Popular','69','207','537','330')}
  </div></section>
  <section class="vsl-guarantee">${image('guarantee','60-day money-back guarantee','vsl-guarantee-badge',250,250)}
  <h2>${text('guaranteeTitle','保证区标题','100% Satisfaction Guaranteed<br />60-Days Money Back Guarantee','html')}</h2>
  <p>${text('guaranteeIntro','保证区说明','Our supplements are backed by a 60-day money-back guarantee from the date of purchase. If, after at least 30 days of use, you are not completely satisfied with your results, the product, or your overall experience, simply contact us at')}</p>
  <p><a href="mailto:{{field:site.supportEmail}}">{{field:site.supportEmail}}</a></p>
  <p>${text('guaranteeSupport','支持说明','We’ll be ready to offer you all the guidance and support you need. Order your kit today and contact the support team if you need help with your purchase.')}</p>
  <div class="vsl-certifications">${image('gmp','Good Manufacturing Practice','',319,319)}${image('fda','FDA registered manufacturing facility','',319,319)}${image('usa','Made in the USA','',319,319)}${image('gmo','Non-GMO','',319,319)}</div></section>
  <footer class="site-footer vsl-footer"><nav aria-label="Footer navigation"><a href="/">Home</a><a href="/contact">Contact</a><a href="/terms">Terms</a><a href="/privacy">Privacy</a><a href="/disclaimer">Disclaimer</a></nav>
  <p>Contact: <a href="mailto:{{field:site.supportEmail}}">{{field:site.supportEmail}}</a></p>
  <p>This page contains affiliate links. We may earn a commission when you purchase through these links. Orders and payments are handled by the retailer.</p>
  <p>Individual results vary. These statements have not been evaluated by the FDA. This product is not intended to diagnose, treat, cure, or prevent any disease.</p>
  <p>© SodaPeak. All rights reserved.</p></footer></div>`;
let node=0;
html=html.replace(/<([a-z][a-z0-9-]*)(\s|>)/gi,(_tag,name,end)=>`<${name} data-cms-node="vsl-${node++}"${end}`);
const page={id,path:`/${id}`,title:'SodaPeak Video Presentation & Discount Packages',description:'Watch the SodaPeak presentation, compare bottle packages and contact our support team.',html,position:10};
const record={id:'vsl',category:'vsl',label:'视频推广落地页',fields,position:38};

if(process.argv.includes('--publish')) {
  const client=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{db:{schema:'sodapeak'},auth:{persistSession:false}});
  const current=await client.from('site_state').select('*').eq('id','published').single();
  if(current.error) throw current.error;
  if(current.data.payload.pages.some(p=>p.id===id)) throw new Error('Page already published; edit it through the admin.');
  writeFileSync(join(tmpdir(),`sodapeak-before-vsl-${Date.now()}.json`),JSON.stringify(current.data),{mode:0o600});
  for(const [table,rows] of [['pages',[page]],['content',[record]],['media',media]]) {
    const result=await client.from(table).insert(rows);
    if(result.error) throw result.error;
  }
  const payload=structuredClone(current.data.payload);
  payload.pages.push(page);payload.content.push(record);payload.media.push(...media.map(({private_path,...asset})=>asset));
  const revision=current.data.revision+1;
  const publish=await client.from('site_state').update({payload,revision,published_at:new Date().toISOString()}).eq('id','published').eq('revision',current.data.revision).select('revision');
  if(publish.error || publish.data.length!==1) throw publish.error || new Error('Published revision changed concurrently');
  const history=await client.from('releases').insert({revision,payload});
  if(history.error) throw history.error;
  console.log(`Published VSL page in v${revision}.`);
}
initial.pages=initial.pages.filter(p=>p.id!==id).concat(page);
initial.content=initial.content.filter(r=>r.id!=='vsl').concat(record);
initial.media=initial.media.filter(asset=>!asset.id.startsWith('vsl-')).concat(media);
writeFileSync(initialPath,JSON.stringify(initial,null,2)+'\n');
console.log(`Prepared ${page.path}, ${Object.keys(fields).length} editable fields and ${media.length} media records.`);
