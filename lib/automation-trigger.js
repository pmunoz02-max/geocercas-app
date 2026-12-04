import {uuid,instant} from './automation-primitives.js';
import {policyVersion} from './automation-policy.js';
const bad=()=>{throw Error('invalid_source');};
const exact=(v,k)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===k.length&&k.every(x=>Object.hasOwn(v,x));
const id=v=>uuid(v)&&v===v.toLowerCase();
const time=v=>{if(typeof v!=='string'||!/(Z|\+00:00)$/.test(v))bad();return instant(v).micro;};
export const triggerMinute=v=>{const n=time(v);if(n%60000000n!==0n)bad();return n;};
export function triggerQuery(q){
 try{
 if(!q||Object.keys(q).some(k=>!['route','org_id','mode','id','before','cutoff','limit'].includes(k))||q.route!==undefined&&q.route!=='automation-trigger'||!uuid(q.org_id)||!['status','history','detail','health'].includes(q.mode))throw Error();
 if(q.mode==='detail'){if(!uuid(q.id)||['before','cutoff','limit'].some(k=>q[k]!==undefined))throw Error();return {org:q.org_id.toLowerCase(),mode:q.mode,id:q.id.toLowerCase()};}
 if(q.id!==undefined||['status','health'].includes(q.mode)&&['before','cutoff','limit'].some(k=>q[k]!==undefined))throw Error();
 if(['status','health'].includes(q.mode))return {org:q.org_id.toLowerCase(),mode:q.mode};
 const limit=q.limit===undefined?20:Number(q.limit);if(q.limit!==undefined&&!['string','number'].includes(typeof q.limit)||!Number.isInteger(limit)||limit<1||!/^[1-9][0-9]?$/.test(String(q.limit??20))||limit>50||(q.before===undefined)!==(q.cutoff===undefined))throw Error();
 if(q.before!==undefined&&triggerMinute(q.before)>time(q.cutoff))throw Error();
 return {org:q.org_id.toLowerCase(),mode:q.mode,limit,...(q.before!==undefined?{before:instant(q.before).text,cutoff:instant(q.cutoff).text}:{})};
 }catch{throw Error('invalid_request');}
}
export function triggerTick(t,org,at){
 if(!exact(t,['id','slot_at','org_id','actor_id','settings_version','cycle_id','status','result_code','accepted_cycles','materializations','started_at','finished_at','pilot_id','control_version','organization_version'])||!id(t.id)||t.org_id!==org||!id(t.org_id)||!id(t.pilot_id)||!policyVersion(t.control_version)||!policyVersion(t.organization_version)||!['idle','skipped','completed','retry_later','needs_attention'].includes(t.status)||typeof t.result_code!=='string'||!/^[a-z][a-z0-9_]{0,63}$/.test(t.result_code)||!Number.isInteger(t.materializations)||t.materializations<0||t.materializations>5)bad();
 const slot=triggerMinute(t.slot_at),start=time(t.started_at),end=time(t.finished_at);if(start<slot||start>=slot+60000000n||end<start||end>at)bad();
 if((t.actor_id===null)!==(t.settings_version===null)||t.actor_id!==null&&(!id(t.actor_id)||!policyVersion(t.settings_version)))bad();
 if(t.status==='completed'){if(!id(t.cycle_id)||t.actor_id===null||t.accepted_cycles!==1)bad();}
 else if(t.cycle_id!==null||t.accepted_cycles!==0||t.materializations!==0)bad();
 if(t.status==='idle')bad();return t;
}
export function triggerResponse(v,q,user){
 try{
 if(q.mode==='health')return healthResponse(v,q,user);
 const keys=['schema_version','kind','org_id','user_id','queried_at','states_as_of_query','dispatch_enabled','report_execution_enabled'];
 if(!exact(v,[...keys,...(q.mode==='status'?['state']:q.mode==='detail'?['tick']:['history_cutoff','items','has_more','next_before'])])||v.schema_version!==1||v.kind!=='automation_trigger_'+q.mode||v.org_id!==q.org||v.user_id!==user||!id(user)||v.states_as_of_query!==true||v.dispatch_enabled!==false||v.report_execution_enabled!==false)bad();
 const at=time(v.queried_at);
 if(q.mode==='detail'){triggerTick(v.tick,q.org,at);if(v.tick.id!==q.id)bad();}
 else if(q.mode==='history'){
  const cut=time(v.history_cutoff);if(cut>at||q.cutoff&&cut!==time(q.cutoff)||!Array.isArray(v.items)||v.items.length>q.limit||typeof v.has_more!=='boolean')bad();
  const ids=new Set();let prev=q.before?triggerMinute(q.before):null;
  for(const t of v.items){triggerTick(t,q.org,cut);const slot=triggerMinute(t.slot_at);if(prev!==null&&slot>=prev||ids.has(t.id))bad();prev=slot;ids.add(t.id);}
  if(v.has_more){if(v.items.length!==q.limit||time(v.next_before)!==prev)bad();}else if(v.next_before!==null)bad();
 }else{
  const s=v.state,flags=['runner_installed','scheduler_installed','scheduler_active','scheduler_verified','global_configured','global_enabled','admission_configured','admitted','blocked','delegation_valid','emergency_stop','budget_available','authorization_ready'];
  if(!exact(s,[...flags,'global_expires_at','admission_expires_at','delegation_expires_at','consecutive_failures','next_cycle_not_before','running_cycle_id','last_tick'])||flags.some(k=>typeof s[k]!=='boolean')||!Number.isInteger(s.consecutive_failures)||s.consecutive_failures<0||s.consecutive_failures>3||s.running_cycle_id!==null&&!id(s.running_cycle_id))bad();
  for(const k of ['global_expires_at','admission_expires_at','delegation_expires_at','next_cycle_not_before'])if(s[k]!==null)time(s[k]);
  if((s.scheduler_active||s.scheduler_verified)&&!s.scheduler_installed||!s.global_configured&&(s.global_enabled||s.global_expires_at!==null)||!s.admission_configured&&(s.admitted||s.blocked||s.admission_expires_at!==null||s.consecutive_failures!==0)||s.delegation_valid&&(!s.delegation_expires_at||time(s.delegation_expires_at)<=at||s.emergency_stop))bad();
  const ready=s.runner_installed&&s.scheduler_active&&s.scheduler_verified&&s.global_enabled&&s.global_expires_at!==null&&time(s.global_expires_at)>at&&s.admitted&&!s.blocked&&s.admission_expires_at!==null&&time(s.admission_expires_at)>at&&s.delegation_valid&&s.budget_available&&s.running_cycle_id===null&&(s.next_cycle_not_before===null||time(s.next_cycle_not_before)<=at);
  if(s.authorization_ready!==ready)bad();if(s.last_tick!==null)triggerTick(s.last_tick,q.org,at);
 }
 return v;
 }catch{throw Error('invalid_source');}
}

