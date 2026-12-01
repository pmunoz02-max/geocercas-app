import {createClient} from '@supabase/supabase-js';
import {identifyOperationsActor,operationsPreview} from '../operations/index.js';
import {uuid} from '../../lib/automation-primitives.js';
import {automationError} from './index.js';
import {scheduleBody,scheduleQuery,scheduleReceipt,scheduleDetail,scheduleList} from './schedule-contract.js';
export function createAutomationScheduleHandler({makeDb,identify=identifyOperationsActor,preview=operationsPreview}){return async(req,res)=>{
 res.setHeader('Cache-Control','no-store, private');res.setHeader('Pragma','no-cache');res.setHeader('X-Content-Type-Options','nosniff');
 if(!preview())return res.status(404).json({error:'not_available'});
 if(!['GET','POST'].includes(req.method)){res.setHeader('Allow','GET, POST');return res.status(405).json({error:'method_not_allowed'});}
 const token=typeof req.headers?.authorization==='string'?/^Bearer (\S+)$/i.exec(req.headers.authorization)?.[1]:null;if(!token||token.length>8192)return res.status(401).json({error:'authentication_required'});
 if(req.headers?.['x-tracker-runtime']!==undefined)return res.status(403).json({error:'manager_required'});
 const write=req.method==='POST';let q;
 try{if(write){if(Object.keys(req.query||{}).some(k=>k!=='route')||req.query?.route!==undefined&&req.query.route!=='automation-schedules')throw Error();if(!/^application\/json(?:;|$)/i.test(req.headers?.['content-type']||''))return res.status(415).json({error:'json_required'});const raw=typeof req.body==='string'?req.body:JSON.stringify(req.body??null);if(Buffer.byteLength(raw)>8192)return res.status(413).json({error:'request_too_large'});q=scheduleBody(JSON.parse(raw));}else q=scheduleQuery(req.query);}catch{return res.status(400).json({error:'invalid_request'});}
 const controller=new AbortController();let timer;
 try{const value=await Promise.race([(async()=>{
  const db=makeDb(controller.signal),actor=await identify(db,token,q.org,false);if(controller.signal.aborted)throw Object.assign(Error('schedule_timeout'),{code:'57014'});if(actor?.manager!==true||!uuid(actor.userId)||req.headers?.['x-automation-user']!==undefined&&req.headers['x-automation-user']!==actor.userId||q.owner&&q.owner!==actor.userId)throw Object.assign(Error('forbidden'),{code:'42501'});
  const call=write?db.rpc('write_operation_automation_schedule',{p_org:q.org,p_actor:actor.userId,p_operation:q.operation,p_command:q.command}):db.rpc('read_operation_automation_schedule',{p_org:q.org,p_actor:actor.userId,p_mode:q.mode,p_id:q.id,p_cursor:q.cursor});
  const result=await(typeof call.abortSignal==='function'?call.abortSignal(AbortSignal.any([controller.signal,AbortSignal.timeout(20000)])):call);if(result.error)throw result.error;if(Buffer.byteLength(JSON.stringify(result.data??null))>1000000)throw Error('invalid_source');
  return write?scheduleReceipt(result.data,q.org,actor.userId,{operation:q.operation,command:q.command}):q.mode==='operation'?scheduleReceipt(result.data,q.org,actor.userId,{operation:q.id}):q.mode==='schedule'?scheduleDetail(result.data,q.org,actor.userId,q.id):scheduleList(result.data,q.org,actor.userId,q.cursor);
 })(),new Promise((_,reject)=>{timer=setTimeout(()=>{controller.abort();reject(Object.assign(Error('schedule_timeout'),{code:'57014'}));},30000);})]);return res.status(200).json(value);
 }catch(e){const mapped=automationError(e,write);if(mapped.error==='automation_not_ready')mapped.error='schedules_not_ready';if(e.code==='54000'){mapped.status=422;mapped.error='schedule_limit';delete mapped.retry_same_operation;}const {status,...body}=mapped;return res.status(status).json(body);}finally{clearTimeout(timer);controller.abort();}
};}
export default createAutomationScheduleHandler({makeDb:signal=>createClient(process.env.SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false},global:{fetch:(url,options)=>fetch(url,{...options,signal:options?.signal?AbortSignal.any([signal,options.signal]):signal})}})});
