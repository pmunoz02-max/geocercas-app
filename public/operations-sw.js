// Preview-only static shell. Never caches API, credentials, evidence or signed URLs.
const CACHE='geofield-operations-shell-v4';
const PREVIEW=self.location.hostname==='preview.tugeocercas.com';
// Reject SPA fallback HTML stored under a hashed static asset URL.
function validAsset(path,response){
 if(!response?.ok||response.redirected)return false;
 const type=(response.headers.get('Content-Type')||'').split(';')[0].trim().toLowerCase();
 if(path.endsWith('.js'))return ['application/javascript','text/javascript','application/ecmascript','text/ecmascript'].includes(type);
 if(path.endsWith('.css'))return type==='text/css';
 return type!=='text/html'&&type!=='';
}
const assetsFrom=html=>[...new Set([...html.matchAll(/(?:src|href)=["'](\/assets\/[^"']+)["']/g)].map(m=>m[1]))];
async function warmAssets(cache,assets){
 // Publish the document only after its complete dependency set has been stored.
 // Consume each response before downloading the next static dependency.
 for(const path of assets){const response=await fetch(path,{cache:'reload',credentials:'omit'});if(!validAsset(path,response)||response.url&&response.url!==new URL(path,self.location.origin).href)throw Error('shell_unavailable');await cache.put(path,response);}
}
async function storeDocument(cache,path){const response=await fetch(path,{cache:'reload'});if(!response.ok)throw Error('shell_unavailable');const assets=assetsFrom(await response.clone().text());if(!assets.length)throw Error('shell_unavailable');await warmAssets(cache,assets);await cache.put(path,response);}
const INCIDENT_DOC='/incident-responses-offline.html',INCIDENT_ASSETS='/incident-responses-offline-assets.json';
function manifestAssets(v){if(v?.protocol!=='incident-assets-1'||!Array.isArray(v.assets)||!v.assets.length||v.assets.length>100||v.assets.some(p=>typeof p!=='string'||!/^\/assets\/[a-zA-Z0-9_.-]+\.(?:js|css|woff2?)$/.test(p)))throw Error('shell_unavailable');return [...new Set(v.assets)];}
async function storeIncidentDocument(cache){
 const [doc,manifest]=await Promise.all([fetch(INCIDENT_DOC,{cache:'reload'}),fetch(INCIDENT_ASSETS,{cache:'reload'})]);if(!doc.ok||!manifest.ok)throw Error('shell_unavailable');
 const assets=manifestAssets(await manifest.clone().json()),direct=assetsFrom(await doc.clone().text());if(!direct.length||direct.some(p=>!assets.includes(p)))throw Error('shell_unavailable');
 await warmAssets(cache,assets);await cache.put(INCIDENT_ASSETS,manifest);await cache.put(INCIDENT_DOC,doc);
}
async function incidentReady(cache){const [doc,manifest]=await Promise.all([cache.match(INCIDENT_DOC),cache.match(INCIDENT_ASSETS)]);if(!doc||!manifest)return false;try{const assets=manifestAssets(await manifest.json()),direct=assetsFrom(await doc.text());return direct.length>0&&direct.every(p=>assets.includes(p))&&(await Promise.all(assets.map(p=>cache.match(p)))).every(Boolean);}catch{return false;}}
const SHIFT_DOC='/shift-captures-offline.html',SHIFT_ASSETS='/shift-captures-offline-assets.json';
function shiftAssets(v){if(v?.protocol!=='shift-capture-assets-1'||!Array.isArray(v.assets)||!v.assets.length||v.assets.length>100||v.assets.some(p=>typeof p!=='string'||!/^\/assets\/[a-zA-Z0-9_.-]+\.(?:js|css|woff2?)$/.test(p)))throw Error('shell_unavailable');return [...new Set(v.assets)];}
async function storeShiftDocument(cache){
 const [doc,manifest]=await Promise.all([fetch(SHIFT_DOC,{cache:'reload'}),fetch(SHIFT_ASSETS,{cache:'reload'})]);if(!doc.ok||!manifest.ok)throw Error('shell_unavailable');
 const assets=shiftAssets(await manifest.clone().json()),direct=assetsFrom(await doc.clone().text());if(!direct.length||direct.some(p=>!assets.includes(p)))throw Error('shell_unavailable');
 await warmAssets(cache,assets);await cache.put(SHIFT_ASSETS,manifest);await cache.put(SHIFT_DOC,doc);
}
async function shiftReady(cache){try{const [doc,manifest]=await Promise.all([cache.match(SHIFT_DOC),cache.match(SHIFT_ASSETS)]);if(!doc||!manifest)return false;const assets=shiftAssets(await manifest.json()),direct=assetsFrom(await doc.text());return direct.length>0&&direct.every(p=>assets.includes(p))&&(await Promise.all(assets.map(async p=>validAsset(p,await cache.match(p))))).every(Boolean);}catch{return false;}}
self.addEventListener('install',event=>{if(!PREVIEW)return;event.waitUntil((async()=>{const cache=await caches.open(CACHE);await storeDocument(cache,'/operaciones');await storeDocument(cache,'/forms-offline.html');await storeIncidentDocument(cache);await storeShiftDocument(cache);})());});
// Keep old static caches while existing tabs may still reference their hashed assets.
// Only an explicit preparation request skips waiting; activation never reloads a page.
self.addEventListener('activate',event=>{if(PREVIEW)event.waitUntil(self.clients.claim());});
self.addEventListener('message',event=>{if(!PREVIEW)return;
 if(['GEOFIELD_CHECK_SHIFT_CAPTURE_SHELL','GEOFIELD_PREPARE_SHIFT_CAPTURE_SHELL'].includes(event.data?.type))event.waitUntil((async()=>{try{const cache=await caches.open(CACHE);if(event.data.type==='GEOFIELD_PREPARE_SHIFT_CAPTURE_SHELL')await storeShiftDocument(cache);event.ports?.[0]?.postMessage({protocol:'shift-capture-shell-1',cache:CACHE,ready:await shiftReady(cache)});}catch{event.ports?.[0]?.postMessage({protocol:'shift-capture-shell-1',cache:CACHE,ready:false});}})());
 if(event.data?.type==='GEOFIELD_ACTIVATE_FORMS_SHELL')event.waitUntil(self.skipWaiting());
 if(event.data?.type==='GEOFIELD_CHECK_FORMS_SHELL')event.waitUntil((async()=>{const cache=await caches.open(CACHE),doc=await cache.match('/forms-offline.html');let ready=false;if(doc){const assets=assetsFrom(await doc.clone().text());ready=assets.length>0&&(await Promise.all(assets.map(path=>cache.match(path)))).every(Boolean);}event.ports?.[0]?.postMessage({protocol:'forms-shell-1',cache:CACHE,ready});})());
 if(['GEOFIELD_CHECK_INCIDENT_SHELL','GEOFIELD_PREPARE_INCIDENT_SHELL'].includes(event.data?.type))event.waitUntil((async()=>{try{const cache=await caches.open(CACHE);if(event.data.type==='GEOFIELD_PREPARE_INCIDENT_SHELL')await storeIncidentDocument(cache);event.ports?.[0]?.postMessage({protocol:'incident-shell-1',cache:CACHE,ready:await incidentReady(cache)});}catch{event.ports?.[0]?.postMessage({protocol:'incident-shell-1',cache:CACHE,ready:false});}})());
});
function unavailable(){return new Response('<!doctype html><html lang="es"><meta name="viewport" content="width=device-width"><title>GeoField</title><h1>GeoField</h1><p>Conéctate y prepara la captura sin conexión. Los registros locales se conservan.</p><a href="/formularios">Formularios</a></html>',{status:503,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}});}
self.addEventListener('fetch',event=>{
 const r=event.request,u=new URL(r.url);if(!PREVIEW||r.method!=='GET'||u.origin!==self.location.origin||u.pathname.startsWith('/api/')||r.headers.has('authorization'))return;
 if(r.mode==='navigate'&&u.pathname===SHIFT_DOC){event.respondWith((async()=>await(await caches.open(CACHE)).match(SHIFT_DOC)||fetch(r).catch(()=>unavailable()))());return;}
 if(r.mode==='navigate'&&u.pathname===INCIDENT_DOC){event.respondWith((async()=>await(await caches.open(CACHE)).match(INCIDENT_DOC)||fetch(r).catch(()=>unavailable()))());return;}
 if(r.mode==='navigate'&&u.pathname==='/forms-offline.html'){event.respondWith(fetch(r).then(async response=>{if(response.ok){const cache=await caches.open(CACHE);await cache.put('/forms-offline.html',response.clone());}return response;}).catch(async()=>await(await caches.open(CACHE)).match('/forms-offline.html')||unavailable()));return;}
 if(r.mode==='navigate'&&['/operaciones','/tracker-gps'].includes(u.pathname)){event.respondWith(fetch(r).catch(()=>caches.match('/operaciones')));return;}
 if(u.pathname.startsWith('/assets/')&&['script','style','font'].includes(r.destination)){event.respondWith(caches.open(CACHE).then(async cache=>{const saved=await cache.match(r)||await caches.match(r);if(saved&&validAsset(u.pathname,saved))return saved;const fresh=await fetch(r,{cache:'reload'});if(!validAsset(u.pathname,fresh))return new Response('Static asset unavailable; reconnect and reload.',{status:503,headers:{'Content-Type':'text/plain','Cache-Control':'no-store'}});await cache.put(r,fresh.clone());return fresh;}));}
});