export function healthResponse(v,q,user){
 const keys=['schema_version','kind','org_id','user_id','queried_at','state','signals','continuous_monitoring','infrastructure_scope','window_start','runs','runs_truncated','tick_reconciliation_limit','ticks_inspected','receipt_discrepancies','dispatch_enabled','report_execution_enabled'];
 if(!exact(v,keys)||v.kind!=='automation_health'||v.continuous_monitoring!==false||v.infrastructure_scope!=='shared_scheduler'||v.tick_reconciliation_limit!==50||!Number.isInteger(v.ticks_inspected)||v.ticks_inspected<0||v.ticks_inspected>50||!Number.isInteger(v.receipt_discrepancies)||v.receipt_discrepancies<0||v.receipt_discrepancies>v.ticks_inspected||typeof v.runs_truncated!=='boolean')bad();
 triggerResponse({schema_version:v.schema_version,kind:'automation_trigger_status',org_id:v.org_id,user_id:v.user_id,queried_at:v.queried_at,state:v.state,states_as_of_query:true,dispatch_enabled:v.dispatch_enabled,report_execution_enabled:v.report_execution_enabled},{org:q.org,mode:'status'},user);
 const at=time(v.queried_at),start=time(v.window_start);
 if(at-start!==86400000000n||!Array.isArray(v.signals)||new Set(v.signals).size!==v.signals.length||v.signals.some(s=>!['scheduler_metadata','functional_attention','receipt_discrepancy','infrastructure_failure_in_window','infrastructure_unfinished','activity_overdue','expired_window_active_job'].includes(s))||!Array.isArray(v.runs)||v.runs.length>50||v.runs_truncated&&v.runs.length!==50)bad();
 let previous=null;
 for(const r of v.runs){
  if(!exact(r,['run_id','status','started_at','finished_at'])||typeof r.run_id!=='string'||!(/^[1-9][0-9]{0,18}$/).test(r.run_id)||!['succeeded','failed','running','starting','connecting','sending','unknown'].includes(r.status))bad();
  const id=BigInt(r.run_id),beg=time(r.started_at);if(previous!==null&&id>=previous||beg<start||beg>at||r.finished_at!==null&&(time(r.finished_at)<beg||time(r.finished_at)>at))bad();previous=id;
 }
 return v;
}
