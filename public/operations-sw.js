// Preview-only application shell. Never caches API, credentials, evidence or signed URLs.
const CACHE='geofield-operations-shell-v1';
self.addEventListener('install',event=>{if(self.location.hostname!=='preview.tugeocercas.com')return;event.waitUntil(caches.open(CACHE).then(async cache=>{const response=await fetch('/operaciones');if(!response.ok)throw Error('shell_unavailable');const html=await response.clone().text();const assets=[...html.matchAll(/(?:src|href)=["'](\/assets\/[^"']+)["']/g)].map(m=>m[1]);await cache.addAll(assets);await cache.put('/operaciones',response);}));});
self.addEventListener('activate',event=>{event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('geofield-operations-shell-')&&k!==CACHE).map(k=>caches.delete(k)))));});
self.addEventListener('fetch',event=>{
 const r=event.request,u=new URL(r.url);if(self.location.hostname!=='preview.tugeocercas.com'||r.method!=='GET'||u.origin!==self.location.origin||u.pathname.startsWith('/api/')||r.headers.has('authorization'))return;
 if(r.mode==='navigate'&&['/operaciones','/tracker-gps'].includes(u.pathname)){event.respondWith(fetch(r).catch(()=>caches.match('/operaciones')));return;}
 if(u.pathname.startsWith('/assets/')&&['script','style','font'].includes(r.destination)){event.respondWith(caches.open(CACHE).then(async cache=>{const saved=await cache.match(r);if(saved)return saved;const fresh=await fetch(r);if(fresh.ok)await cache.put(r,fresh.clone());return fresh;}));}
});
