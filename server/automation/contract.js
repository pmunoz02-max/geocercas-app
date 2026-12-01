import {uuid,instant} from '../../lib/automation-primitives.js';
export {uuid,instant} from '../../lib/automation-primitives.js';
import {automationRequest} from '../../lib/automation-request.js';
export {automationRequest,validateDocument} from '../../lib/automation-request.js';
const groups=['order','person','crew','activity','geofence'],formats=['csv','xlsx'],languages=['es','en','fr'];
const fail=()=>{throw Error('invalid_request');};
const exact=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
function cursorObject(c){if(!exact(c,['snapshot_at','after_at','after_id'])||!uuid(c.after_id))fail();for(const k of ['snapshot_at','after_at'])if(typeof c[k]!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}Z$/.test(c[k])||instant(c[k]).text!==c[k])fail();if(c.after_at>c.snapshot_at)fail();return c;}
export function readQuery(q){if(!q||Object.keys(q).some(k=>!['route','org_id','mode','id','cursor'].includes(k))||!uuid(q.org_id)||q.route!==undefined&&q.route!=='automation')fail();const org=q.org_id.toLowerCase(),mode=q.mode||'requests';if(!['requests','request','operation','execution','artifact'].includes(mode)||(mode==='requests'?q.id!==undefined:!uuid(q.id)||q.cursor!==undefined))fail();let cursor=null,owner=null;
 if(q.cursor!==undefined){if(typeof q.cursor!=='string'||q.cursor.length>1024||!(/^[A-Za-z0-9_-]+$/).test(q.cursor))fail();const raw=Buffer.from(q.cursor,'base64url');if(raw.toString('base64url')!==q.cursor)fail();const c=JSON.parse(raw.toString('utf8'));if(!exact(c,['org_id','user_id','snapshot_at','after_at','after_id'])||c.org_id!==org||!uuid(c.user_id))fail();owner=c.user_id;cursor=cursorObject({snapshot_at:c.snapshot_at,after_at:c.after_at,after_id:c.after_id});}
 return {org,mode,id:q.id?.toLowerCase()||null,cursor,owner};
}
export function writeBody(body){if(!exact(body,['org_id','operation_id','request'])||!uuid(body.org_id)||!uuid(body.operation_id))fail();return {org:body.org_id.toLowerCase(),operation:body.operation_id.toLowerCase(),request:automationRequest(body.request)};}
const hash=s=>typeof s==='string'&&/^[0-9a-f]{64}$/.test(s),utc=s=>typeof s==='string'&&instant(s).text===s;
function summary(j,org){if(!uuid(j.id)||j.org_id!==org||!uuid(j.operation_id)||!uuid(j.requested_by)||j.kind!=='productivity_export'||j.status!=='requested'||!utc(j.requested_at)||!hash(j.request_sha256))fail();}
export function validateList(v,org,user,cursor){try{
 if(!exact(v,['schema_version','kind','org_id','user_id','execution_enabled','snapshot_at','items','has_more','next_cursor'])||v.schema_version!==1||v.kind!=='automation_request_list'||v.org_id!==org||v.user_id!==user||v.execution_enabled!==false||!utc(v.snapshot_at)||cursor&&cursor.snapshot_at!==v.snapshot_at||!Array.isArray(v.items)||v.items.length>50||typeof v.has_more!=='boolean'||v.has_more!==(v.next_cursor!==null))fail();
 const ids=new Set(),ops=new Set();let previous=cursor?{requested_at:cursor.after_at,id:cursor.after_id}:null;
 for(const j of v.items){if(!exact(j,['id','org_id','operation_id','requested_by','kind','status','requested_at','request_sha256','format','group_by','language','time_zone','order_count']))fail();summary(j,org);if(ids.has(j.id)||ops.has(j.operation_id)||j.requested_at>v.snapshot_at||!formats.includes(j.format)||!groups.includes(j.group_by)||!languages.includes(j.language)||typeof j.time_zone!=='string'||!j.time_zone||j.time_zone.length>128||!Number.isInteger(j.order_count)||j.order_count<1||j.order_count>50||previous&&(j.requested_at>previous.requested_at||j.requested_at===previous.requested_at&&j.id>=previous.id))fail();ids.add(j.id);ops.add(j.operation_id);previous=j;}
 if(v.has_more){const c=cursorObject(v.next_cursor),last=v.items.at(-1);if(v.items.length!==50||!last||c.snapshot_at!==v.snapshot_at||c.after_at!==last.requested_at||c.after_id!==last.id)fail();return {...v,next_cursor:Buffer.from(JSON.stringify({org_id:org,user_id:user,...c})).toString('base64url')};}return v;
 }catch{throw Error('invalid_source');}}
