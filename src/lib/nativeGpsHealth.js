// Local-only Android observation. No HTTP, persistence or GPS start calls.
const fields=(value,names)=>value&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).every(k=>names.includes(k))&&names.every(k=>Object.hasOwn(value,k));
const integer=value=>Number.isSafeInteger(value)&&value>=0;
const timestamp=value=>integer(value)&&value>0&&value<=8640000000000000;
const unknown=value=>fields(value,['state'])&&value.state==='unknown';
export function parseNativeGpsHealth(value,org,user){
 if(!fields(value,['schema_version','kind','org_id','user_id','observed_at_ms','service','permissions','connectivity','queue','synchronization'])||
  ![1,2].includes(value.schema_version)||value.kind!=='native_gps_health'||value.org_id!==org||value.user_id!==user||!timestamp(value.observed_at_ms))throw new Error('native_health_invalid');
 const s=value.service,p=value.permissions,c=value.connectivity,q=value.queue,a=value.synchronization;
 if(!(unknown(s)||fields(s,['state','foreground','location_updates'])&&s.state==='observed'&&typeof s.foreground==='boolean'&&typeof s.location_updates==='boolean')||
  !fields(p,['fine','coarse','background','notifications'])||typeof p.fine!=='boolean'||typeof p.coarse!=='boolean'||![null,true,false].includes(p.background)||![null,true,false].includes(p.notifications)||
  !(unknown(c)||fields(c,['state','available','validated'])&&c.state==='observed'&&typeof c.available==='boolean'&&typeof c.validated==='boolean'&&(!c.validated||c.available))||
  !(unknown(q)||q.state==='observed'&&integer(q.pending)&&integer(q.quarantined)&&(value.schema_version===1?fields(q,['state','pending','quarantined','coverage'])&&q.coverage==='scoped_sqlite_only':fields(q,['state','pending','quarantined','coverage','historical_held','confirmed','excluded','retired','blocked','inconclusive','temporary'])&&q.coverage==='secure_v1_legacy_held'&&['historical_held','confirmed','excluded','retired','blocked','inconclusive','temporary'].every(k=>integer(q[k]))&&q.temporary<=q.pending))||
  !(unknown(a)||fields(a,['state','confirmed_at_ms','evidence'])&&a.state==='observed'&&timestamp(a.confirmed_at_ms)&&a.evidence==='explicit_stored_ack'))throw new Error('native_health_invalid');
 return value;
}
export function nativeGpsHealth({orgId,userId,signal,target=window,timeoutMs=8000}){
 const bridge=[target.AndroidBridge,target.Android].find(b=>typeof b?.gpsHealthRequest==='function');
 if(target.location?.hostname!=='preview.tugeocercas.com'||!bridge)return Promise.resolve(null);
 const identity=()=>{try{const s=JSON.parse(bridge.formsIdentity());return s.org===orgId&&s.user===userId;}catch{return false;}};
 if(!identity())return Promise.reject(new Error('native_health_identity'));
 return new Promise((resolve,reject)=>{
  const id=target.crypto.randomUUID();let timer,done=false;
  const end=(error,value)=>{if(done)return;done=true;clearTimeout(timer);target.removeEventListener('geofield-gps-health',receive);signal?.removeEventListener('abort',abort);error?reject(error):resolve(value);};
  const abort=()=>end(new Error('native_health_cancelled'));
  const receive=event=>{if(event.detail?.id!==id)return;try{if(!identity())throw new Error('native_health_identity');end(null,parseNativeGpsHealth(event.detail.body,orgId,userId));}catch(error){end(error);}};
  if(signal?.aborted){abort();return;}
  target.addEventListener('geofield-gps-health',receive);signal?.addEventListener('abort',abort,{once:true});
  timer=setTimeout(()=>end(new Error('native_health_unavailable')),timeoutMs);
  try{bridge.gpsHealthRequest(id,orgId,userId);}catch{end(new Error('native_health_unavailable'));}
 });
}
