import {uuid,instant} from './automation-primitives.js';
import {scheduleItem} from './automation-schedules.js';
import {occurrenceQuery} from './automation-occurrences.js';
const bad=()=>{throw Error('invalid_request');};
const exact=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const stamp=v=>instant(v).micro,utc=v=>typeof v==='string'&&instant(v).text===v;
const id=v=>uuid(v)&&v===v.toLowerCase(),ver=v=>typeof v==='string'&&/^[1-9][0-9]{0,18}$/.test(v)&&BigInt(v)<=9223372036854775807n;
export function occurrenceHistoryCursor(v,rule=null){
 if(rule!==null&&!id(rule)||!exact(v,['history_cutoff','before_at','before_id','recurrence_id'])||!utc(v.history_cutoff)||!utc(v.before_at)||stamp(v.before_at)>stamp(v.history_cutoff)||!id(v.before_id)||v.recurrence_id!==rule)bad();
 return {history_cutoff:v.history_cutoff,before_at:v.before_at,before_id:v.before_id,recurrence_id:rule};
}
export function encodeOccurrenceCursor(v){const c=occurrenceHistoryCursor(v,v.recurrence_id);return btoa(JSON.stringify(c)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');}
function decodeCursor(s,rule){if(typeof s!=='string'||s.length>1400||!/^[A-Za-z0-9_-]+$/.test(s))bad();const raw=atob(s.replaceAll('-','+').replaceAll('_','/'));if(raw.length>1024)bad();return occurrenceHistoryCursor(JSON.parse(raw),rule);}
export function occurrenceReadQuery(q){
 if(q?.mode==='operation')return {...occurrenceQuery(q),mode:'operation'};
 if(!q||typeof q!=='object'||Array.isArray(q)||Object.keys(q).some(k=>!['route','org_id','mode','id','recurrence_id','cursor','limit'].includes(k))||q.route!==undefined&&q.route!=='automation-occurrences'||!uuid(q.org_id))bad();
 const org=q.org_id.toLowerCase(),mode=q.mode??'history';if(!['history','detail'].includes(mode))bad();
 if(mode==='detail'){if(!uuid(q.id)||['recurrence_id','cursor','limit'].some(k=>q[k]!==undefined))bad();return {org,mode,id:q.id.toLowerCase()};}
 if(q.id!==undefined||q.recurrence_id!==undefined&&!uuid(q.recurrence_id)||q.limit!==undefined&&(typeof q.limit!=='string'||!/^[1-9][0-9]?$/.test(q.limit)||Number(q.limit)>25))bad();
 const rule=q.recurrence_id?.toLowerCase()??null;return {org,mode,rule,limit:q.limit===undefined?25:Number(q.limit),cursor:q.cursor===undefined?null:decodeCursor(q.cursor,rule)};
}
function item(v,org,queried){
 if(!exact(v,['id','org_id','operation_id','actor_id','recurrence_id','recurrence_version','local_date','time_zone','local_time','template_job_id','request_sha256','due_at','expires_at','recorded_at','schedule_id','current_recurrence','current_schedule'])||v.org_id!==org||!['id','org_id','operation_id','actor_id','recurrence_id','template_job_id','schedule_id'].every(k=>id(v[k]))||!ver(v.recurrence_version)||!/^\d{4}-\d{2}-\d{2}$/.test(v.local_date)||v.local_date<'2000-01-01'||v.local_date>='2101-01-01'||new Date(v.local_date+'T00:00:00Z').toISOString().slice(0,10)!==v.local_date||typeof v.time_zone!=='string'||v.time_zone.length>100||!/^(UTC|[^\s]+\/[^\s]+)$/.test(v.time_zone)||!/^([01][0-9]|2[0-3]):[0-5][0-9]:[0-5][0-9]$/.test(v.local_time)||!/^[a-f0-9]{64}$/.test(v.request_sha256)||!['due_at','expires_at','recorded_at'].every(k=>utc(v[k])))bad();
 const r=v.current_recurrence,s=scheduleItem(v.current_schedule,org),recorded=stamp(v.recorded_at),due=stamp(v.due_at),local=stamp(v.local_date+'T'+v.local_time+'Z');
 if(!exact(r,['status','version','updated_at'])||!['paused','active','retired'].includes(r.status)||!ver(r.version)||BigInt(r.version)<BigInt(v.recurrence_version)||!utc(r.updated_at)||stamp(r.updated_at)>queried||BigInt(r.version)===BigInt(v.recurrence_version)&&(r.status!=='active'||stamp(r.updated_at)>recorded)||BigInt(r.version)>BigInt(v.recurrence_version)&&stamp(r.updated_at)<recorded||s.id!==v.schedule_id||s.operation_id!==v.id||s.scheduled_by!==v.actor_id||s.template_job_id!==v.template_job_id||s.request_sha256!==v.request_sha256||s.due_at!==v.due_at||s.expires_at!==v.expires_at||stamp(s.created_at)>recorded||stamp(s.updated_at)>queried||recorded>queried||due-recorded<60000000n||due-recorded>604800000000n||due-local< -86400000000n||due-local>86400000000n)bad();return v;
}
export function occurrenceHistoryResponse(v,q,user){try{
 const common=['schema_version','kind','org_id','user_id','read_only','execution_enabled','linked_states_as_of_query','queried_at'];
 if(!exact(v,[...common,...(q.mode==='detail'?['item']:['items','recurrence_id','history_cutoff','has_more','next_cursor'])])||v.schema_version!==1||v.kind!==(q.mode==='detail'?'automation_occurrence_detail':'automation_occurrence_history')||v.org_id!==q.org||v.user_id!==user||v.read_only!==true||v.execution_enabled!==false||v.linked_states_as_of_query!==true||!utc(v.queried_at))bad();
 const queried=stamp(v.queried_at);if(q.mode==='detail'){item(v.item,q.org,queried);if(v.item.id!==q.id)bad();return v;}
 if(!utc(v.history_cutoff)||stamp(v.history_cutoff)>queried||q.cursor&&q.cursor.history_cutoff!==v.history_cutoff||v.recurrence_id!==q.rule||!Array.isArray(v.items)||v.items.length>q.limit||typeof v.has_more!=='boolean'||v.has_more&&v.items.length!==q.limit||v.has_more!==(v.next_cursor!==null))bad();
 let previous=q.cursor?{recorded_at:q.cursor.before_at,id:q.cursor.before_id}:null;const ids=new Set(),slots=new Set(),schedules=new Set();
 for(const row of v.items){item(row,q.org,queried);const slot=row.recurrence_id+':'+row.local_date;if(ids.has(row.id)||slots.has(slot)||schedules.has(row.schedule_id)||q.rule&&row.recurrence_id!==q.rule||row.recorded_at>v.history_cutoff||previous&&(row.recorded_at>previous.recorded_at||row.recorded_at===previous.recorded_at&&row.id>=previous.id))bad();ids.add(row.id);slots.add(slot);schedules.add(row.schedule_id);previous=row;}
 if(v.next_cursor){const c=occurrenceHistoryCursor(v.next_cursor,q.rule),last=v.items.at(-1);if(c.history_cutoff!==v.history_cutoff||c.before_at!==last.recorded_at||c.before_id!==last.id)bad();}return v;
 }catch{throw Error('invalid_source');}}
