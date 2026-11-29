// Preview-only static shell. Never caches API, credentials, evidence or signed URLs.
const CACHE='geofield-operations-shell-v3';
const PREVIEW=self.location.hostname==='preview.tugeocercas.com';
const assetsFrom=html=>[...new Set([...html.matchAll(/(?:src|href)=["'](\/assets\/[^"']+)["']/g)].map(m=>m[1]))];
async function storeDocument(cache,path){const response=await fetch(path,{cache:'reload'});if(!response.ok)throw Error('shell_unavailable');const assets=assetsFrom(await response.clone().text());if(!assets.length)throw Error('shell_unavailable');await cache.addAll(assets);await cache.put(path,response);}
self.addEventListener('install',event=>{if(!PREVIEW)return;event.waitUntil((async()=>{const cache=await caches.open(CACHE);await storeDocument(cache,'/operaciones');await storeDocument(cache,'/forms-offline.html');})());});
// Keep old static caches while existing tabs may still reference their hashed assets.
// Only an explicit preparation request skips waiting; activation never reloads a page.
self.addEventListener('activate',event=>{if(PREVIEW)event.waitUntil(self.clients.claim());});
self.addEventListener('message',event=>{if(!PREVIEW)return;
 if(event.data?.type==='GEOFIELD_ACTIVATE_FORMS_SHELL')event.waitUntil(self.skipWaiting());
 if(event.data?.type==='GEOFIELD_CHECK_FORMS_SHELL')event.waitUntil((async()=>{const cache=await caches.open(CACHE),doc=await cache.match('/forms-offline.html');let ready=false;if(doc){const assets=assetsFrom(await doc.clone().text());ready=assets.length>0&&(await Promise.all(assets.map(path=>cache.match(path)))).every(Boolean);}event.ports?.[0]?.postMessage({protocol:'forms-shell-1',cache:CACHE,ready});})());
});
function unavailable(){return new Response('<!doctype html><html lang="es"><meta name="viewport" content="width=device-width"><title>GeoField</title><h1>GeoField</h1><p>Conéctate y prepara la captura sin conexión. Los registros locales se conservan.</p><a href="/formularios">Formularios</a></html>',{status:503,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}});}
self.addEventListener('fetch',event=>{
 const r=event.request,u=new URL(r.url);if(!PREVIEW||r.method!=='GET'||u.origin!==self.location.origin||u.pathname.startsWith('/api/')||r.headers.has('authorization'))return;
 if(r.mode==='navigate'&&u.pathname==='/forms-offline.html'){event.respondWith(fetch(r).then(async response=>{if(response.ok){const cache=await caches.open(CACHE);await cache.put('/forms-offline.html',response.clone());}return response;}).catch(async()=>await(await caches.open(CACHE)).match('/forms-offline.html')||unavailable()));return;}
 if(r.mode==='navigate'&&['/operaciones','/tracker-gps'].includes(u.pathname)){event.respondWith(fetch(r).catch(()=>caches.match('/operaciones')));return;}
 if(u.pathname.startsWith('/assets/')&&['script','style','font'].includes(r.destination)){event.respondWith(caches.open(CACHE).then(async cache=>{const saved=await caches.match(r);if(saved)return saved;const fresh=await fetch(r);if(fresh.ok)await cache.put(r,fresh.clone());return fresh;}));}
});
