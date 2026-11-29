export const FORMS_OFFLINE_IDENTITY='geofield:forms-offline-identity';
export function rememberFormsIdentity(org,user,language,labels={}){if(!org||!user)throw Error('identity_required');localStorage.setItem(FORMS_OFFLINE_IDENTITY,JSON.stringify({org,user,language,userLabel:labels.userLabel||null,orgLabel:labels.orgLabel||null}));}
export function forgetFormsIdentity(){try{localStorage.removeItem(FORMS_OFFLINE_IDENTITY);}catch{}}
export function formsOfflineIdentity(){try{const v=JSON.parse(localStorage.getItem(FORMS_OFFLINE_IDENTITY));return v?.org&&v?.user?v:null;}catch{return null;}}
export function checkFormsShell(worker,timeout=2000){return new Promise((resolve,reject)=>{if(!worker){reject(Error('offline_unavailable'));return;}const channel=new MessageChannel(),timer=setTimeout(()=>{channel.port1.close();reject(Error('offline_unavailable'));},timeout);channel.port1.onmessage=event=>{clearTimeout(timer);channel.port1.close();const value=event.data;if(value?.protocol!=='forms-shell-1'||!/^geofield-operations-shell-v\d+$/.test(value.cache)){reject(Error('offline_unavailable'));return;}resolve(value);};worker.postMessage({type:'GEOFIELD_CHECK_FORMS_SHELL'},[channel.port2]);});}
export async function prepareFormsOfflineShell({timeout=25000}={}){
 if(location.hostname!=='preview.tugeocercas.com'||!navigator.serviceWorker)throw Error('offline_unavailable');
 const sw=navigator.serviceWorker,registration=await sw.register('/operations-sw.js',{scope:'/',updateViaCache:'none'});
 // ready alone may refer to an old active worker while an updated worker is waiting.
 await registration.update();const deadline=Date.now()+timeout;let status;
 while(Date.now()<deadline){
  if(registration.waiting)registration.waiting.postMessage({type:'GEOFIELD_ACTIVATE_FORMS_SHELL'});
  if(sw.controller){try{status=await checkFormsShell(sw.controller,Math.min(1000,Math.max(1,deadline-Date.now())));if(status)break;}catch{}}
  await new Promise(resolve=>setTimeout(resolve,100));
 }
 if(!status)throw Error('offline_unavailable');
 const response=await fetch('/forms-offline.html',{cache:'reload'});if(!response.ok)throw Error('offline_unavailable');
 const html=await response.clone().text(),assets=[...new Set([...html.matchAll(/(?:src|href)=["'](\/assets\/[^"']+)["']/g)].map(m=>m[1]))];
 if(!assets.length)throw Error('offline_unavailable');
 const cache=await caches.open(status.cache);await cache.addAll(assets);await cache.put('/forms-offline.html',response);
 const verified=await checkFormsShell(sw.controller);if(!verified.ready||verified.cache!==status.cache)throw Error('offline_unavailable');
 return {ready:true,cache:verified.cache};
}

export function deviceFormsIdentity(){
 const saved=formsOfflineIdentity(),native=window.AndroidBridge||window.Android;
 if(!native)return saved;
 try{const current=JSON.parse(native.formsIdentity());return saved&&current.user===saved.user&&current.org===saved.org?saved:null;}catch{return null;}
}
