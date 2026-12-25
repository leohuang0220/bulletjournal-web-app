// 果果日記離線快取：頁面、程式、圖示先存在手機，開啟時直接用，不等網路；資料由 Firebase 自己離線同步
// ★ 每次改 index.html / money.js / cry.js 都要把 CACHE 版號加一，手機才會抓新版
const CACHE = 'guoguo-v50';
const STATIC = 'guoguo-static-1'; // 內容不會變的大檔（Firebase 套件、字型），換版時保留
const FB = ['app', 'auth', 'firestore'].map(n => `./vendor/firebase-10.12.5/firebase-${n}-compat.js`);
const CORE = ['./', './index.html', './config.js', './money.js', './cry.js', './app.webmanifest', './icons/h-icon-192.png', './icons/h-apple-touch-icon.png', './icons/face.jpg'];
self.addEventListener('install', e => {
  e.waitUntil((async () => {
    await (await caches.open(CACHE)).addAll(CORE.map(u => new Request(u, { cache: 'reload' })));
    const st = await caches.open(STATIC);
    await Promise.all(FB.map(async u => { if (!await st.match(u)) await st.add(u); }));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => /^guoguo-v\d+$/.test(k) && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
const save = (name, key, r) => { if (r && (r.ok || r.type === 'opaque')) { const c = r.clone(); caches.open(name).then(x => x.put(key, c)); } return r; };
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const sameOrigin = url.origin === location.origin;
  if (!sameOrigin && !['fonts.googleapis.com', 'fonts.gstatic.com', 'www.gstatic.com'].includes(url.hostname)) return; // Firebase / Gemini 走網路
  // 套件與字型：存過就不再下載
  if (!sameOrigin || url.pathname.includes('/vendor/')) {
    e.respondWith(caches.open(STATIC).then(c => c.match(req)).then(hit => hit || fetch(req).then(r => save(STATIC, req, r))));
    return;
  }
  // 頁面與程式：先用存好的同一版，沒有才上網
  const key = req.mode === 'navigate' ? './index.html' : req;
  e.respondWith(caches.open(CACHE).then(c => c.match(key)).then(hit => hit || fetch(req).then(r => save(CACHE, key, r))));
});

// 背景定期檢查疫苗／健檢提醒（Android Chrome 已安裝的 App；頻率由瀏覽器決定）
function ymd(t){const d=new Date(t+8*3600e3);return d.toISOString().slice(0,10)} // 台灣時間
async function checkRem(){
  const c=await caches.open('guoguo-rem'); const r=await c.match('./__rem.json'); if(!r) return;
  const {name,items}=await r.json(); const lr=await c.match('./__remlog.json'); const log=lr?await lr.json():{};
  const today=ymd(Date.now());
  for(const x of items||[]){
    const left=Math.round((Date.parse(x.date)-Date.parse(today))/864e5); const k=x.id+'@'+x.date;
    if(left<0||left>x.remind||log[k]===today) continue;
    await self.registration.showNotification(`${name}・${left===0?'今天':left===1?'明天':left+' 天後'}：${x.t}`,{body:`預約日期 ${x.date.replace(/-/g,'/')}，打開果果日記查看或標記完成。`,tag:k,icon:'icons/h-icon-192.png',badge:'icons/h-icon-192.png',data:{url:'./index.html#care'}});
    log[k]=today;
  }
  await c.put('./__remlog.json',new Response(JSON.stringify(log)));
}
self.addEventListener('periodicsync',e=>{ if(e.tag==='gg-remind') e.waitUntil(checkRem()) });
// 每日摘要推播（由 GitHub Actions 每天早上送出）
self.addEventListener('push',e=>{
  let d={}; try{ d=e.data?e.data.json():{} }catch(_){ d={body:e.data&&e.data.text()} }
  e.waitUntil(self.registration.showNotification(d.title||'果果日記',{body:d.body||'',tag:d.tag||'gg-daily',icon:'icons/h-icon-192.png',badge:'icons/h-icon-192.png',data:{url:d.url||'./index.html'}}));
});
self.addEventListener('notificationclick',e=>{
  e.notification.close(); const url=new URL((e.notification.data&&e.notification.data.url)||'./index.html#care',self.registration.scope).href;
  e.waitUntil(clients.matchAll({type:'window',includeUncontrolled:true}).then(ws=>{ for(const w of ws){ if('focus' in w){ w.navigate&&w.navigate(url).catch(()=>{}); return w.focus() } } return clients.openWindow(url) }));
});
