// Preview only. Build injects the complete, integrity-checked static release.
const RELEASE=/* GEOFIELD_RELEASE */ null;
const PREVIEW=self.location.hostname==='preview.tugeocercas.com';
const CACHE=RELEASE?'geofield-operations-shell-v5-'+RELEASE.id:null;
const DOCS=['/index.html','/forms-offline.html','/incident-responses-offline.html','/shift-captures-offline.html'];
function validAsset(path,response){
 if(!response?.ok||response.redirected)return false;
 const type=(response.headers.get('Content-Type')||'').split(';')[0].trim().toLowerCase();
 if(path.endsWith('.js'))return ['application/javascript','text/javascript','application/ecmascript','text/ecmascript'].includes(type);
 if(path.endsWith('.css'))return type==='text/css';
 if(path.endsWith('.html'))return type==='text/html';
 if(path.endsWith('.json'))return type==='application/json';
 return type!==''&&type!=='text/html';
}
async function verified(path,response){
 if(!RELEASE?.files[path]||!validAsset(path,response)||response.url&&response.url!==new URL(path,self.location.origin).href)return false;
 const bytes=await response.clone().arrayBuffer(),hash=await crypto.subtle.digest('SHA-256',bytes);
 return Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('')===RELEASE.files[path];
}
async function stored(cache,path){const value=await cache.match(path);return await verified(path,value)?value:null;}
async function ready(cache){for(const path of Object.keys(RELEASE.files))if(!await stored(cache,path))return false;return true;}
self.addEventListener('install',event=>{if(!PREVIEW)return;event.waitUntil((async()=>{
 if(!RELEASE)throw Error('shell_build_required');
 const cache=await caches.open(CACHE);
 for(const path of Object.keys(RELEASE.files)){
  if(await stored(cache,path))continue;
  const value=await fetch(path,{cache:'reload',credentials:'omit'});
  if(!await verified(path,value))throw Error('shell_release_mismatch');
  await cache.put(path,value);
 }
 if(!await ready(cache))throw Error('shell_incomplete');
 // No skipWaiting: browser coordinates ALL tabs/TWA clients, including old code.
})());});
// No claim, reload, deletion or data-store access. Natural activation happens
// only after the previous worker's clients have all closed.
self.addEventListener('activate',()=>{});
self.addEventListener('message',event=>{
 if(!PREVIEW||!RELEASE)return;
 const protocols={GEOFIELD_CHECK_FORMS_SHELL:'forms-shell-1',GEOFIELD_CHECK_INCIDENT_SHELL:'incident-shell-1',GEOFIELD_PREPARE_INCIDENT_SHELL:'incident-shell-1',GEOFIELD_CHECK_SHIFT_CAPTURE_SHELL:'shift-capture-shell-1',GEOFIELD_PREPARE_SHIFT_CAPTURE_SHELL:'shift-capture-shell-1'};
 const protocol=protocols[event.data?.type];if(!protocol)return;
 // Legacy ACTIVATE messages are intentionally ignored, even from older tabs.
 event.waitUntil((async()=>{let complete=false;try{complete=await ready(await caches.open(CACHE));}catch{}event.ports?.[0]?.postMessage({protocol,cache:CACHE,ready:complete});})());
});
function unavailable(){return new Response('<!doctype html><html lang="es"><meta name="viewport" content="width=device-width"><title>GeoField</title><h1>GeoField</h1><p>Conéctate y prepara la captura sin conexión. Los registros locales se conservan.</p></html>',{status:503,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}});}
self.addEventListener('fetch',event=>{
 const r=event.request,u=new URL(r.url);
 if(!PREVIEW||!RELEASE||r.method!=='GET'||u.origin!==self.location.origin||u.pathname.startsWith('/api/')||r.headers.has('authorization'))return;
 if(r.mode==='navigate'){
  // A tab served by this worker stays on this document AND its exact chunks.
  // Don't intercept arbitrary files or third-party resources.
  const path=DOCS.includes(u.pathname)?u.pathname:!u.pathname.split('/').pop().includes('.')?'/index.html':null;
  if(path)event.respondWith((async()=>await stored(await caches.open(CACHE),path)||unavailable())());return;
 }
 if(u.pathname.startsWith('/assets/')&&['script','style','font'].includes(r.destination))event.respondWith((async()=>{
  if(!RELEASE.files[u.pathname])return new Response('Release asset unavailable',{status:503,headers:{'Content-Type':'text/plain','Cache-Control':'no-store'}});
  const cache=await caches.open(CACHE),saved=await stored(cache,u.pathname);if(saved)return saved;
  // Repair only the exact integrity-pinned asset. Never fallback to another cache.
  try{const value=await fetch(r,{cache:'reload',credentials:'omit'});if(await verified(u.pathname,value)){await cache.put(u.pathname,value.clone());return value;}}catch{}
  return new Response('Release asset unavailable',{status:503,headers:{'Content-Type':'text/plain','Cache-Control':'no-store'}});
 })());
});
