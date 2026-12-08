const CACHE='statpaglu-shell-v10';
const SHELL=['/','/styles.css?v=desktop10','/app.js?v=desktop10','/ui-enhancements.js?v=desktop10','/quote.js','/ayaka-snowflake.svg','/manifest.webmanifest'];
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(SHELL.map(path=>new Request(path,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('statpaglu-shell-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{const req=event.request,url=new URL(req.url);if(req.method!=='GET'||url.origin!==self.location.origin||url.pathname.startsWith('/api/'))return;
if(req.mode!=='navigate'&&!SHELL.includes(url.pathname+url.search))return;
event.respondWith(fetch(req,{cache:'no-cache'}).then(res=>{if(res.ok){const copy=res.clone();event.waitUntil(caches.open(CACHE).then(c=>c.put(req.mode==='navigate'?'/':req,copy)));}return res;}).catch(async()=>{const cached=await caches.match(req.mode==='navigate'?'/':req);return cached||Response.error();}));});