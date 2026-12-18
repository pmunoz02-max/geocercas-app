import {uuid} from './contract.js';
import {workerId,createArtifactWorker,artifactBucket,artifactLimit,validateArtifact} from './worker.js';

const failure=(message,code='PT409')=>Object.assign(Error(message),{code});
const exact=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const stoppedStates=new Set(['disabled','busy','empty','budget','stale']);
function reservation(value,org){
 if(!exact(value,['state','run'])||!['claimed','running','succeeded','attention',...stoppedStates].includes(value.state))throw failure('invalid_reservation');
 if(stoppedStates.has(value.state)){if(value.run!==null)throw failure('invalid_reservation');return value;}
 const r=value.run;
 if(!exact(r,['id','org_id','actor_id','job_id','worker_operation','lease_id','lease_until','status','attempts','policy_version'])||r.org_id!==org||!['id','actor_id','worker_operation','lease_id'].every(k=>uuid(r[k]))||!(uuid(r.job_id)||r.status==='attention'&&r.job_id===null)||!['running','succeeded','attention'].includes(r.status)||!Number.isInteger(r.attempts)||r.attempts<1||r.attempts>3||typeof r.policy_version!=='string'||! /^[1-9]\d{0,18}$/.test(r.policy_version)||!Number.isFinite(Date.parse(r.lease_until))||value.state==='claimed'&&r.status!=='running'||value.state!=='claimed'&&value.state!==r.status)throw failure('invalid_reservation');
 return value;
}

// No personal session, browser, public route or timer is needed. The caller supplies
// one durable wake UUID; the private database policy supplies the delegated actor.
export async function runUnattendedWake(db,{org,wake,maxJobs=1,deadlineMs=45000,signal,now=Date.now}, {worker=createArtifactWorker}={}){
 if(!uuid(org)||!uuid(wake)||!Number.isInteger(maxJobs)||maxJobs<1||maxJobs>5||!Number.isInteger(deadlineMs)||deadlineMs<100||deadlineMs>45000)throw failure('invalid_request','22023');
 org=org.toLowerCase();wake=wake.toLowerCase();
 const abort=new AbortController(),end=now()+deadlineMs;
 const cancel=()=>abort.abort();signal?.addEventListener('abort',cancel,{once:true});if(signal?.aborted)cancel();
 const timer=setTimeout(cancel,deadlineMs);const results=[];
 const check=()=>{if(abort.signal.aborted||now()>=end)throw failure('unattended_timeout','57014');};
 async function step(start){
  check();let listener;
  try{return await Promise.race([
   Promise.resolve().then(()=>{check();return start();}),
   new Promise((_,reject)=>{listener=()=>reject(failure('unattended_timeout','57014'));abort.signal.addEventListener('abort',listener,{once:true});if(abort.signal.aborted)listener();})
  ]);}finally{if(listener)abort.signal.removeEventListener('abort',listener);}
 }
 step.signal=abort.signal;
 async function rpc(name,args){
  const r=await step(()=>{const call=db.rpc(name,args);return typeof call.abortSignal==='function'?call.abortSignal(abort.signal):call;});
  if(r?.error)throw r.error;if(!r||Buffer.byteLength(JSON.stringify(r.data??null))>2100000)throw failure('invalid_source');return r.data;
 }
 try{
  for(let index=0;index<maxJobs;index++){
   check();let claim;
   try{claim=reservation(await rpc('claim_operation_unattended',{p_org:org,p_operation:workerId(wake,'unattended:'+index)}),org);}
   catch{return {state:'uncertain',results};} // May have committed: retry this SAME wake.
   if(stoppedStates.has(claim.state))return {state:claim.state,results};
   const run=claim.run;
   if(claim.state!=='claimed'){results.push({run:run.id,state:run.status});if(run.status==='attention')return {state:'attention',results};continue;}
   async function gated(name,args={}){
    return rpc('step_operation_unattended',{p_org:org,p_run:run.id,p_lease:run.lease_id,p_name:name,p_args:args});
   }
   // All domain RPCs go through a transactional policy+lease wrapper. Never give
   // createArtifactWorker the raw privileged RPC client for this path.
   const names=new Set(['read_operation_automation_artifact','control_operation_automation','prepare_operation_automation_artifact','finish_operation_automation_artifact']);
   const scoped={rpc:async(name,args)=>{
    if(!names.has(name)||args.p_org!==org||args.p_actor!==run.actor_id||args.p_job!==run.job_id)throw failure('invalid_worker_scope');
    const {p_org,p_actor,p_job,...rest}=args;
    try{return {data:await gated(name,rest)};}catch(error){return {error};}
   },storage:{from:bucket=>{
    if(bucket!==artifactBucket)throw failure('invalid_bucket');const storage=db.storage.from(bucket);
    const prefix=org+'/'+run.job_id+'/';
    const allowed=path=>typeof path==='string'&&path.startsWith(prefix)&&/^[1-3]\/[0-9a-f-]{36}\.(csv|xlsx)$/.test(path.slice(prefix.length));
    return {
     upload:async(path,bytes,options)=>{
      if(!allowed(path)||!Buffer.isBuffer(bytes)||bytes.length<1||bytes.length>artifactLimit||options?.upsert!==false)throw failure('invalid_upload');
      await gated('gate');check();return step(()=>storage.upload(path,bytes,options));
     },
     download:async path=>{if(!allowed(path))throw failure('invalid_download');await gated('gate');check();return step(()=>storage.download(path));}
    };
   }}};
   try{
    // Recovery first: a prior finish may have committed before the host died.
    let artifact;
    try{const read=await gated('read_operation_automation_artifact');artifact=validateArtifact(read?.artifact,org,run.job_id);await worker(scoped,{org,actor:run.actor_id,job:run.job_id,operation:run.worker_operation},step).download();}
    catch(error){if(error?.code!=='P0002')throw error;artifact=await worker(scoped,{org,actor:run.actor_id,job:run.job_id,operation:run.worker_operation},step).run();}
    artifact=validateArtifact(artifact,org,run.job_id);
    const completed=await gated('complete');const stored=validateArtifact(completed?.artifact,org,run.job_id);
    if(stored.id!==artifact.id||stored.sha256!==artifact.sha256||stored.byte_size!==artifact.byte_size)throw failure('invalid_completion');
    results.push({run:run.id,state:'succeeded',artifact:{id:artifact.id,byte_size:artifact.byte_size,sha256:artifact.sha256}});
   }catch{
    // Do not create a second job, refund budget, delete bytes or mark SQL failure
    // after an uncertain finish. Reservation expiry allows bounded recovery.
    results.push({run:run.id,state:'uncertain'});return {state:'uncertain',results};
   }
  }
  return {state:'bounded',results};
 }finally{clearTimeout(timer);abort.abort();signal?.removeEventListener('abort',cancel);}
}
