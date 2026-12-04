import {createClient} from '@supabase/supabase-js';
import {identifyOperationsActor,operationsPreview} from '../operations/index.js';
import {uuid} from '../../lib/automation-primitives.js';
import {triggerQuery,triggerResponse} from '../../lib/automation-trigger.js';
const timeout=()=>Object.assign(Error('read_timeout'),{code:'57014'});
function bounded(start,signal){return new Promise((resolve,reject)=>{const stop=()=>reject(timeout());if(signal.aborted){stop();return;}signal.addEventListener('abort',stop,{once:true});Promise.resolve().then(()=>{if(signal.aborted)throw timeout();return start();}).then(resolve,reject).finally(()=>signal.removeEventListener('abort',stop));});}
export function createAutomationTriggerHandler({makeDb,identify=identifyOperationsActor,preview=operationsPreview,deadlineMs=25000}){return async(req,res)=>{
 res.setHeader('Cache-Control','no-store, private');res.setHeader('Pragma','no-cache');res.setHeader('X-Content-Type-Options','nosniff');
 if(!preview())return res.status(404).json({error:'not_available'});
 if(req.method!=='GET'){res.setHeader('Allow','GET');return res.status(405).json({error:'method_not_allowed'});}
 const token=typeof req.headers?.authorization==='string'?/^Bearer (\S+)$/i.exec(req.headers.authorization)?.[1]:null;
 if(!token||token.length>8192)return res.status(401).json({error:'authentication_required'});
 if(req.headers?.['x-tracker-runtime']!==undefined)return res.status(403).json({error:'manager_required'});
 let q;try{if((req.url?.length||0)>2048||req.body!==undefined&&req.body!==null&&req.body!=='')throw Error();q=triggerQuery(req.query);}catch{return res.status(400).json({error:'invalid_request'});}
 const c=new AbortController(),stop=()=>c.abort(),timer=setTimeout(stop,deadlineMs);req.once?.('aborted',stop);res.once?.('close',stop);if(req.aborted||res.destroyed||res.writableEnded)stop();
 try{
  const db=makeDb(c.signal),actor=await bounded(()=>identify(db,token,q.org,false),c.signal);
  if(!actor?.manager||!uuid(actor.userId)||req.headers?.['x-automation-user']!==undefined&&req.headers['x-automation-user']!==actor.userId)throw Object.assign(Error(),{code:'42501'});
  const args=q.mode==='health'?{p_org:q.org,p_actor:actor.userId}:{p_org:q.org,p_actor:actor.userId,p_mode:q.mode,p_tick:q.id||null,p_before:q.before||null,p_cutoff:q.cutoff||null,p_limit:q.limit||20};
  const r=await bounded(()=>{const call=db.rpc(q.mode==='health'?'read_operation_automation_health':'read_operation_automation_trigger',args);return typeof call.abortSignal==='function'?call.abortSignal(c.signal):call;},c.signal);
  if(c.signal.aborted)throw timeout();if(r.error)throw r.error;if(Buffer.byteLength(JSON.stringify(r.data??null))>131072)throw Error('invalid_source');
  return res.status(200).json(triggerResponse(r.data,q,actor.userId));
 }catch(e){if(req.aborted||res.destroyed||res.writableEnded)return;const missing=['42883','42P01','PGRST202','PGRST205'].includes(e?.code);
  return res.status(e?.code==='42501'?403:e?.code==='P0002'?404:String(e?.code||'').startsWith('22')?400:503).json({error:e?.code==='42501'?'forbidden':e?.code==='P0002'?'not_found':missing?'trigger_not_ready':String(e?.code||'').startsWith('22')?'invalid_request':'read_failed'});
 }finally{clearTimeout(timer);c.abort();req.removeListener?.('aborted',stop);res.removeListener?.('close',stop);}
};}
export default createAutomationTriggerHandler({makeDb:signal=>createClient(process.env.SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false},global:{fetch:(url,options)=>fetch(url,{...options,signal:options?.signal?AbortSignal.any([signal,options.signal]):signal})}})});
