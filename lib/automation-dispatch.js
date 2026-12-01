import {uuid,instant} from './automation-primitives.js';
import {scheduleCommand,scheduleItem,scheduleReceipt} from './automation-schedules.js';
const exact=(v,keys)=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const bad=()=>{throw Error('invalid_request');};
const utc=v=>typeof v==='string'&&instant(v).text===v;
export function dispatchQuery(q){
 if(!q||Object.keys(q).some(k=>!['org_id','limit','route'].includes(k))||!uuid(q.org_id)||q.route!==undefined&&q.route!=='automation-dispatch'||q.limit!==undefined&&(typeof q.limit!=='string'||! /^[1-5]$/.test(q.limit)))bad();
 return {org:q.org_id.toLowerCase(),limit:q.limit===undefined?5:Number(q.limit)};
}
export function dispatchBody(v){
 if(!exact(v,['org_id','action','items'])||!uuid(v.org_id)||v.action!=='dispatch_batch'||!Array.isArray(v.items)||v.items.length<1||v.items.length>5)bad();
 const schedules=new Set(),operations=new Set();const items=v.items.map(item=>{
  if(!exact(item,['schedule_id','operation_id','expected_version'])||!uuid(item.operation_id))bad();
  const command=scheduleCommand({action:'dispatch',schedule_id:item.schedule_id,expected_version:item.expected_version});const operation=item.operation_id.toLowerCase();
  if(schedules.has(command.schedule_id)||operations.has(operation))bad();schedules.add(command.schedule_id);operations.add(operation);
  return {schedule_id:command.schedule_id,operation_id:operation,expected_version:command.expected_version};
 });return {org:v.org_id.toLowerCase(),items};
}
export function dispatchCandidates(v,org,user,limit){try{
 if(!exact(v,['schema_version','kind','org_id','user_id','selection_only','requires_revalidation','execution_enabled','snapshot_at','limit','due_count','expired_count','next_due_at','has_more','items'])||v.schema_version!==1||v.kind!=='automation_dispatch_candidates'||v.org_id!==org||v.user_id!==user||v.selection_only!==true||v.requires_revalidation!==true||v.execution_enabled!==false||!utc(v.snapshot_at)||v.limit!==limit||!Number.isInteger(limit)||limit<1||limit>5||!Number.isInteger(v.due_count)||v.due_count<0||!Number.isInteger(v.expired_count)||v.expired_count<0||v.due_count+v.expired_count>100||v.next_due_at!==null&&(!utc(v.next_due_at)||v.next_due_at<=v.snapshot_at||v.due_count+v.expired_count>=100)||!Array.isArray(v.items)||v.items.length!==Math.min(limit,v.due_count)||v.has_more!==(v.due_count>limit))bad();
 const ids=new Set(),ops=new Set();let prior;
 for(const item of v.items){const {scheduled_actor_active,source_versions_current,...s}=item||{};scheduleItem(s,org);
  if(typeof scheduled_actor_active!=='boolean'||typeof source_versions_current!=='boolean'||s.status!=='pending'||s.version!=='1'||s.created_at>v.snapshot_at||s.due_at>v.snapshot_at||s.expires_at<=v.snapshot_at||ids.has(s.id)||ops.has(s.operation_id)||prior&&(s.due_at<prior.due_at||s.due_at===prior.due_at&&s.id.toLowerCase()<=prior.id.toLowerCase()))bad();
  ids.add(s.id);ops.add(s.operation_id);prior=s;
 }return v;
 }catch{throw Error('invalid_source');}}

export function dispatchBatchResult(v,org,user,items){try{
 if(!exact(v,['schema_version','kind','org_id','user_id','execution_enabled','atomic','retry_mode','stopped','results'])||v.schema_version!==1||v.kind!=='automation_dispatch_batch'||v.org_id!==org||v.user_id!==user||v.execution_enabled!==false||v.atomic!==false||v.retry_mode!=='same_operations'||typeof v.stopped!=='boolean'||!Array.isArray(v.results)||v.results.length!==items.length)bad();
 let stopped=false;const jobs=new Set();
 for(let i=0;i<items.length;i++){const r=v.results[i],item=items[i];if(!exact(r,['item','outcome','receipt','error'])||!exact(r.item,['schedule_id','operation_id','expected_version'])||Object.keys(item).some(k=>r.item[k]!==item[k])||stopped&&r.outcome!=='not_attempted')bad();
  if(r.outcome==='confirmed'){
   if(r.error!==null)bad();const receipt=scheduleReceipt(r.receipt,org,user,{operation:item.operation_id,command:{action:'dispatch',schedule_id:item.schedule_id,expected_version:item.expected_version}});
   if(jobs.has(receipt.schedule.dispatched_job_id))bad();jobs.add(receipt.schedule.dispatched_job_id);
  }else if(r.outcome==='not_attempted'){if(r.receipt!==null||r.error!==null)bad();stopped=true;}
  else {if(r.receipt!==null||!exact(r.error,['code','http_status','retry_same_operation']))bad();
   if(r.outcome==='uncertain'){if(r.error.code!=='uncertain_result'||r.error.http_status!==503||r.error.retry_same_operation!==true)bad();stopped=true;}
   else if(r.outcome==='rejected'){
    const statuses={operation_conflict:409,source_version_conflict:409,forbidden:403,not_found:404,invalid_request:422,schedule_limit:422,dispatch_not_ready:503};
    if(!Object.hasOwn(statuses,r.error.code)||r.error.http_status!==statuses[r.error.code]||r.error.retry_same_operation!==false)bad();if(['forbidden','dispatch_not_ready'].includes(r.error.code))stopped=true;
   }else bad();
  }
 }if(v.stopped!==stopped)bad();return v;
 }catch{throw Error('invalid_source');}}
