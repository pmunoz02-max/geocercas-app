import {uuid,instant} from './automation-primitives.js';
import {candidateResponse} from './automation-occurrence-candidates.js';
import {occurrenceCommand,occurrenceReceipt} from './automation-occurrences.js';
const bad=()=>{throw Error('invalid_request');};
const exact=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
export const cycleSame=(a,b)=>a===b||!!a&&!!b&&typeof a==='object'&&typeof b==='object'&&Object.keys(a).length===Object.keys(b).length&&Object.keys(a).every(k=>Object.hasOwn(b,k)&&cycleSame(a[k],b[k]));
const id=v=>uuid(v)&&v===v.toLowerCase();
const version=v=>typeof v==='string'&&/^[1-9][0-9]{0,18}$/.test(v)&&BigInt(v)<9223372036854775807n;
const stamp=v=>{if(typeof v!=='string'||!/(Z|\+00:00)$/.test(v))bad();return instant(v).micro;};
export function cycleCommand(c){
 if(!c||typeof c!=='object'||Array.isArray(c))bad();
 if(c.action==='acquire'){if(!exact(c,['action']))bad();return {action:'acquire'};}
 if(!['reclaim','complete','stop','materialize'].includes(c.action)||!exact(c,['action','cycle_id','expected_version','lease_token',...(c.action==='stop'?['reason']:[])])||!uuid(c.cycle_id)||!uuid(c.lease_token)||!version(c.expected_version)||c.action==='stop'&&!['operator_stop','lease_expired'].includes(c.reason))bad();
 return {...c,cycle_id:c.cycle_id.toLowerCase(),lease_token:c.lease_token.toLowerCase()};
}
export function cycleBody(v){if(!exact(v,['org_id','operation_id','command'])||!uuid(v.org_id)||!uuid(v.operation_id))bad();return {org:v.org_id.toLowerCase(),operation:v.operation_id.toLowerCase(),command:cycleCommand(v.command)};}
export function cycleQuery(q){if(!q||typeof q!=='object'||Array.isArray(q)||Object.keys(q).some(k=>!['route','org_id','mode','id'].includes(k))||q.route!==undefined&&q.route!=='automation-cycles'||!uuid(q.org_id)||!uuid(q.id)||!['cycle','operation'].includes(q.mode))bad();return {org:q.org_id.toLowerCase(),mode:q.mode,id:q.id.toLowerCase()};}
export function cycleDocument(c,org){
 if(!exact(c,['id','org_id','operation_id','created_by','last_actor_id','kind','slot_at','status','version','attempt','lease_token','lease_until','deadline_at','stop_reason','created_at','updated_at'])||![c.id,c.org_id,c.operation_id,c.created_by,c.last_actor_id,c.lease_token].every(id)||c.org_id!==org||c.kind!=='materialize_only'||!['running','completed','stopped'].includes(c.status)||!version(c.version)||!Number.isInteger(c.attempt)||c.attempt<1||c.attempt>3)bad();
 const created=stamp(c.created_at),updated=stamp(c.updated_at),lease=stamp(c.lease_until),deadline=stamp(c.deadline_at),slot=stamp(c.slot_at);
 if(updated<created||deadline-created!==600000000n||lease<=created||lease>deadline||slot!==created-created%60000000n||BigInt(c.version)!==BigInt(c.attempt+(c.status==='running'?0:1))||c.status!=='stopped'&&c.last_actor_id!==c.created_by||c.status==='completed'&&updated>=lease)bad();
 if(c.status==='stopped'?!['operator_stop','lease_expired'].includes(c.stop_reason)||c.stop_reason==='operator_stop'&&updated>=lease||c.stop_reason==='lease_expired'&&updated<lease:c.stop_reason!==null)bad();
 return c;
}
export function cycleReceipt(v,org,user,{operation,command=null}={}){try{
 if(!exact(v,['schema_version','kind','org_id','user_id','operation_id','historical_receipt','report_execution_enabled','dispatch_enabled','command','cycle','occurrence_receipt'])||v.schema_version!==1||v.kind!=='automation_cycle_receipt'||v.org_id!==org||v.user_id!==user||v.operation_id!==operation||!id(operation)||v.historical_receipt!==true||v.report_execution_enabled!==false||v.dispatch_enabled!==false)bad();
 const c=cycleCommand(v.command),r=cycleDocument(v.cycle,org);if(!cycleSame(c,v.command)||command&&!cycleSame(c,command)||r.last_actor_id!==user)bad();
 if(c.action==='acquire'){if(r.id===operation||r.operation_id!==operation||r.created_by!==user||r.version!=='1'||r.status!=='running')bad();}
 else {if(r.id!==c.cycle_id||BigInt(r.version)!==BigInt(c.expected_version)+(c.action==='materialize'?0n:1n)||r.status!==({reclaim:'running',materialize:'running',complete:'completed',stop:'stopped'})[c.action])bad();if(c.action==='reclaim'?r.lease_token===c.lease_token:r.lease_token!==c.lease_token)bad();if(c.action==='stop'&&r.stop_reason!==c.reason)bad();}
 if(c.action==='materialize'){if(r.created_by!==user)bad();occurrenceReceipt(v.occurrence_receipt,org,user,{operation});}
 else if(v.occurrence_receipt!==null)bad();
 return v;
 }catch{throw Error('invalid_source');}}
export function cycleDetail(v,org,user,expected,limit=5){try{
 if(!exact(v,['schema_version','kind','org_id','user_id','states_as_of_query','report_execution_enabled','dispatch_enabled','cycle','selection','items'])||v.schema_version!==1||v.kind!=='automation_cycle_detail'||v.org_id!==org||v.user_id!==user||v.states_as_of_query!==true||v.report_execution_enabled!==false||v.dispatch_enabled!==false)bad();
 const c=cycleDocument(v.cycle,org);if(c.id!==expected||!Number.isInteger(limit)||limit<1||limit>5)bad();candidateResponse(v.selection,{org,limit,cursor:null},c.created_by);
 if(!Array.isArray(v.items)||v.items.length>5||v.items.length!==v.selection.items.length)bad();
 const ids=new Set();for(let n=0;n<v.items.length;n++){
  const i=v.items[n],s=v.selection.items[n],target=occurrenceCommand({action:'materialize',recurrence_id:s.recurrence_id,expected_version:s.recurrence_version,local_date:s.local_date,expected_due_at:s.due_at});
  if(!exact(i,['operation_id','ordinal','command','receipt'])||!id(i.operation_id)||i.operation_id===c.operation_id||ids.has(i.operation_id)||i.ordinal!==n+1||!cycleSame(i.command,target))bad();ids.add(i.operation_id);
  if(i.receipt!==null){const r=cycleReceipt(i.receipt,org,c.created_by,{operation:i.operation_id});if(r.cycle.id!==c.id||r.command.action!=='materialize'||!cycleSame(r.occurrence_receipt.command,target)||BigInt(r.cycle.version)>BigInt(c.version)||['operation_id','created_by','kind','slot_at','deadline_at','created_at'].some(k=>r.cycle[k]!==c[k]))bad();}
 }
 if(c.status==='completed'&&v.items.some(i=>!i.receipt))bad();return v;
 }catch{throw Error('invalid_source');}}
