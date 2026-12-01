import {createClient} from '@supabase/supabase-js';
import {identifyOperationsActor,operationsPreview} from '../operations/index.js';
import {uuid} from './contract.js';
import {createArtifactWorker,artifactMime} from './worker.js';
import {automationError} from './index.js';
import {cancelAutomation} from './cancel.js';
export function createAutomationWorkerHandler({makeDb,identify=identifyOperationsActor,preview=operationsPreview}){return async(req,res)=>{
 res.setHeader('Cache-Control','no-store, private');res.setHeader('Pragma','no-cache');res.setHeader('X-Content-Type-Options','nosniff');
 if(!preview())return res.status(404).json({error:'not_available'});
 if(!['GET','POST'].includes(req.method)){res.setHeader('Allow','GET, POST');return res.status(405).json({error:'method_not_allowed'});}
 const token=typeof req.headers?.authorization==='string'?/^Bearer (\S+)$/i.exec(req.headers.authorization)?.[1]:null;if(!token||token.length>8192)return res.status(401).json({error:'authentication_required'});
 if(req.headers?.['x-tracker-runtime']!==undefined)return res.status(403).json({error:'manager_required'});
 let org,job,operation,action;
 try{if(req.method==='POST'){
  if(Object.keys(req.query||{}).some(k=>k!=='route')||req.query?.route!==undefined&&req.query.route!=='automation-worker')throw Error();
  if(!/^application\/json(?:;|$)/i.test(req.headers?.['content-type']||''))return res.status(415).json({error:'json_required'});
  const raw=typeof req.body==='string'?req.body:JSON.stringify(req.body??null);if(Buffer.byteLength(raw)>4096)return res.status(413).json({error:'request_too_large'});
  const b=JSON.parse(raw);if(!b||Array.isArray(b)||Object.keys(b).length!==4||!['org_id','job_id','operation_id','action'].every(k=>Object.hasOwn(b,k))||!['run','cancel'].includes(b.action))throw Error();({org_id:org,job_id:job,operation_id:operation,action}=b);
 }else{const q=req.query||{};if(Object.keys(q).some(k=>!['route','org_id','job_id'].includes(k))||q.route!==undefined&&q.route!=='automation-worker')throw Error();({org_id:org,job_id:job}=q);}
 if(!uuid(org)||!uuid(job)||req.method==='POST'&&!uuid(operation))throw Error();org=org.toLowerCase();job=job.toLowerCase();operation=operation?.toLowerCase();
 }catch{return res.status(400).json({error:'invalid_request'});}
 const controller=new AbortController(),expires=Date.now()+45000;let timeout;
 async function step(fn){const left=expires-Date.now();if(left<=0||controller.signal.aborted)throw {code:'57014'};try{return await Promise.race([Promise.resolve().then(fn),new Promise((_,reject)=>{timeout=setTimeout(()=>{controller.abort();reject({code:'57014'});},Math.min(left,15000));})]);}finally{clearTimeout(timeout);}}
 step.signal=controller.signal;
 try{
  const db=makeDb(controller.signal),actor=await step(()=>identify(db,token,org,false));if(actor?.manager!==true||!uuid(actor.userId)||req.headers?.['x-automation-user']!==undefined&&req.headers['x-automation-user']!==actor.userId)return res.status(403).json({error:'forbidden'});
  if(action==='cancel'){const value=await cancelAutomation(db,{org,actor:actor.userId,job,operation},step);return res.status(200).json(value);}
  const worker=createArtifactWorker(db,{org,actor:actor.userId,job,operation},step);
  if(req.method==='GET'){const {artifact:a,bytes}=await worker.download();res.setHeader('Content-Type',artifactMime(a.format));res.setHeader('Content-Disposition',`attachment; filename="geofield-${job}.${a.format}"`);res.setHeader('Content-Length',String(bytes.length));res.setHeader('X-Content-SHA256',a.sha256);return res.status(200).send(bytes);}
  const a=await worker.run();return res.status(200).json({schema_version:1,kind:'automation_run',org_id:org,user_id:actor.userId,job_id:job,operation_id:operation,state:'succeeded',artifact:{id:a.id,format:a.format,byte_size:a.byte_size,sha256:a.sha256,source_sha256:a.source_sha256,verified_at:a.verified_at}});
 }catch(e){const m=e.code==='54000'||e.message==='export_limit'?{status:422,error:'artifact_limit'}:automationError(e,req.method==='POST');return res.status(m.status).json({error:e?.message==='artifact_hash_conflict'?'artifact_hash_conflict':m.error,...(m.retry_same_operation?{retry_same_operation:true}:{})});}finally{controller.abort();}
};}
export default createAutomationWorkerHandler({makeDb:signal=>createClient(process.env.SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false},global:{fetch:(url,options)=>fetch(url,{...options,signal:options?.signal?AbortSignal.any([signal,options.signal]):signal})}})});
