export const FORMS_OFFLINE_IDENTITY='geofield:forms-offline-identity';
export function rememberFormsIdentity(org,user,language,labels={}){if(!org||!user)throw Error('identity_required');localStorage.setItem(FORMS_OFFLINE_IDENTITY,JSON.stringify({org,user,language,userLabel:labels.userLabel||null,orgLabel:labels.orgLabel||null}));}
export function forgetFormsIdentity(){try{localStorage.removeItem(FORMS_OFFLINE_IDENTITY);}catch{}}
export function formsOfflineIdentity(){try{const v=JSON.parse(localStorage.getItem(FORMS_OFFLINE_IDENTITY));return v?.org&&v?.user?v:null;}catch{return null;}}
export async function prepareFormsOfflineShell(){
 if(location.hostname!=='preview.tugeocercas.com'||!navigator.serviceWorker)throw Error('offline_unavailable');
 await navigator.serviceWorker.register('/operations-sw.js',{scope:'/'});await navigator.serviceWorker.ready;
 const response=await fetch('/forms-offline.html',{cache:'no-store'});if(!response.ok)throw Error('offline_unavailable');
 const html=await response.clone().text(),assets=[...html.matchAll(/(?:src|href)=["'](\/assets\/[^"']+)["']/g)].map(m=>m[1]);
 if(!assets.length)throw Error('offline_unavailable');
 const cache=await caches.open('geofield-operations-shell-v2');await cache.addAll(assets);await cache.put('/forms-offline.html',response);
}
