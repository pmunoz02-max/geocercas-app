import {uuid,instant} from '../../lib/automation-primitives.js';
import {scheduleCommand,scheduleItem,scheduleReceipt,scheduleDetail} from '../../lib/automation-schedules.js';
export {scheduleCommand,scheduleItem,scheduleReceipt,scheduleDetail};
const exact=(v,keys)=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const bad=()=>{throw Error('invalid_request');},hash=s=>typeof s==='string'&&/^[0-9a-f]{64}$/.test(s),integer=s=>typeof s==='string'&&/^[1-9]\d{0,18}$/.test(s)&&BigInt(s)<=9223372036854775807n;
const utc=s=>typeof s==='string'&&instant(s).text===s;
const root=(v,kind,org,user,keys)=>{if(!exact(v,['schema_version','kind','org_id','user_id','execution_enabled',...keys])||v.schema_version!==1||v.kind!==kind||v.org_id!==org||v.user_id!==user||v.execution_enabled!==false)bad();};
export function scheduleBody(v){if(!exact(v,['org_id','operation_id','command'])||!uuid(v.org_id)||!uuid(v.operation_id))bad();return {org:v.org_id.toLowerCase(),operation:v.operation_id.toLowerCase(),command:scheduleCommand(v.command)};}
function cursor(v){if(!exact(v,['snapshot_at','after_at','after_id'])||!utc(v.snapshot_at)||!utc(v.after_at)||!uuid(v.after_id)||v.after_at>v.snapshot_at)bad();return v;}
export function scheduleQuery(q){
 if(!q||Object.keys(q).some(k=>!['route','org_id','mode','id','cursor'].includes(k))||!uuid(q.org_id)||q.route!==undefined&&q.route!=='automation-schedules')bad();const org=q.org_id.toLowerCase(),mode=q.mode||'schedules';
 if(!['schedules','schedule','operation'].includes(mode)||(mode==='schedules'?q.id!==undefined:!uuid(q.id)||q.cursor!==undefined))bad();let c=null,owner=null;
 if(q.cursor!==undefined){if(typeof q.cursor!=='string'||q.cursor.length>1024||!/^[A-Za-z0-9_-]+$/.test(q.cursor))bad();const raw=Buffer.from(q.cursor,'base64url');if(raw.toString('base64url')!==q.cursor)bad();const v=JSON.parse(raw.toString('utf8'));if(!exact(v,['org_id','user_id','snapshot_at','after_at','after_id'])||v.org_id!==org||!uuid(v.user_id))bad();owner=v.user_id;c=cursor({snapshot_at:v.snapshot_at,after_at:v.after_at,after_id:v.after_id});}
 return {org,mode,id:q.id?.toLowerCase()||null,cursor:c,owner};
}
export function scheduleList(v,org,user,c=null){try{
 root(v,'automation_schedule_list',org,user,['snapshot_at','items','has_more','next_cursor']);if(!utc(v.snapshot_at)||c&&c.snapshot_at!==v.snapshot_at||!Array.isArray(v.items)||v.items.length>50||typeof v.has_more!=='boolean'||v.has_more!==(v.next_cursor!==null))bad();
 const ids=new Set(),ops=new Set();let previous=c?{created_at:c.after_at,id:c.after_id}:null;for(const s of v.items){scheduleItem(s,org);if(ids.has(s.id)||ops.has(s.operation_id)||s.created_at>v.snapshot_at||previous&&(s.created_at>previous.created_at||s.created_at===previous.created_at&&s.id>=previous.id))bad();ids.add(s.id);ops.add(s.operation_id);previous=s;}
 if(v.has_more){const next=cursor(v.next_cursor),last=v.items.at(-1);if(v.items.length!==50||next.snapshot_at!==v.snapshot_at||next.after_at!==last.created_at||next.after_id!==last.id)bad();return {...v,next_cursor:Buffer.from(JSON.stringify({org_id:org,user_id:user,...next})).toString('base64url')};}return v;
 }catch{throw Error('invalid_source');}}
