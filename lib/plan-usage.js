import {uuid,instant} from './automation-primitives.js';
export const recordKinds=['forms','incidents','actions','visits','progress','captures'];
export const planUsageMetrics=['records','geofences','trackers','gpsPoints','storageBytes','transferBytes','generatedReports'];
const exact=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const count=v=>typeof v==='string'&&/^(0|[1-9][0-9]{0,19})$/.test(v);
export function planUsageQuery(q){
 if(!q||Object.keys(q).some(k=>!['route','org_id'].includes(k))||q.route!==undefined&&q.route!=='plan-usage'||!uuid(q.org_id))throw Error('invalid_request');
 return {org:q.org_id.toLowerCase()};
}
export function planUsageResponse(v,q,user){
 try{
  if(!exact(v,['schema_version','kind','org_id','user_id','queried_at','from','reset_at','metrics','components','enforcement_enabled','billing_changed'])||v.schema_version!==1||v.kind!=='plan_usage'||v.org_id!==q.org||v.user_id!==user||!uuid(user)||v.enforcement_enabled!==false||v.billing_changed!==false||!exact(v.metrics,planUsageMetrics)||!exact(v.components,recordKinds))throw Error();
  for(const key of ['queried_at','from','reset_at'])if(typeof v[key]!=='string'||!/(Z|\+00:00)$/.test(v[key]))throw Error();
  const moment=instant(v.queried_at).micro,start=instant(v.from).micro,end=instant(v.reset_at).micro;
  const d=new Date(v.from),first=Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),1),next=Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,1);
  if(start!==BigInt(first)*1000n||end!==BigInt(next)*1000n||moment<start||moment>=end)throw Error();
  for(const key of planUsageMetrics){const m=v.metrics[key];if(!exact(m,['status','value']))throw Error();if(['records','geofences'].includes(key)){if(m.status!=='measured'||!count(m.value))throw Error();}else if(m.status!=='not_measured'||m.value!==null)throw Error();}
  if(!Object.values(v.components).every(count)||Object.values(v.components).reduce((a,n)=>a+BigInt(n),0n)!==BigInt(v.metrics.records.value))throw Error();
  return v;
 }catch{throw Error('invalid_source');}
}
