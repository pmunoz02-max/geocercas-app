import {uuid,instant} from './automation-primitives.js';
import {recurrenceSnapshot} from './automation-recurrences.js';
import {scheduleReceipt} from './automation-schedules.js';
const fail=()=>{throw Error('invalid_request');};
const exact=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const same=(a,b)=>a===b||!!a&&!!b&&typeof a==='object'&&typeof b==='object'&&Object.keys(a).length===Object.keys(b).length&&Object.keys(a).every(k=>Object.hasOwn(b,k)&&same(a[k],b[k]));
const day=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&d>='2000-01-01'&&d<'2101-01-01'&&Number.isFinite(Date.parse(d+'T00:00:00Z'))&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;
const version=v=>typeof v==='string'&&/^[1-9][0-9]{0,18}$/.test(v)&&BigInt(v)<=9223372036854775807n;
const utc=v=>typeof v==='string'&&instant(v).text===v;
export function occurrenceCommand(c){
 if(!exact(c,['action','recurrence_id','expected_version','local_date','expected_due_at'])||c.action!=='materialize'||!uuid(c.recurrence_id)||!version(c.expected_version)||!day(c.local_date)||typeof c.expected_due_at!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,6})?Z$/.test(c.expected_due_at))fail();
 const due=instant(c.expected_due_at),date=instant(c.local_date+'T00:00:00Z');
 if(due.micro<date.micro-86400000000n||due.micro>=date.micro+172800000000n)fail();
 return {...c,recurrence_id:c.recurrence_id.toLowerCase(),expected_due_at:due.text};
}
export function occurrenceBody(v){if(!exact(v,['org_id','operation_id','command'])||!uuid(v.org_id)||!uuid(v.operation_id))fail();return {org:v.org_id.toLowerCase(),operation:v.operation_id.toLowerCase(),command:occurrenceCommand(v.command)};}
export function occurrenceQuery(q){if(!q||typeof q!=='object'||Array.isArray(q)||Object.keys(q).some(k=>!['route','org_id','mode','id'].includes(k))||q.route!==undefined&&q.route!=='automation-occurrences'||q.mode!=='operation'||!uuid(q.org_id)||!uuid(q.id))fail();return {org:q.org_id.toLowerCase(),operation:q.id.toLowerCase()};}
export function occurrenceReceipt(v,org,user,{operation,command=null}={}){try{
 if(!exact(v,['schema_version','kind','org_id','user_id','operation_id','historical_receipt','execution_enabled','dispatch_required','command','occurrence','recurrence_snapshot','schedule_receipt'])||v.schema_version!==1||v.kind!=='automation_occurrence_receipt'||v.org_id!==org||v.user_id!==user||!uuid(v.operation_id)||v.operation_id!==operation||v.historical_receipt!==true||v.execution_enabled!==false||v.dispatch_required!==true)fail();
 const c=occurrenceCommand(v.command);if(!same(c,v.command)||command&&!same(c,command))fail();
 const o=v.occurrence,r=recurrenceSnapshot(v.recurrence_snapshot,org);
 if(!exact(o,['id','recurrence_id','recurrence_version','local_date','due_at','expires_at','recorded_at','schedule_id'])||![o.id,o.recurrence_id,o.schedule_id].every(id=>uuid(id)&&id===id.toLowerCase())||o.recurrence_id!==c.recurrence_id||r.id!==c.recurrence_id||o.recurrence_version!==c.expected_version||r.version!==c.expected_version||r.status!=='active'||o.local_date!==c.local_date||o.local_date<r.starts_on||o.local_date>r.ends_on||o.due_at!==c.expected_due_at||![o.due_at,o.expires_at,o.recorded_at].every(utc))fail();
 const due=instant(o.due_at).micro,recorded=instant(o.recorded_at).micro;
 if(instant(o.expires_at).micro-due!==BigInt(r.window_minutes)*60000000n||due-recorded<60000000n||due-recorded>604800000000n||recorded<instant(r.updated_at).micro)fail();
 const local=instant(o.local_date+'T'+r.local_time+'Z').micro,offset=due-local;
 if(offset< -86400000000n||offset>86400000000n||r.cadence==='weekly'&&(new Date(o.local_date+'T00:00:00Z').getUTCDay()||7)!==r.iso_weekday)fail();
 const nested=scheduleReceipt(v.schedule_receipt,org,user,{operation:o.id,command:{action:'create',template_job_id:r.template_job_id,due_at:o.due_at,expires_at:o.expires_at}}),s=nested.schedule;
 if(s.id!==o.schedule_id||s.request_sha256!==r.request_sha256||instant(s.created_at).micro>recorded)fail();return v;
 }catch{throw Error('invalid_source');}}
