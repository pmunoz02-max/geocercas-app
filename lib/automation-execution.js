import {uuid,instant} from './automation-primitives.js';
const exact=(v,keys)=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const bad=()=>{throw Error('invalid_source');};
const integer=s=>typeof s==='string'&&/^(0|[1-9]\d{0,18})$/.test(s)&&BigInt(s)<=9223372036854775807n;
const utc=s=>typeof s==='string'&&instant(s).text===s;
export function validateExecutionRead(v,org,user,job){try{
 if(!exact(v,['schema_version','kind','org_id','user_id','job_id','artifact_execution_enabled','execution','latest_events','history_truncated'])||v.schema_version!==1||v.kind!=='automation_execution'||v.org_id!==org||v.user_id!==user||v.job_id!==job||typeof v.artifact_execution_enabled!=='boolean'||!Array.isArray(v.latest_events)||v.latest_events.length>50||typeof v.history_truncated!=='boolean')bad();
 const e=v.execution;
 if(e===null){if(v.latest_events.length||v.history_truncated)bad();return v;}
 if(!exact(e,['org_id','job_id','state','version','attempts','max_attempts','worker_id','fence','attempt_started_at','lease_until','next_attempt_at','updated_at','reason'])||e.org_id!==org||e.job_id!==job||!integer(e.version)||!Number.isInteger(e.attempts)||e.attempts<0||e.attempts>3||e.max_attempts!==3||e.fence!==String(e.attempts)||BigInt(e.version)<BigInt(e.attempts)||!utc(e.updated_at))bad();
 const reasons={ready:[null],reserved:[null],retry_wait:['transient_timeout','transient_storage'],exhausted:['lease_expired','transient_timeout','transient_storage'],conflict:['source_version_conflict'],cancelled:['cancelled'],failed:['permanent_invalid_source'],succeeded:[null]};
 if(!Object.hasOwn(reasons,e.state)||!reasons[e.state].includes(e.reason)||e.state==='exhausted'&&e.attempts!==3||e.state==='retry_wait'&&(e.attempts<1||e.attempts>=3)||e.state==='ready'&&(e.attempts!==0||e.version!=='0'))bad();
 if(e.state==='reserved'){
  if(e.attempts===0||!uuid(e.worker_id)||!utc(e.attempt_started_at)||!utc(e.lease_until)||e.attempt_started_at>e.updated_at||e.lease_until<=e.updated_at||instant(e.lease_until).micro-instant(e.attempt_started_at).micro>300000000n)bad();
 }else if(e.worker_id!==null||e.attempt_started_at!==null||e.lease_until!==null)bad();
 if(e.state==='retry_wait'){if(!utc(e.next_attempt_at)||instant(e.next_attempt_at).micro-instant(e.updated_at).micro!==(e.attempts===1?30000000n:120000000n))bad();}else if(e.next_attempt_at!==null)bad();
 const n=BigInt(e.version);if(v.latest_events.length!==Number(n>50n?50n:n)||v.history_truncated!==(n>50n))bad();
 const seen=new Set();let previous=e.updated_at;
 for(let i=0;i<v.latest_events.length;i++){const a=v.latest_events[i];if(!exact(a,['operation_id','actor_id','version','action','recorded_at'])||!uuid(a.operation_id)||seen.has(a.operation_id)||!uuid(a.actor_id)||a.version!==String(n-BigInt(i))||!['claim','renew','fail','cancel','complete'].includes(a.action)||!utc(a.recorded_at)||a.recorded_at>previous||i===0&&a.recorded_at!==e.updated_at)bad();seen.add(a.operation_id);previous=a.recorded_at;}
 const actions={ready:[],reserved:['claim','renew'],retry_wait:['fail'],exhausted:['claim','fail'],conflict:['claim','renew','complete'],cancelled:['cancel'],failed:['fail'],succeeded:['complete']};
 if(n>0n&&!actions[e.state].includes(v.latest_events[0].action))bad();
 return v;
 }catch{throw Error('invalid_source');}}
