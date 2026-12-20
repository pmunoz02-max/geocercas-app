import {uuid,instant} from './automation-primitives.js';
export const recordKinds=['forms','incidents','actions','visits','progress','captures'];
export const planUsageMetrics=['records','geofences','trackers','gpsPoints','storageBytes','transferBytes','generatedReports'];
const exact=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const count=v=>typeof v==='string'&&/^(0|[1-9][0-9]{0,19})$/.test(v);
export function planUsageQuery(q){
 const includes=['trackers','reports','storage','trackers,reports','trackers,storage','reports,storage','trackers,reports,storage'];
 if(!q||Object.keys(q).some(k=>!['route','org_id','include'].includes(k))||q.route!==undefined&&q.route!=='plan-usage'||q.include!==undefined&&!includes.includes(q.include)||!uuid(q.org_id))throw Error('invalid_request');
 const selected=(q.include||'').split(',');
 return {org:q.org_id.toLowerCase(),includeTrackers:selected.includes('trackers'),includeReports:selected.includes('reports'),includeStorage:selected.includes('storage')};
}
// The official billing view returns an integer, or an exact decimal string.
export function trackerCapacityRow(row,org){
 if(!row)return null;
 if(!exact(row,['org_id','trackers_used'])||row.org_id!==org)throw Error('invalid_source');
 const n=row.trackers_used;
 if(n===null)return null;
 if(typeof n==='number'){if(!Number.isSafeInteger(n)||n<0)throw Error('invalid_source');return String(n);}
 if(!count(n))throw Error('invalid_source');return n;
}
export function reportUsageResponse(v,base,q,user){
 try{
  if(!exact(v,['kind','org_id','user_id','as_of','from','count'])||v.kind!=='report_usage'||v.org_id!==q.org||v.user_id!==user||!count(v.count))throw Error();
  for(const key of ['as_of','from'])if(typeof v[key]!=='string'||!/(Z|\+00:00)$/.test(v[key]))throw Error();
  if(instant(v.as_of).micro!==instant(base.queried_at).micro||instant(v.from).micro!==instant(base.from).micro)throw Error();
  return v.count;
 }catch{throw Error('invalid_source');}
}
function stockInstant(value,base){
 if(typeof value!=='string'||!/(Z|\+00:00)$/.test(value))throw Error('invalid_source');
 const delta=instant(value).micro-instant(base.queried_at).micro;
 if(delta<0n||delta>60000000n)throw Error('invalid_source');
}
export function storageUsageResponse(v,base,q,user){
 try{
  if(!exact(v,['kind','org_id','user_id','observed_at','scope','objects','missing_sizes','status','bytes'])||v.kind!=='storage_usage'||v.scope!=='managed_work_files_v1'||v.org_id!==q.org||v.user_id!==user||!count(v.objects)||!count(v.missing_sizes)||BigInt(v.missing_sizes)>BigInt(v.objects))throw Error();
  stockInstant(v.observed_at,base);
  if(v.status==='measured'){if(v.missing_sizes!=='0'||!count(v.bytes)||v.objects==='0'&&v.bytes!=='0')throw Error();}
  else if(v.status!=='not_measured'||v.bytes!==null||v.objects==='0')throw Error();
  return {status:v.status,value:v.bytes,observed_at:v.observed_at};
 }catch{throw Error('invalid_source');}
}
export function planUsageResponse(v,q,user){
 try{
  if(!exact(v,['schema_version','kind','org_id','user_id','queried_at','from','reset_at','metrics','components','enforcement_enabled','billing_changed'])||v.schema_version!==1||v.kind!=='plan_usage'||v.org_id!==q.org||v.user_id!==user||!uuid(user)||v.enforcement_enabled!==false||v.billing_changed!==false||!exact(v.metrics,planUsageMetrics)||!exact(v.components,recordKinds))throw Error();
  for(const key of ['queried_at','from','reset_at'])if(typeof v[key]!=='string'||!/(Z|\+00:00)$/.test(v[key]))throw Error();
  const moment=instant(v.queried_at).micro,start=instant(v.from).micro,end=instant(v.reset_at).micro;
  const d=new Date(v.from),first=Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),1),next=Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,1);
  if(start!==BigInt(first)*1000n||end!==BigInt(next)*1000n||moment<start||moment>=end)throw Error();
  for(const key of planUsageMetrics){
   const m=v.metrics[key];
   if(key==='storageBytes'&&q.includeStorage){
    const observed=Object.hasOwn(m,'observed_at');
    if(!exact(m,observed?['status','value','observed_at']:['status','value']))throw Error();
    if(observed)stockInstant(m.observed_at,v);
    if(m.status==='measured'){if(!observed||!count(m.value))throw Error();}
    else if(m.status!=='not_measured'||m.value!==null)throw Error();
    continue;
   }
   if(!exact(m,['status','value']))throw Error();
   if(['records','geofences'].includes(key)){if(m.status!=='measured'||!count(m.value))throw Error();}
   else if((key==='trackers'&&q.includeTrackers||key==='generatedReports'&&q.includeReports)&&m.status==='measured'){if(!count(m.value))throw Error();}
   else if(m.status!=='not_measured'||m.value!==null)throw Error();
  }
  if(!Object.values(v.components).every(count)||Object.values(v.components).reduce((a,n)=>a+BigInt(n),0n)!==BigInt(v.metrics.records.value))throw Error();
  return v;
 }catch{throw Error('invalid_source');}
}
