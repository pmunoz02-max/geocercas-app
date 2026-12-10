import {uuid} from '../../lib/automation-primitives.js';
export const shiftNativeBridge=()=>window.AndroidBridge||window.Android;
export const shiftNativePresent=()=>!!shiftNativeBridge();
export const shiftNativeCapable=()=>typeof shiftNativeBridge()?.shiftCaptureRequest==='function'&&typeof shiftNativeBridge()?.formsIdentity==='function';
export function shiftNativeIdentity(){
 if(!shiftNativeCapable())return null;
 try{const v=JSON.parse(shiftNativeBridge().formsIdentity());return uuid(v?.org)&&uuid(v?.user)?{org:v.org,user:v.user}:null;}catch{return null;}
}
export function assertShiftIdentity(org,user){if(!shiftNativePresent())return;const v=shiftNativeIdentity();if(!v||v.org!==org||v.user!==user)throw Error('identity_changed');}
export function shiftCaptureTransport(org,user,fallback){return async(url,options={})=>{
 if(!shiftNativePresent())return fallback(url,options);
 assertShiftIdentity(org,user);
 const u=new URL(url,location.origin),method=options.method||'GET';
 if(u.origin!==location.origin||u.pathname!=='/api/shift-captures'||u.username||u.password||!['GET','POST'].includes(method))throw Error('invalid_request');
 const entries=[...u.searchParams];if(new Set(entries.map(x=>x[0])).size!==entries.length)throw Error('invalid_request');
 const query=Object.fromEntries(entries);if(query.org_id!==undefined&&query.org_id!==org)throw Error('identity_changed');delete query.org_id;
 if(Object.keys(query).some(k=>!['mode','cursor','shift_plan_id','operation_id'].includes(k)))throw Error('invalid_request');
 const body=options.body?JSON.parse(options.body):null;if((method==='POST')!==!!body||body&&body.org_id!==org)throw Error('invalid_request');
 return new Promise((resolve,reject)=>{
  const id=crypto.randomUUID(),signal=options.signal;let timer;
  const cleanup=()=>{clearTimeout(timer);window.removeEventListener('geofield-shift-capture',done);signal?.removeEventListener('abort',abort);};
  const abort=()=>{cleanup();reject(new DOMException('Aborted','AbortError'));};
  const done=e=>{if(e.detail?.id!==id)return;cleanup();try{assertShiftIdentity(org,user);if(!Number.isInteger(e.detail.status)||e.detail.status<100||e.detail.status>599||typeof e.detail.body!=='string'||e.detail.body.length>512000)throw Error('invalid_response');const v=JSON.parse(e.detail.body);resolve({ok:e.detail.status>=200&&e.detail.status<300,status:e.detail.status,json:async()=>v});}catch(error){reject(error);}};
  if(signal?.aborted){abort();return;}signal?.addEventListener('abort',abort,{once:true});window.addEventListener('geofield-shift-capture',done);
  timer=setTimeout(()=>{cleanup();reject(Error('uncertain_result'));},29000);
  try{shiftNativeBridge().shiftCaptureRequest(id,JSON.stringify({org_id:org,user_id:user,query,body}));}catch{cleanup();reject(Error('native_unavailable'));}
 });
};}
