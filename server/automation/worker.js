import {createHash} from 'node:crypto';
import {uuid,instant,validateDocument} from './contract.js';
import {operationsProductivity} from '../../lib/operations-productivity.js';
import {productivityExportModel,productivityCsv,productivityXlsx} from '../../src/lib/productivityExport.js';
export const artifactBucket='automation-artifacts-preview',artifactLimit=2097152;
export const artifactMime=f=>f==='csv'?'text/csv':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const hash=b=>createHash('sha256').update(b).digest('hex');
const fail=(message='invalid_source',code='XX000')=>{throw Object.assign(Error(message),{code});};
const exact=(v,keys)=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const sha=v=>typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);
export function workerId(operation,stage){const h=hash(operation+':'+stage);return h.slice(0,8)+'-'+h.slice(8,12)+'-5'+h.slice(13,16)+'-a'+h.slice(17,20)+'-'+h.slice(20,32);}
export function validateArtifact(a,org,job){
 if(!exact(a,['id','org_id','job_id','attempt','format','bucket','object_path','byte_size','sha256','source_sha256','verified_at'])||!uuid(a.id)||a.org_id!==org||a.job_id!==job||!Number.isInteger(a.attempt)||a.attempt<1||a.attempt>3||!['csv','xlsx'].includes(a.format)||a.bucket!==artifactBucket||!Number.isInteger(a.byte_size)||a.byte_size<1||a.byte_size>artifactLimit||!sha(a.sha256)||!sha(a.source_sha256)||instant(a.verified_at).text!==a.verified_at)fail();
 const prefix=org+'/'+job+'/'+a.attempt+'/';if(typeof a.object_path!=='string'||!a.object_path.startsWith(prefix)||!a.object_path.endsWith('.'+a.format)||!uuid(a.object_path.slice(prefix.length,-a.format.length-1)))fail();return a;
}
export function validateLease(e,org,job,worker){
 if(!exact(e,['org_id','job_id','state','version','attempts','max_attempts','worker_id','lease_id','fence','attempt_started_at','lease_until','next_attempt_at','updated_at','reason'])||e.org_id!==org||e.job_id!==job||e.state!=='reserved'||e.worker_id!==worker||!uuid(e.lease_id)||!Number.isInteger(e.attempts)||e.attempts<1||e.attempts>3||e.fence!==String(e.attempts)||e.max_attempts!==3||typeof e.version!=='string'||!/^[1-9]\d{0,18}$/.test(e.version)||BigInt(e.version)>9223372036854775807n||e.reason!==null||e.next_attempt_at!==null||instant(e.attempt_started_at).text!==e.attempt_started_at||instant(e.updated_at).text!==e.updated_at||instant(e.lease_until).text!==e.lease_until||e.attempt_started_at>e.updated_at||e.lease_until<=e.updated_at||instant(e.lease_until).micro-instant(e.attempt_started_at).micro>300000000n)fail();return e;
}
export function renderArtifact(snapshot,org,actor,job,worker,lease){
 if(!exact(snapshot,['schema_version','kind','org_id','user_id','job','source','source_sha256','lease','bucket','object_path'])||snapshot.schema_version!==1||snapshot.kind!=='automation_artifact_source'||snapshot.org_id!==org||snapshot.user_id!==actor||!sha(snapshot.source_sha256)||snapshot.bucket!==artifactBucket)fail();
 const j=validateDocument(snapshot.job,org,actor,{id:job}).job,r=j.request,s=snapshot.source;
 validateLease(snapshot.lease,org,job,worker);if(snapshot.lease.lease_id!==lease.lease_id||snapshot.lease.fence!==lease.fence)fail();
 const path=org+'/'+job+'/'+lease.fence+'/'+lease.lease_id+'.'+r.format;if(snapshot.object_path!==path||!s||s.schema_version!==1||s.kind!=='operations_productivity_source'||s.org_id!==org||s.user_id!==j.requested_by||instant(s.generated_at).text!==s.generated_at||!Array.isArray(s.reports)||s.reports.length!==r.orders.length)fail();
 const seen=new Set();for(const report of s.reports){const expected=r.orders.find(o=>o.id===report?.order?.id);if(!expected||seen.has(expected.id)||report.order.org_id!==org||report.order.version!==expected.version)fail();seen.add(expected.id);}
 const metrics={...operationsProductivity(s.reports,{orgId:org,groupBy:r.group_by,from:r.from,to:r.to}),kind:'operations_productivity',user_id:j.requested_by,generated_at:s.generated_at,source_versions:s.reports.map(x=>({order_id:x.order.id,version:x.order.version}))};
 const model=productivityExportModel(metrics,{orgId:org,userId:j.requested_by,query:{order_ids:r.orders.map(o=>o.id).join(','),group_by:r.group_by,...(r.from?{from:r.from,to:r.to}:{})},setup:{orders:s.reports.map(x=>x.order),people:[],activities:[]},language:r.language,timeZone:r.time_zone});
 const bytes=Buffer.from(r.format==='csv'?productivityCsv(model):productivityXlsx(model));if(bytes.length<1||bytes.length>artifactLimit)fail('artifact_limit','54000');
 return {bytes,format:r.format,object_path:path,byte_size:bytes.length,sha256:hash(bytes),source_sha256:snapshot.source_sha256};
}
export async function verifiedDownload(storage,a,step){
 const r=await step(()=>storage.download(a.object_path));if(r.error||!r.data)fail('artifact_unavailable','57014');
 if(r.data.size!==a.byte_size||r.data.size>artifactLimit)fail('artifact_hash_conflict','PT409');
 const bytes=Buffer.from(await step(()=>r.data.arrayBuffer()));if(bytes.length!==a.byte_size||hash(bytes)!==a.sha256)fail('artifact_hash_conflict','PT409');return bytes;
}
export function createArtifactWorker(db,{org,actor,job,operation},step){
 const worker=workerId(operation,'worker');let lease;
 const rpc=async(name,args)=>{const r=await step(()=>{const c=db.rpc(name,{p_org:org,p_actor:actor,...args});return typeof c.abortSignal==='function'?c.abortSignal(step.signal):c;});if(r.error)throw r.error;if(Buffer.byteLength(JSON.stringify(r.data??null))>2100000)fail();return r.data;};
 const storage=db.storage.from(artifactBucket);
 const read=async()=>{const r=await rpc('read_operation_automation_artifact',{p_job:job});if(!exact(r,['schema_version','kind','org_id','user_id','job_id','artifact'])||r.schema_version!==1||r.kind!=='automation_artifact'||r.org_id!==org||r.user_id!==actor||r.job_id!==job)fail();return validateArtifact(r.artifact,org,job);};
 const control=async(action,stage,failure=null)=>{const r=await rpc('control_operation_automation',{p_job:job,p_operation:stage==='claim'?operation:workerId(operation,stage),p_command:{action,worker_id:worker,lease_id:action==='claim'?null:lease.lease_id,fence:action==='claim'?null:lease.fence,failure_code:failure}});if(r?.schema_version!==1||r.kind!=='automation_control_receipt'||r.org_id!==org||r.user_id!==actor||r.operation_id!==(stage==='claim'?operation:workerId(operation,stage))||r.action!==action)fail();if(r.execution?.state==='conflict')fail('source_version_conflict','40001');return r.execution;};
 const parameters=()=>({p_job:job,p_worker:worker,p_lease:lease.lease_id,p_fence:lease.fence});
 return {read,download:async()=>{const a=await read();return {artifact:a,bytes:await verifiedDownload(storage,a,step)};},run:async()=>{
  try{
   // Verify 7D is installed before consuming any 7C reservation or attempt.
   try{await read();}catch(e){if(e.code!=='P0002')throw e;}
   try{lease=validateLease(await control('claim','claim'),org,job,worker);}catch(e){if(e.code==='PT409'&&e.message==='terminal_state'){try{const a=await read();await verifiedDownload(storage,a,step);return a;}catch(other){if(other.code==='P0002')throw e;throw other;}}throw e;}
   let snapshot;
   try{snapshot=await rpc('prepare_operation_automation_artifact',parameters());}catch(e){if(e.code==='PT409'&&e.message==='stale_lease'){try{const a=await read();await verifiedDownload(storage,a,step);return a;}catch(other){if(other.code!=='P0002')throw other;}}throw e;}
   const data=renderArtifact(snapshot,org,actor,job,worker,lease);
   lease=validateLease(await control('renew','renew-before-upload'),org,job,worker);
   const upload=await step(()=>storage.upload(data.object_path,data.bytes,{contentType:artifactMime(data.format),upsert:false}));
   if(upload.error&&!['409','Duplicate','23505'].some(c=>[upload.error.statusCode,upload.error.error,upload.error.code].map(String).includes(c)))fail('storage_upload_failed','57014');
   await verifiedDownload(storage,data,step);
   lease=validateLease(await control('renew','renew-before-finish'),org,job,worker);
   const finishId=workerId(operation,'finish');const r=await rpc('finish_operation_automation_artifact',{...parameters(),p_operation:finishId,p_data:{sha256:data.sha256,byte_size:data.byte_size,source_sha256:data.source_sha256}});
   if(!exact(r,['schema_version','kind','org_id','user_id','job_id','operation_id','state','artifact'])||r.schema_version!==1||r.kind!=='automation_artifact_result'||r.org_id!==org||r.user_id!==actor||r.job_id!==job||r.operation_id!==finishId)fail();
   if(r.state==='conflict'&&r.artifact===null)fail('source_version_conflict','40001');if(r.state!=='succeeded')fail();
   const a=validateArtifact(r.artifact,org,job);if(a.object_path!==data.object_path||a.sha256!==data.sha256||a.source_sha256!==data.source_sha256||a.byte_size!==data.byte_size)fail();return a;
  }catch(e){
   if(lease&&!step.signal?.aborted){try{if(e.code==='40001')await control('renew','renew-source-conflict');else if(!['42501','PT409','P0002'].includes(e.code))await control('fail','fail',e.code==='57014'?'transient_storage':'permanent_invalid_source');}catch{/* Preserve original error; an uncertain completion is reconciled by reading its immutable artifact. */}}
   throw e;
  }
 }};
}
