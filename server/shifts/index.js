import {createClient} from '@supabase/supabase-js';
import {operationsPreview} from '../operations/index.js';
import {identifyCoverageActor} from '../gps-coverage/index.js';
import {uuid} from '../api-lib/visits.js';
import {validateShiftPlan} from '../../lib/shift-plans.js';
const planFields=['personal_id','work_order_id','title','time_zone','planned_start','planned_end','planned_break_minutes','late_grace_minutes'];
const actions=new Set(['create','update','publish','cancel']);
const safeErrors=new Set(['forbidden','module_disabled','invalid_request','invalid_person','invalid_order','invalid_participant','invalid_shift_time_zone','reason_required','operation_conflict','shift_conflict','version_conflict','person_immutable','invalid_state','schedule_overlap','not_found']);
export function shiftsError(error){
 if(['42883','42P01','42703','PGRST202','PGRST205'].includes(error?.code))return {status:503,code:'shifts_not_ready'};
 if(['AbortError','TimeoutError'].includes(error?.name)||['55P03','57014','40P01','40001'].includes(error?.code))return {status:503,code:'retry_later'};
 const status=error?.code==='42501'?403:['PT409','23505','23P01'].includes(error?.code)?409:error?.code==='P0002'?404:String(error?.code||'').startsWith('22')||['23502','23503','23514'].includes(error?.code)?422:500;
 return {status,code:safeErrors.has(error?.message)?error.message:'request_failed'};
}
export function normalizeShiftAction(org,action,data){
 if(!actions.has(action)||!data||typeof data!=='object'||Array.isArray(data)||!uuid(data.id))throw Error('invalid_request');
 const allowed=new Set(['id',...(action==='create'||action==='update'?planFields:[]),...(action!=='create'?['expected_version','reason']:[])]);
 if(Object.keys(data).some(k=>!allowed.has(k)))throw Error('invalid_request');
 if(action!=='create'&&(!Number.isSafeInteger(data.expected_version)||data.expected_version<1||data.expected_version>999999999999999))throw Error('invalid_request');
 if(data.reason!==undefined&&(typeof data.reason!=='string'||data.reason.length>1000))throw Error('invalid_request');
 const reason=(data.reason||'').trim();if(['update','cancel'].includes(action)&&!reason)throw Error('reason_required');
 let plan={};if(['create','update'].includes(action)){const input={org_id:org};for(const k of planFields)if(Object.hasOwn(data,k))input[k]=data[k];const normalized=validateShiftPlan(input);delete normalized.org_id;plan=normalized;}
 return {id:data.id,...plan,...(action!=='create'?{expected_version:data.expected_version,reason}: {})};
}
export function createShiftsHandler({makeDb,identify=identifyCoverageActor,preview=operationsPreview}){
 return async(req,res)=>{
  res.setHeader('Cache-Control','no-store, private');
  if(!preview())return res.status(404).json({error:'not_available'});
  if(!['GET','POST'].includes(req.method))return res.status(405).json({error:'method_not_allowed'});
  if(req.headers?.['x-tracker-runtime']!==undefined)return res.status(403).json({error:'web_manager_required'});
  let body={},org,params;
  try{
   const q=req.query||{};
   if(req.method==='GET'){
    if(Object.keys(q).some(k=>!['route','org_id','mode','id','cursor','personal_id'].includes(k))||Object.values(q).some(v=>typeof v!=='string'))throw Error('invalid_request');
    org=q.org_id;const mode=q.mode||'plans';
    if(!uuid(org)||!['plans','plan','events'].includes(mode)||(mode!=='plans'&&!uuid(q.id))||(mode==='plans'&&q.id!==undefined)||(mode!=='plans'&&q.personal_id!==undefined)||(q.personal_id!==undefined&&!uuid(q.personal_id))||(mode==='plan'&&q.cursor!==undefined)||(q.cursor!==undefined&&(mode==='plans'?!uuid(q.cursor):!/^[1-9][0-9]{0,14}$/.test(q.cursor))))throw Error('invalid_request');
    params={p_org:org,p_mode:mode,p_id:q.id??null,p_cursor:q.cursor??null,p_person:q.personal_id??null};
   }else{
    if(Object.keys(q).some(k=>k!=='route'))throw Error('invalid_request');
    if(!/^application\/json(?:;|$)/i.test(req.headers?.['content-type']||''))return res.status(415).json({error:'json_required'});
    const raw=typeof req.body==='string'?req.body:JSON.stringify(req.body??{});if(Buffer.byteLength(raw,'utf8')>16384)return res.status(413).json({error:'request_too_large'});
    body=typeof req.body==='string'?JSON.parse(req.body):req.body;
    if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).some(k=>!['org_id','operation_id','action','data'].includes(k))||!uuid(body.org_id)||!uuid(body.operation_id))throw Error('invalid_request');
    org=body.org_id;params={p_org:org,p_operation:body.operation_id,p_action:body.action,p_data:normalizeShiftAction(org,body.action,body.data)};
   }
  }catch(e){return res.status(400).json({error:e.message==='reason_required'?'reason_required':'invalid_request'});}
  const token=/^Bearer (.+)$/i.exec(req.headers?.authorization||'')?.[1];if(!token)return res.status(401).json({error:'authentication_required'});
  try{
   const db=makeDb(),actor=await identify(db,token,org);
   if(!actor?.manager||(req.headers?.['x-shifts-user']&&req.headers['x-shifts-user']!==actor.userId))return res.status(403).json({error:'forbidden'});
   const r=await db.rpc(req.method==='POST'?'save_shift_plan':'read_shift_plans',{...params,p_actor:actor.userId});
   if(r.error)throw r.error;
   if(!r.data||r.data.schema_version!==1||r.data.kind!=='planned_schedule_only'||(r.data.shift&&r.data.shift.org_id!==org)||(Array.isArray(r.data.items)&&r.data.items.some(x=>x.org_id!==org))||(!r.data.shift&&!Array.isArray(r.data.items)))return res.status(503).json({error:'invalid_response'});
   return res.status(200).json(r.data);
  }catch(error){const safe=shiftsError(error);return res.status(safe.status).json({error:safe.code});}
 };
}
export default createShiftsHandler({makeDb:()=>createClient(process.env.SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false},global:{fetch:(url,options)=>fetch(url,{...options,signal:AbortSignal.timeout(25000)})}})});
