import {createClient} from '@supabase/supabase-js';
import {identifyOperationsActor,operationsPreview} from '../operations/index.js';
import {uuid} from '../../lib/automation-primitives.js';
import {scheduleReceipt} from '../../lib/automation-schedules.js';
import {automationError} from './index.js';
import {dispatchQuery,dispatchBody,dispatchCandidates} from './dispatch-contract.js';
const timeout=()=>Object.assign(Error('dispatch_timeout'),{code:'57014'});
// A late Auth/SQL promise must never start another mutation after timeout/disconnect.
async function bounded(start,signal,ms,onTimeout=()=>{}){
 let timer,stop;
 try{return await new Promise((resolve,reject)=>{
  stop=()=>reject(timeout());if(signal.aborted){stop();return;}signal.addEventListener('abort',stop,{once:true});
  timer=setTimeout(()=>{onTimeout();reject(timeout());},ms);
  Promise.resolve().then(()=>{if(signal.aborted)throw timeout();return start();}).then(resolve,reject);
 });}finally{clearTimeout(timer);if(stop)signal.removeEventListener('abort',stop);}
}
const missing=code=>['42883','42P01','PGRST202','PGRST205'].includes(code);
function rejection(e){
 const code=e?.code;
 // Only explicit database rejections prove this item did not commit. All other
 // failures, including malformed success receipts, have an uncertain outcome.
 const known=missing(code)||['42501','P0002','PT409','23505','23514','54000'].includes(code)||String(code||'').startsWith('22')||code==='40001'&&e.message==='source_version_conflict';
 const mapped=automationError(e,true);if(missing(code))mapped.error='dispatch_not_ready';if(code==='54000'){mapped.status=422;mapped.error='schedule_limit';}
 return {known,error:{code:known?mapped.error:'uncertain_result',http_status:known?mapped.status:503,retry_same_operation:!known},stop:!known||code==='42501'||missing(code)};
}
export function createAutomationDispatchHandler({makeDb,identify=identifyOperationsActor,preview=operationsPreview,deadlineMs=45000,itemTimeoutMs=12000}){return async(req,res)=>{
 res.setHeader('Cache-Control','no-store, private');res.setHeader('Pragma','no-cache');res.setHeader('X-Content-Type-Options','nosniff');
 if(!preview())return res.status(404).json({error:'not_available'});
 if(!['GET','POST'].includes(req.method)){res.setHeader('Allow','GET, POST');return res.status(405).json({error:'method_not_allowed'});}
 const token=typeof req.headers?.authorization==='string'?/^Bearer (\S+)$/i.exec(req.headers.authorization)?.[1]:null;
 if(!token||token.length>8192)return res.status(401).json({error:'authentication_required'});
 if(req.headers?.['x-tracker-runtime']!==undefined)return res.status(403).json({error:'manager_required'});
 const write=req.method==='POST';let q;
 try{if(write){
  if(Object.keys(req.query||{}).some(k=>k!=='route')||req.query?.route!==undefined&&req.query.route!=='automation-dispatch')throw Error();
  if(!/^application\/json(?:;|$)/i.test(req.headers?.['content-type']||''))return res.status(415).json({error:'json_required'});
  const raw=typeof req.body==='string'?req.body:JSON.stringify(req.body??null);if(Buffer.byteLength(raw)>8192)return res.status(413).json({error:'request_too_large'});q=dispatchBody(JSON.parse(raw));
 }else q=dispatchQuery(req.query);}catch{return res.status(400).json({error:'invalid_request'});}
 const controller=new AbortController(),deadline=Date.now()+deadlineMs,stop=()=>controller.abort();const timer=setTimeout(stop,deadlineMs);
 req.once?.('aborted',stop);res.once?.('close',stop);
 if(req.aborted||res.destroyed||res.writableEnded)stop();
 try{
  const db=makeDb(controller.signal),actor=await bounded(()=>identify(db,token,q.org,false),controller.signal,deadlineMs,stop);
  if(controller.signal.aborted)throw timeout();if(actor?.manager!==true||!uuid(actor.userId)||req.headers?.['x-automation-user']!==undefined&&req.headers['x-automation-user']!==actor.userId)throw Object.assign(Error('forbidden'),{code:'42501'});
  async function rpc(name,args){
   if(controller.signal.aborted)throw timeout();const left=deadline-Date.now();if(left<=0)throw timeout();
   const c=new AbortController(),cancel=()=>c.abort();controller.signal.addEventListener('abort',cancel,{once:true});
   try{return await bounded(()=>{if(controller.signal.aborted)throw timeout();const call=db.rpc(name,args);return typeof call.abortSignal==='function'?call.abortSignal(c.signal):call;},c.signal,Math.min(itemTimeoutMs,left),cancel);}finally{controller.signal.removeEventListener('abort',cancel);}
  }
  if(!write){const r=await rpc('read_operation_automation_dispatch_candidates',{p_org:q.org,p_actor:actor.userId,p_limit:q.limit});if(r.error)throw r.error;if(Buffer.byteLength(JSON.stringify(r.data??null))>100000)throw Error('invalid_source');return res.status(200).json(dispatchCandidates(r.data,q.org,actor.userId,q.limit));}
  const results=[];let stopped=false;
  for(const item of q.items){
   if(stopped||controller.signal.aborted||deadline-Date.now()<=1000){stopped=true;results.push({item,outcome:'not_attempted',receipt:null,error:null});continue;}
   const command={action:'dispatch',schedule_id:item.schedule_id,expected_version:item.expected_version};
   try{
    const r=await rpc('write_operation_automation_schedule',{p_org:q.org,p_actor:actor.userId,p_operation:item.operation_id,p_command:command});if(r.error)throw r.error;
    if(Buffer.byteLength(JSON.stringify(r.data??null))>20000)throw Error('invalid_source');
    const receipt=scheduleReceipt(r.data,q.org,actor.userId,{operation:item.operation_id,command});
    results.push({item,outcome:'confirmed',receipt,error:null});
   }catch(e){const failure=rejection(e);results.push({item,outcome:failure.known?'rejected':'uncertain',receipt:null,error:failure.error});if(failure.stop)stopped=true;}
  }
  // This is a report of per-item receipts, not an atomic or persisted batch receipt.
  return res.status(200).json({schema_version:1,kind:'automation_dispatch_batch',org_id:q.org,user_id:actor.userId,execution_enabled:false,atomic:false,retry_mode:'same_operations',stopped,results});
 }catch(e){const mapped=automationError(e,false);if(missing(e?.code))mapped.error='dispatch_not_ready';const {status,...body}=mapped;return res.status(status).json(body);
 }finally{clearTimeout(timer);controller.abort();req.removeListener?.('aborted',stop);res.removeListener?.('close',stop);}
};}
export default createAutomationDispatchHandler({makeDb:signal=>createClient(process.env.SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false},global:{fetch:(url,options)=>fetch(url,{...options,signal:options?.signal?AbortSignal.any([signal,options.signal]):signal})}})});
