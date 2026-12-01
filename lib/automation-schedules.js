import {uuid,instant} from './automation-primitives.js';
const isDeepStrictEqual=(a,b)=>a===b||!!a&&!!b&&typeof a==='object'&&typeof b==='object'&&Array.isArray(a)===Array.isArray(b)&&Object.keys(a).length===Object.keys(b).length&&Object.keys(a).every(k=>Object.hasOwn(b,k)&&isDeepStrictEqual(a[k],b[k]));
const exact=(v,keys)=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const bad=()=>{throw Error('invalid_request');},hash=s=>typeof s==='string'&&/^[0-9a-f]{64}$/.test(s),integer=s=>typeof s==='string'&&/^[1-9]\d{0,18}$/.test(s)&&BigInt(s)<=9223372036854775807n;
const utc=s=>typeof s==='string'&&instant(s).text===s;
export function scheduleCommand(c){
 if(c?.action==='create'){
  if(!exact(c,['action','template_job_id','due_at','expires_at'])||!uuid(c.template_job_id))bad();const due=instant(c.due_at),expires=instant(c.expires_at);
  if(expires.micro-due.micro<60000000n||expires.micro-due.micro>86400000000n)bad();return {...c,template_job_id:c.template_job_id.toLowerCase(),due_at:due.text,expires_at:expires.text};
 }
 if(!exact(c,['action','schedule_id','expected_version'])||!['cancel','dispatch','expire'].includes(c.action)||!uuid(c.schedule_id)||!integer(c.expected_version))bad();return {...c,schedule_id:c.schedule_id.toLowerCase()};
}
export function scheduleItem(s,org){
 if(!exact(s,['id','org_id','operation_id','scheduled_by','last_actor_id','template_job_id','request_sha256','due_at','expires_at','status','version','dispatched_job_id','created_at','updated_at','format','group_by','language','time_zone','order_count'])||s.org_id!==org||!['id','operation_id','scheduled_by','last_actor_id','template_job_id'].every(k=>uuid(s[k]))||!hash(s.request_sha256)||!['pending','cancelled','dispatched','expired'].includes(s.status)||!integer(s.version)||!['due_at','expires_at','created_at','updated_at'].every(k=>utc(s[k]))||!['csv','xlsx'].includes(s.format)||!['order','person','crew','activity','geofence'].includes(s.group_by)||!['es','en','fr'].includes(s.language)||typeof s.time_zone!=='string'||s.time_zone.length<1||s.time_zone.length>128||!Number.isInteger(s.order_count)||s.order_count<1||s.order_count>50)bad();
 const due=instant(s.due_at).micro,expires=instant(s.expires_at).micro,created=instant(s.created_at).micro,updated=instant(s.updated_at).micro;
 if(due-created<60000000n||due-created>7776000000000n||expires-due<60000000n||expires-due>86400000000n||updated<created||s.status==='pending'&&(s.version!=='1'||s.last_actor_id!==s.scheduled_by||updated!==created)||s.status!=='pending'&&s.version!=='2'||(s.status==='dispatched'?!uuid(s.dispatched_job_id):s.dispatched_job_id!==null)||s.status==='dispatched'&&(updated<due||updated>=expires)||s.status==='expired'&&updated<expires)bad();return s;
}
const root=(v,kind,org,user,keys)=>{if(!exact(v,['schema_version','kind','org_id','user_id','execution_enabled',...keys])||v.schema_version!==1||v.kind!==kind||v.org_id!==org||v.user_id!==user||v.execution_enabled!==false)bad();};
export function scheduleReceipt(v,org,user,{operation=null,command=null}={}){try{
 root(v,'automation_schedule_receipt',org,user,['operation_id','historical_receipt','command','schedule']);if(!uuid(v.operation_id)||operation&&v.operation_id!==operation||v.historical_receipt!==true)bad();const c=scheduleCommand(v.command),s=scheduleItem(v.schedule,org);
 if(!isDeepStrictEqual(c,v.command)||command&&!isDeepStrictEqual(c,command)||s.last_actor_id!==user)bad();
 if(c.action==='create'){if(s.operation_id!==v.operation_id||s.scheduled_by!==user||s.status!=='pending'||s.version!=='1'||s.template_job_id!==c.template_job_id||s.due_at!==c.due_at||s.expires_at!==c.expires_at)bad();}
 else if(s.id!==c.schedule_id||s.version!==(BigInt(c.expected_version)+1n).toString()||s.status!==({cancel:'cancelled',dispatch:'dispatched',expire:'expired'}[c.action]))bad();return v;
 }catch{throw Error('invalid_source');}}
export function scheduleDetail(v,org,user,id){try{
 root(v,'automation_schedule',org,user,['schedule','events']);const s=scheduleItem(v.schedule,org);if(s.id!==id||!Array.isArray(v.events)||v.events.length!==Number(s.version))bad();
 let previous=s.created_at;for(let i=0;i<v.events.length;i++){const e=v.events[i],last=i===v.events.length-1;if(!exact(e,['version','status','actor_id','recorded_at','request_sha256','dispatched_job_id'])||e.version!==String(i+1)||!uuid(e.actor_id)||!utc(e.recorded_at)||e.recorded_at<previous||e.recorded_at>s.updated_at||e.request_sha256!==s.request_sha256||e.status!==(i===0?'pending':s.status)||e.actor_id!==(i===0?s.scheduled_by:s.last_actor_id)||e.dispatched_job_id!==(last?s.dispatched_job_id:null)||i===0&&e.recorded_at!==s.created_at||last&&e.recorded_at!==s.updated_at)bad();previous=e.recorded_at;}return v;
 }catch{throw Error('invalid_source');}}
