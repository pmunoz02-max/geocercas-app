export const incidentNativeBridge=()=>window.AndroidBridge||window.Android;
export const incidentNativePresent=()=>!!(incidentNativeBridge()||window.GeoFieldIncidents);
export const incidentNativeCapable=()=>typeof incidentNativeBridge()?.incidentResponseRequest==='function'&&typeof incidentNativeBridge()?.formsIdentity==='function';
export function assertIncidentDeviceIdentity(org,user){
 if(!incidentNativePresent())return;
 if(!incidentNativeCapable())throw Error('web_session_required');
 let identity;try{identity=JSON.parse(incidentNativeBridge().formsIdentity());}catch{throw Error('identity_changed');}
 if(identity?.org!==org||identity?.user!==user)throw Error('identity_changed');
}
// Only data and identifiers cross the bridge. Native code chooses the endpoint and credential.
export function incidentResponseTransport(org,user,fallback){return async(url,options={})=>{
 if(!incidentNativePresent())return fallback(url,options);
 assertIncidentDeviceIdentity(org,user);
 const parsed=new URL(url,window.location.origin),resource=parsed.pathname==='/api/incident-form-responses'?'responses':parsed.pathname==='/api/incident-form-photos'?'photos':null;
 if(!resource||parsed.origin!==window.location.origin||parsed.username||parsed.password)throw Error('invalid_request');
 const query=Object.fromEntries(parsed.searchParams);delete query.org_id;
 const body=options.body?JSON.parse(options.body):null;
 if(body&&body.org_id!==org)throw Error('identity_changed');
 return new Promise((resolve,reject)=>{
  const id=crypto.randomUUID(),signal=options.signal;let timer;
  const cleanup=()=>{clearTimeout(timer);window.removeEventListener('geofield-incident-response',done);signal?.removeEventListener('abort',abort);};
  const abort=()=>{cleanup();reject(Error('cancelled'));};
  const done=e=>{if(e.detail?.id!==id)return;cleanup();try{assertIncidentDeviceIdentity(org,user);const value=JSON.parse(e.detail.body);resolve({ok:e.detail.status>=200&&e.detail.status<300,status:e.detail.status,json:async()=>value});}catch(error){reject(error);}};
  if(signal?.aborted){abort();return;}
  signal?.addEventListener('abort',abort,{once:true});window.addEventListener('geofield-incident-response',done);
  timer=setTimeout(()=>{cleanup();reject(Error('uncertain_result'));},52000);
  try{incidentNativeBridge().incidentResponseRequest(id,JSON.stringify({org_id:org,user_id:user,resource,query,body}));}catch{cleanup();reject(Error('native_unavailable'));}
 });
};}
