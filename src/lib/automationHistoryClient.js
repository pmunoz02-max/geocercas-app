import {authFetch} from './authFetch';
import {uuid,instant} from '../../lib/automation-primitives.js';
import {validateExecutionRead} from '../../lib/automation-execution.js';
import {verifyAutomationDownload} from './automationDownload';
const bad=()=>{throw Error('invalid_response');},hash=s=>typeof s==='string'&&/^[0-9a-f]{64}$/.test(s);
const exact=(v,keys)=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const utc=s=>typeof s==='string'&&instant(s).text===s;
export function automationHistoryPage(v,org,user,{snapshot=null,after=null}={}){try{
 if(!exact(v,['schema_version','kind','org_id','user_id','execution_enabled','snapshot_at','items','has_more','next_cursor'])||v.schema_version!==1||v.kind!=='automation_request_list'||v.org_id!==org||v.user_id!==user||v.execution_enabled!==false||!utc(v.snapshot_at)||snapshot!==null&&snapshot!==v.snapshot_at||!Array.isArray(v.items)||v.items.length>50||typeof v.has_more!=='boolean'||v.has_more!==(v.next_cursor!==null)||v.has_more&&(v.items.length!==50||typeof v.next_cursor!=='string'||v.next_cursor.length>1024||!/^[A-Za-z0-9_-]+$/.test(v.next_cursor)))bad();
 const ids=new Set(),ops=new Set();let previous=after;
 for(const j of v.items){if(!exact(j,['id','org_id','operation_id','requested_by','kind','status','requested_at','request_sha256','format','group_by','language','time_zone','order_count'])||!uuid(j.id)||j.org_id!==org||!uuid(j.operation_id)||!uuid(j.requested_by)||j.kind!=='productivity_export'||j.status!=='requested'||!utc(j.requested_at)||j.requested_at>v.snapshot_at||!hash(j.request_sha256)||!['csv','xlsx'].includes(j.format)||!['order','person','crew','activity','geofence'].includes(j.group_by)||!['es','en','fr'].includes(j.language)||typeof j.time_zone!=='string'||!j.time_zone||j.time_zone.length>128||!Number.isInteger(j.order_count)||j.order_count<1||j.order_count>50||ids.has(j.id)||ops.has(j.operation_id)||previous&&(j.requested_at>previous.requested_at||j.requested_at===previous.requested_at&&j.id>=previous.id))bad();ids.add(j.id);ops.add(j.operation_id);previous=j;}
 return v;
 }catch{throw Error('invalid_response');}}
export function automationPublicManifest(v,org,user,job,format){
 const a=v?.artifact;if(!exact(v,['schema_version','kind','org_id','user_id','job_id','artifact'])||v.schema_version!==1||v.kind!=='automation_artifact'||v.org_id!==org||v.user_id!==user||v.job_id!==job||!exact(a,['id','format','byte_size','sha256','source_sha256','verified_at'])||!uuid(a.id)||a.format!==format||!['csv','xlsx'].includes(a.format)||!Number.isInteger(a.byte_size)||a.byte_size<1||a.byte_size>2097152||!hash(a.sha256)||!hash(a.source_sha256)||!utc(a.verified_at))bad();return a;
}
export function automationHistoryClient(org,user,request=authFetch){
 async function get(path,query,signal,binary=false,consume=null){
  if(window.AndroidBridge||window.Android)throw Error('forbidden');if(navigator.onLine===false)throw Error('offline');
  const controller=new AbortController(),stop=()=>controller.abort();signal?.addEventListener('abort',stop,{once:true});if(signal?.aborted)stop();let timer;
  try{return await Promise.race([(async()=>{const response=await request(path+'?'+new URLSearchParams({org_id:org,...query}),{cache:'no-store',signal:controller.signal,headers:{'x-automation-user':user}});if(!response.ok){let value;try{value=await response.json();}catch{}throw Error(value?.error||'request_failed');}return binary?(consume?await consume(response):response):await response.json();})(),new Promise((_,reject)=>{timer=setTimeout(()=>{controller.abort();reject(Error('read_timeout'));},binary?45000:30000);})]);}finally{clearTimeout(timer);signal?.removeEventListener('abort',stop);}
 }
 return {
  list:async(options={},signal)=>automationHistoryPage(await get('/api/automation',{...(options.cursor?{cursor:options.cursor}:{})},signal),org,user,options),
  detail:async(job,signal)=>{if(!uuid(job))bad();return validateExecutionRead(await get('/api/automation',{mode:'execution',id:job},signal),org,user,job);},
  manifest:async(job,format,signal)=>{if(!uuid(job))bad();return automationPublicManifest(await get('/api/automation',{mode:'artifact',id:job},signal),org,user,job,format);},
  download:async(job,manifest,signal)=>{if(!uuid(job))bad();return get('/api/automation-worker',{job_id:job},signal,true,response=>verifyAutomationDownload(response,manifest));}
 };
}
