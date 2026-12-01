import {incidentNativePresent,incidentNativeCapable,assertIncidentDeviceIdentity} from './incidentResponseTransport';
export const INCIDENT_OFFLINE_IDENTITY='geofield:incident-responses-offline-identity';
export const INCIDENT_OFFLINE_PATH='/incident-responses-offline.html';
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);
export function incidentOfflineIdentity(){
 try{const v=JSON.parse(localStorage.getItem(INCIDENT_OFFLINE_IDENTITY));assertIncidentDeviceIdentity(v?.org,v?.user);return [v?.org,v?.user].every(uuid)&&['es','en','fr'].includes(v?.language)?{org:v.org,user:v.user,language:v.language}:null;}catch{return null;}
}
export function rememberIncidentIdentity(org,user,language){if(![org,user].every(uuid))throw Error('identity_changed');localStorage.setItem(INCIDENT_OFFLINE_IDENTITY,JSON.stringify({org,user,language:['es','en','fr'].includes(language)?language:'es'}));}
export function forgetIncidentIdentity(){try{localStorage.removeItem(INCIDENT_OFFLINE_IDENTITY);}catch{}}
export function incidentShellMessage(worker,type,timeout=1500,requireReady=true){return new Promise((resolve,reject)=>{
 if(!worker){reject(Error('offline_unavailable'));return;}const channel=new MessageChannel(),timer=setTimeout(()=>{channel.port1.close();reject(Error('offline_unavailable'));},timeout);
 channel.port1.onmessage=event=>{clearTimeout(timer);channel.port1.close();const v=event.data;if(v?.protocol!=='incident-shell-1'||typeof v.ready!=='boolean'||requireReady&&!v.ready||!/^geofield-operations-shell-v\d+$/.test(v.cache)){reject(Error('offline_unavailable'));return;}resolve(v);};worker.postMessage({type},[channel.port2]);
});}
export async function prepareIncidentOfflineShell({timeout=25000}={}){
 if(location.hostname!=='preview.tugeocercas.com'||!navigator.serviceWorker||(incidentNativePresent()&&!incidentNativeCapable()))throw Error('offline_unavailable');
 const sw=navigator.serviceWorker,registration=await sw.register('/operations-sw.js',{scope:'/',updateViaCache:'none'});await registration.update();const deadline=Date.now()+timeout;
 while(Date.now()<deadline){
  if(registration.waiting)registration.waiting.postMessage({type:'GEOFIELD_ACTIVATE_FORMS_SHELL'});
  let capable=false;if(sw.controller){try{await incidentShellMessage(sw.controller,'GEOFIELD_CHECK_INCIDENT_SHELL',Math.min(1000,Math.max(1,deadline-Date.now())),false);capable=true;}catch{}}
  if(capable)return incidentShellMessage(sw.controller,'GEOFIELD_PREPARE_INCIDENT_SHELL',Math.max(1,deadline-Date.now()));
  await new Promise(resolve=>setTimeout(resolve,100));
 }
 throw Error('offline_unavailable');
}
