import {createClient} from '@supabase/supabase-js';
import {identifyOperationsActor,operationsPreview} from '../operations/index.js';
import {deliveryBody,deliveryQuery,deliveryRead} from '../../lib/automation-internal-delivery-http.js';
import {internalReportReceipt} from '../../lib/automation-internal-delivery-receipt.js';
const timeout=()=>Object.assign(Error('timeout'),{code:'57014'});
function bounded(start,signal){return new Promise((resolve,reject)=>{const abort=()=>reject(timeout());if(signal.aborted)return abort();signal.addEventListener('abort',abort,{once:true});Promise.resolve().then(()=>{if(signal.aborted)throw timeout();return start();}).then(resolve,reject).finally(()=>signal.removeEventListener('abort',abort));});}
export function createInternalDeliveryHandler({makeDb,identify=identifyOperationsActor,preview=operationsPreview,deadlineMs=25000}){return async(req,res)=>{
 res.setHeader('Cache-Control','no-store, private');res.setHeader('Pragma','no-cache');res.setHeader('X-Content-Type-Options','nosniff');
 if(!preview())return res.status(404).json({error:'not_available'});
 if(!['GET','POST'].includes(req.method)){res.setHeader('Allow','GET, POST');return res.status(405).json({error:'method_not_allowed'});}
 const token=typeof req.headers?.authorization==='string'?/^Bearer (\S+)$/i.exec(req.headers.authorization)?.[1]:null;
 if(!token||token.length>8192)return res.status(401).json({error:'authentication_required'});
 if(req.headers?.['x-tracker-runtime']!==undefined)return res.status(403).json({error:'manager_required'});
 let q;const write=req.method==='POST';try{
  if((req.url?.length||0)>2048)throw Error();
  if(write){if(Object.keys(req.query||{}).some(k=>k!=='route')||req.query?.route!==undefined&&req.query.route!=='report-deliveries')throw Error();if(!/^application\/json(?:;|$)/i.test(req.headers?.['content-type']||''))return res.status(415).json({error:'json_required'});const raw=typeof req.body==='string'?req.body:JSON.stringify(req.body??null);if(Buffer.byteLength(raw)>26000)return res.status(413).json({error:'request_too_large'});q=deliveryBody(JSON.parse(raw));}
  else {if(req.body!==undefined&&req.body!==null&&req.body!==''&&JSON.stringify(req.body)!=='{}')throw Error();q=deliveryQuery(req.query);}
 }catch{return res.status(400).json({error:'invalid_request'});}
 const controller=new AbortController(),stop=()=>controller.abort(),timer=setTimeout(stop,deadlineMs);req.once?.('aborted',stop);res.once?.('close',stop);if(req.aborted||res.destroyed||res.writableEnded)stop();let attempted=false,received=false;
 try{const db=makeDb(controller.signal),actor=await bounded(()=>identify(db,token,q.org,false),controller.signal);
  if(actor?.manager!==true||typeof actor.userId!=='string'||! /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(actor.userId)||req.headers?.['x-automation-user']!==undefined&&req.headers['x-automation-user']!==actor.userId)throw {code:'42501'};
  if(write){if((q.kind==='delivery'?q.plan.sender_id:q.plan.recipient_id)!==actor.userId)throw {code:'42501'};}
  let rpc,args={p_org:q.org,p_actor:actor.userId};
  if(write){rpc=q.kind==='delivery'?'assign_internal_report_delivery':'acknowledge_internal_report_delivery';Object.assign(args,{p_operation:q.operation,p_plan:q.plan});}
  else if(q.mode==='operation'){rpc='recover_internal_report_delivery';Object.assign(args,{p_kind:q.kind,p_operation:q.operation_id});}
  else if(q.mode==='recipients'){rpc='read_internal_report_recipients';args.p_after=q.after||null;}
  else {rpc='read_internal_report_deliveries';Object.assign(args,{p_mode:q.mode,p_id:q.id||null,p_before_at:q.before_at||null,p_before_id:q.before_id||null});}
  const result=await bounded(()=>{attempted=true;const call=db.rpc(rpc,args);return typeof call.abortSignal==='function'?call.abortSignal(controller.signal):call;},controller.signal);
  if(result.error)throw result.error;received=true;if(Buffer.byteLength(JSON.stringify(result.data??null))>600000)throw Error('invalid_response');
  const output=(write?internalReportReceipt(result.data,{org:q.org,user:actor.userId,kind:q.kind,operation:q.operation,plan:q.plan}):deliveryRead(result.data,{org:q.org,user:actor.userId,query:q})),confirmed=await bounded(()=>identify(db,token,q.org,false),controller.signal);
  if(confirmed?.manager!==true||confirmed.userId!==actor.userId)throw {code:'42501'};
  if(!req.aborted&&!res.destroyed&&!res.writableEnded)return res.status(200).json(output);
 }catch(e){if(req.aborted||res.destroyed||res.writableEnded)return;
  const missing=['42P01','42883','PGRST202','PGRST205'].includes(e?.code),denied=e?.code==='42501',conflict=['PT409','23505'].includes(e?.code)||e?.code==='40001'&&e.message==='source_version_conflict',invalid=String(e?.code||'').startsWith('22')||['23502','23503','23514'].includes(e?.code),limit=e?.code==='54000',known=missing||denied||conflict||invalid||limit||e?.code==='P0002';
  const allowed=new Set(['operation_conflict','delivery_already_assigned','acknowledgement_already_recorded','artifact_conflict']);
  if(write&&received&&denied)return res.status(403).json({error:'forbidden',retry_same_operation:true});
  if(write&&attempted&&!known)return res.status(503).json({error:'uncertain_result',retry_same_operation:true});
  const status=missing?503:denied?403:conflict?409:e?.code==='P0002'?404:invalid||limit?422:503;
  return res.status(status).json({error:missing?'automation_not_ready':denied?'forbidden':conflict?(allowed.has(e.message)?e.message:'operation_conflict'):limit?'invalid_request':invalid?'invalid_request':e?.code==='P0002'?'not_found':['57014','55P03','40001','40P01'].includes(e?.code)?'retry_later':'invalid_response'});
 }finally{clearTimeout(timer);controller.abort();req.removeListener?.('aborted',stop);res.removeListener?.('close',stop);}
};}
export default createInternalDeliveryHandler({makeDb:signal=>createClient(process.env.SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false},global:{fetch:(url,options)=>fetch(url,{...options,signal:options?.signal?AbortSignal.any([signal,options.signal]):signal})}})});
