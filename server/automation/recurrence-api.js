import {createClient} from '@supabase/supabase-js';
import {identifyOperationsActor,operationsPreview} from '../operations/index.js';
import {uuid} from '../../lib/automation-primitives.js';
import {automationError} from './index.js';
import {recurrenceQuery,recurrenceResponse,recurrenceBody,recurrenceReceipt} from './recurrence-contract.js';
const timeout=()=>Object.assign(Error('recurrence_timeout'),{code:'57014'});
function bounded(start,signal){return new Promise((resolve,reject)=>{
 const stop=()=>reject(timeout());if(signal.aborted){stop();return;}signal.addEventListener('abort',stop,{once:true});
 Promise.resolve().then(()=>{if(signal.aborted)throw timeout();return start();}).then(resolve,reject).finally(()=>signal.removeEventListener('abort',stop));
});}
export function createAutomationRecurrenceHandler({makeDb,identify=identifyOperationsActor,preview=operationsPreview,deadlineMs=25000}){return async(req,res)=>{
 res.setHeader('Cache-Control','no-store, private');res.setHeader('Pragma','no-cache');res.setHeader('X-Content-Type-Options','nosniff');
 if(!preview())return res.status(404).json({error:'not_available'});
 if(!['GET','POST'].includes(req.method)){res.setHeader('Allow','GET, POST');return res.status(405).json({error:'method_not_allowed'});}
 const token=typeof req.headers?.authorization==='string'?/^Bearer (\S+)$/i.exec(req.headers.authorization)?.[1]:null;
 if(!token||token.length>8192)return res.status(401).json({error:'authentication_required'});
 if(req.headers?.['x-tracker-runtime']!==undefined)return res.status(403).json({error:'manager_required'});
 const write=req.method==='POST';let q;
 try{if((req.url?.length||0)>2048)throw Error();if(write){
  if(Object.keys(req.query||{}).some(k=>k!=='route')||req.query?.route!==undefined&&req.query.route!=='automation-recurrences')throw Error();
  if(!/^application\/json(?:;|$)/i.test(req.headers?.['content-type']||''))return res.status(415).json({error:'json_required'});
  const raw=typeof req.body==='string'?req.body:JSON.stringify(req.body??null);if(Buffer.byteLength(raw)>8192)return res.status(413).json({error:'request_too_large'});q=recurrenceBody(JSON.parse(raw));
 }else q=recurrenceQuery(req.query);}catch{return res.status(400).json({error:'invalid_request'});}
 const c=new AbortController(),stop=()=>c.abort(),timer=setTimeout(stop,deadlineMs);req.once?.('aborted',stop);res.once?.('close',stop);
 if(req.aborted||res.destroyed||res.writableEnded)stop();
 let attempted=false;try{
  const db=makeDb(c.signal),actor=await bounded(()=>identify(db,token,q.org,false),c.signal);
  if(c.signal.aborted)throw timeout();
  if(actor?.manager!==true||!uuid(actor.userId)||req.headers?.['x-automation-user']!==undefined&&req.headers['x-automation-user']!==actor.userId)throw Object.assign(Error('forbidden'),{code:'42501'});
  const name=write?'write_operation_automation_recurrence':q.mode==='operation'?'read_operation_automation_recurrence_operation':q.mode==='projection'?'resolve_operation_automation_recurrence':'read_operation_automation_recurrences';
  const args=write?{p_org:q.org,p_actor:actor.userId,p_operation:q.operation,p_command:q.command}:q.mode==='operation'?{p_org:q.org,p_actor:actor.userId,p_operation:q.id}:q.mode==='projection'?{p_org:q.org,p_actor:actor.userId,p_id:q.id,p_from:q.from,p_days:q.days,p_limit:q.limit}:{p_org:q.org,p_actor:actor.userId,p_id:q.id??null,p_after:q.after??null,p_limit:q.limit??25};
  const result=await bounded(()=>{attempted=true;const call=db.rpc(name,args);return typeof call.abortSignal==='function'?call.abortSignal(c.signal):call;},c.signal);
  if(c.signal.aborted)throw timeout();if(result.error)throw result.error;
  if(Buffer.byteLength(JSON.stringify(result.data??null))>250000)throw Error('invalid_source');
  return res.status(200).json(write?recurrenceReceipt(result.data,q.org,actor.userId,{operation:q.operation,command:q.command}):recurrenceResponse(result.data,q,actor.userId));
 }catch(e){if(req.aborted||res.destroyed||res.writableEnded)return;
  const missing=['42883','42P01','PGRST202','PGRST205'].includes(e?.code),known=missing||['42501','P0002','PT409','23505','23514','54000'].includes(e?.code)||String(e?.code||'').startsWith('22')||e?.code==='40001'&&e?.message==='source_version_conflict';
  const mapped=write&&attempted&&!known?{status:503,error:'uncertain_result',retry_same_operation:true}:automationError(e,false);
  if(missing)mapped.error='recurrences_not_ready';if(e?.code==='54000'){mapped.status=422;mapped.error='recurrence_limit';}const {status,...body}=mapped;return res.status(status).json(body);
 }finally{clearTimeout(timer);c.abort();req.removeListener?.('aborted',stop);res.removeListener?.('close',stop);}
};}
export default createAutomationRecurrenceHandler({makeDb:signal=>createClient(process.env.SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false},global:{fetch:(url,options)=>fetch(url,{...options,signal:options?.signal?AbortSignal.any([signal,options.signal]):signal})}})});
