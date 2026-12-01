import {isDeepStrictEqual} from 'node:util';
import {uuid,instant} from '../../lib/automation-primitives.js';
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
export function scheduleBody(v){if(!exact(v,['org_id','operation_id','command'])||!uuid(v.org_id)||!uuid(v.operation_id))bad();return {org:v.org_id.toLowerCase(),operation:v.operation_id.toLowerCase(),command:scheduleCommand(v.command)};}
function cursor(v){if(!exact(v,['snapshot_at','after_at','after_id'])||!utc(v.snapshot_at)||!utc(v.after_at)||!uuid(v.after_id)||v.after_at>v.snapshot_at)bad();return v;}
export function scheduleQuery(q){
 if(!q||Object.keys(q).some(k=>!['route','org_id','mode','id','cursor'].includes(k))||!uuid(q.org_id)||q.route!==undefined&&q.route!=='automation-schedules')bad();const org=q.org_id.toLowerCase(),mode=q.mode||'schedules';
 if(!['schedules','schedule','operation'].includes(mode)||(mode==='schedules'?q.id!==undefined:!uuid(q.id)||q.cursor!==undefined))bad();let c=null,owner=null;
 if(q.cursor!==undefined){if(typeof q.cursor!=='string'||q.cursor.length>1024||!/^[A-Za-z0-9_-]+$/.test(q.cursor))bad();const raw=Buffer.from(q.cursor,'base64url');if(raw.toString('base64url')!==q.cursor)bad();const v=JSON.parse(raw.toString('utf8'));if(!exact(v,['org_id','user_id','snapshot_at','after_at','after_id'])||v.org_id!==org||!uuid(v.user_id))bad();owner=v.user_id;c=cursor({snapshot_at:v.snapshot_at,after_at:v.after_at,after_id:v.after_id});}
 return {org,mode,id:q.id?.toLowerCase()||null,cursor:c,owner};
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
export function scheduleList(v,org,user,c=null){try{
 root(v,'automation_schedule_list',org,user,['snapshot_at','items','has_more','next_cursor']);if(!utc(v.snapshot_at)||c&&c.snapshot_at!==v.snapshot_at||!Array.isArray(v.items)||v.items.length>50||typeof v.has_more!=='boolean'||v.has_more!==(v.next_cursor!==null))bad();
 const ids=new Set(),ops=new Set();let previous=c?{created_at:c.after_at,id:c.after_id}:null;for(const s of v.items){scheduleItem(s,org);if(ids.has(s.id)||ops.has(s.operation_id)||s.created_at>v.snapshot_at||previous&&(s.created_at>previous.created_at||s.created_at===previous.created_at&&s.id>=previous.id))bad();ids.add(s.id);ops.add(s.operation_id);previous=s;}
 if(v.has_more){const next=cursor(v.next_cursor),last=v.items.at(-1);if(v.items.length!==50||next.snapshot_at!==v.snapshot_at||next.after_at!==last.created_at||next.after_id!==last.id)bad();return {...v,next_cursor:Buffer.from(JSON.stringify({org_id:org,user_id:user,...next})).toString('base64url')};}return v;
 }catch{throw Error('invalid_source');}}
