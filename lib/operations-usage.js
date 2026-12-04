import {uuid,instant} from './automation-primitives.js';
export const usageMetrics=['orders_created','progress_recorded','progress_pending','progress_approved','progress_rejected','forms_received','incidents_received','photo_references_received','photo_declared_bytes','active_contributors'];
const exact=(v,k)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===k.length&&k.every(x=>Object.hasOwn(v,x));
export function usageQuery(q){
 if(!q||Object.keys(q).some(k=>!['route','org_id','days'].includes(k))||q.route!==undefined&&q.route!=='operations-usage'||!uuid(q.org_id)||!['7','30','90'].includes(String(q.days??30))||q.days!==undefined&&!['string','number'].includes(typeof q.days))throw Error('invalid_request');
 return {org:q.org_id.toLowerCase(),days:Number(q.days??30)};
}
export function usageResponse(v,q,user){
 try{
  if(!exact(v,['schema_version','kind','org_id','user_id','queried_at','from','to','days','counts','cost_amount','currency','cost_status','billing_changed'])||v.schema_version!==1||v.kind!=='operations_usage'||v.org_id!==q.org||v.user_id!==user||!uuid(user)||v.days!==q.days||v.cost_amount!==null||v.currency!==null||v.cost_status!=='not_measured'||v.billing_changed!==false||!exact(v.counts,usageMetrics))throw Error();
  for(const k of ['queried_at','from','to'])if(typeof v[k]!=='string'||!/(Z|\+00:00)$/.test(v[k]))throw Error();
  if(instant(v.to).micro!==instant(v.queried_at).micro||instant(v.to).micro-instant(v.from).micro!==BigInt(q.days)*86400000000n)throw Error();
  for(const n of Object.values(v.counts))if(typeof n!=='string'||!/^(0|[1-9][0-9]{0,19})$/.test(n))throw Error();
  const c=v.counts;
  if(BigInt(c.progress_recorded)!==BigInt(c.progress_pending)+BigInt(c.progress_approved)+BigInt(c.progress_rejected)||BigInt(c.active_contributors)>BigInt(c.progress_recorded)+BigInt(c.forms_received)+BigInt(c.incidents_received))throw Error();
  return v;
 }catch{throw Error('invalid_source');}
}
