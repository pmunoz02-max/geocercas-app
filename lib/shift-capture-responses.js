import {uuid} from './automation-primitives.js';
export function capturePlansResponse(v,org,actor){
 if(!exact(v,['schema_version','kind','org_id','actor_id','enabled','items','has_more','next_cursor'])||v.schema_version!==1||v.kind!=='own_shift_capture_plans'||v.org_id!==org||v.actor_id!==actor||typeof v.enabled!=='boolean'||typeof v.has_more!=='boolean'||!Array.isArray(v.items)||v.items.length>100||(v.has_more?(v.items.length!==100||!uuid(v.next_cursor)||v.next_cursor!==v.items.at(-1)?.id):v.next_cursor!==null))throw Error('invalid_response');
 const ids=new Set();for(const p of v.items){
  if(!exact(p,['id','org_id','title','version','time_zone','planned_start','planned_end'])||!uuid(p.id)||p.org_id!==org||ids.has(p.id)||typeof p.title!=='string'||!p.title.trim()||p.title.length>160||!Number.isSafeInteger(p.version)||p.version<1||p.version>999999999999999||typeof p.time_zone!=='string'||!p.time_zone||!time(p.planned_start)||!time(p.planned_end)||Date.parse(p.planned_start)>=Date.parse(p.planned_end))throw Error('invalid_response');ids.add(p.id);
 }
 return v;
}
const exact=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const time=v=>typeof v==='string'&&Number.isFinite(Date.parse(v));
export function captureResponse(v,org,actor,{shift,operation,data}={}){
 const receipt=Object.hasOwn(v||{},'capture');
 if(!exact(v,receipt?['schema_version','kind','org_id','actor_id','capture']:['schema_version','kind','org_id','actor_id','shift_plan_id','items'])||v.schema_version!==1||v.kind!=='declared_shift_capture_only'||v.org_id!==org||v.actor_id!==actor||Boolean(operation)!==receipt)throw Error('invalid_response');
 if(!receipt&&(v.shift_plan_id!==shift||!Array.isArray(v.items)||v.items.length>2))throw Error('invalid_response');
 const items=receipt?[v.capture]:v.items,ids=new Set(),kinds=new Set();
 for(const c of items){
  if(!exact(c,['id','org_id','shift_plan_id','personal_id','actor_id','operation_id','capture_kind','declared_at','received_at','plan_version','plan_time_zone','planned_start','planned_end','location_status','latitude','longitude','accuracy_m'])||c.org_id!==org||![c.id,c.shift_plan_id,c.personal_id,c.actor_id,c.operation_id].every(uuid)||ids.has(c.id)||kinds.has(c.capture_kind)||!['check_in','check_out'].includes(c.capture_kind)||![c.declared_at,c.received_at,c.planned_start,c.planned_end].every(time)||!Number.isSafeInteger(c.plan_version)||c.plan_version<1||typeof c.plan_time_zone!=='string'||!c.plan_time_zone||Date.parse(c.planned_end)<=Date.parse(c.planned_start))throw Error('invalid_response');
  if((shift&&c.shift_plan_id!==shift)||(receipt&&(c.actor_id!==actor||c.operation_id!==operation)))throw Error('invalid_response');
  if(c.location_status==='unavailable') {if(c.latitude!==null||c.longitude!==null||c.accuracy_m!==null)throw Error('invalid_response');}
  else if(c.location_status!=='reported'||![c.latitude,c.longitude,c.accuracy_m].every(n=>typeof n==='number'&&Number.isFinite(n))||Math.abs(c.latitude)>90||Math.abs(c.longitude)>180||c.accuracy_m<0||c.accuracy_m>100000)throw Error('invalid_response');
  if(data&&(c.capture_kind!==data.capture_kind||Date.parse(c.declared_at)!==Date.parse(data.declared_at)||c.plan_version!==data.expected_plan_version||c.location_status!==data.location_status||c.latitude!==data.latitude||c.longitude!==data.longitude||c.accuracy_m!==data.accuracy_m))throw Error('invalid_response');
  ids.add(c.id);kinds.add(c.capture_kind);
 }
 return v;
}
