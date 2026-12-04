import crypto from 'node:crypto';
import {createClient} from '@supabase/supabase-js';
import {identifyOperationsActor,operationsPreview} from '../operations/index.js';
import {validateShiftCapture} from '../../lib/shift-captures.js';
import {uuid} from '../../lib/automation-primitives.js';
const allowedErrors=new Set(['forbidden','module_disabled','invalid_request','invalid_capture_time','invalid_capture_location','operation_conflict','version_conflict','capture_conflict','capture_sequence_conflict','invalid_state','not_found']);
export function captureError(e){
 if(['42883','42P01','42703','PGRST202','PGRST205'].includes(e?.code))return [503,'shift_captures_not_ready'];
 if(['AbortError','TimeoutError'].includes(e?.name)||['55P03','57014','40P01','40001'].includes(e?.code))return [503,'retry_later'];
 const status=e?.code==='42501'?403:['PT409','23505'].includes(e?.code)?409:e?.code==='P0002'?404:String(e?.code||'').startsWith('22')||['23502','23503','23514'].includes(e?.code)?422:500;
 return [status,allowedErrors.has(e?.message)?e.message:'request_failed'];
}
import {captureResponse,capturePlansResponse} from '../../lib/shift-capture-responses.js';
export {captureResponse};
export function createShiftCapturesHandler({makeDb,identify=identifyOperationsActor,preview=operationsPreview}){return async(req,res)=>{
 res.setHeader('Cache-Control','no-store, private');res.setHeader('X-Content-Type-Options','nosniff');
 if(!preview())return res.status(404).json({error:'not_available'});
 if(!['GET','POST'].includes(req.method)){res.setHeader('Allow','GET, POST');return res.status(405).json({error:'method_not_allowed'});}
 const token=typeof req.headers?.authorization==='string'?/^Bearer (\S+)$/i.exec(req.headers.authorization)?.[1]:null;
 if(!token||token.length>8192)return res.status(401).json({error:'authentication_required'});
 const runtimeHeader=req.headers?.['x-tracker-runtime'];
 if(runtimeHeader!==undefined&&runtimeHeader!=='1')return res.status(400).json({error:'invalid_request'});
 let org,operation,shift,data,plans=false,cursor;
 try{
  const q=req.query||{};
  if(q.route!==undefined&&q.route!=='shift-captures')throw Error();
  if(req.method==='POST'){
   if(Object.keys(q).some(k=>k!=='route'))throw Error();
   if(!/^application\/json(?:;|$)/i.test(req.headers?.['content-type']||''))return res.status(415).json({error:'json_required'});
   const raw=typeof req.body==='string'?req.body:JSON.stringify(req.body??null);
   if(Buffer.byteLength(raw,'utf8')>8192)return res.status(413).json({error:'request_too_large'});
   const v=validateShiftCapture(JSON.parse(raw));org=v.org_id;operation=v.operation_id;data=v.data;shift=data.shift_plan_id;
  }else if(q.mode==='plans'){
   if(req.body!==undefined&&req.body!==null&&req.body!==''||Object.keys(q).some(k=>!['route','org_id','mode','cursor'].includes(k))||Object.values(q).some(x=>typeof x!=='string')||!uuid(q.org_id)||q.cursor!==undefined&&!uuid(q.cursor))throw Error();
   org=q.org_id.toLowerCase();plans=true;cursor=q.cursor?.toLowerCase();
  }else{
   if(req.body!==undefined&&req.body!==null&&req.body!==''||Object.keys(q).some(k=>!['route','org_id','shift_plan_id','operation_id'].includes(k))||Object.values(q).some(x=>typeof x!=='string')||!uuid(q.org_id)||(q.shift_plan_id===undefined)===(q.operation_id===undefined)||(q.shift_plan_id!==undefined&&!uuid(q.shift_plan_id))||(q.operation_id!==undefined&&!uuid(q.operation_id)))throw Error();
   org=q.org_id.toLowerCase();operation=q.operation_id?.toLowerCase();shift=q.shift_plan_id?.toLowerCase();
  }
 }catch{return res.status(400).json({error:'invalid_request'});}
 const runtime=runtimeHeader==='1',signal=AbortSignal.timeout(25000);
 try{
  const db=makeDb(signal),actor=await identify(db,token,org,runtime);
  if(!actor||!uuid(actor.userId)||runtime&&actor.manager||req.headers?.['x-shifts-user']!==undefined&&req.headers['x-shifts-user']!==actor.userId)return res.status(403).json({error:'forbidden'});
  const common={p_org:org,p_actor:actor.userId,p_runtime_hash:runtime?crypto.createHash('sha256').update(token).digest('hex'):null};
  const r=await db.rpc(plans?'list_shift_capture_plans':req.method==='POST'?'save_shift_capture':'read_shift_captures',plans?{...common,p_cursor:cursor??null}:req.method==='POST'?{...common,p_operation:operation,p_data:data}:{...common,p_shift:shift??null,p_operation:operation??null}).abortSignal(signal);
  if(r.error)throw r.error;
  let result;try{result=plans?capturePlansResponse(r.data,org,actor.userId):captureResponse(r.data,org,actor.userId,{shift,operation,data});}catch{return res.status(503).json({error:'invalid_response'});}
  return res.status(200).json(result);
 }catch(e){const [status,error]=captureError(e);return res.status(status).json({error});}
};}
export default createShiftCapturesHandler({makeDb:signal=>createClient(process.env.SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false},global:{fetch:(url,options)=>fetch(url,{...options,signal})}})});
