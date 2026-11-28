import {attachOperationsPhoto,readOperationsPhotos} from './photos.js';
import {createClient} from '@supabase/supabase-js';
import {identifyVisitActor,uuid} from '../api-lib/visits.js';

const crewActions=new Set(['save_crew','set_crew_member','bind_participant_crew']);
const crewModes={crews:'crews',crew_members:'members',crew_bindings:'bindings'};
const executionActions=new Set(['start','pause','resume','finish','record_progress','review_progress','attach_photo']);
const actions=new Set(['configure','create_unit','save_order','set_participant','publish','cancel','archive',...crewActions,...executionActions]);
const modes=new Set(['orders','order','units','events','execution','progress','setup','photos','execution_device','progress_device',...Object.keys(crewModes)]);
const domainErrors=new Set(['forbidden','module_disabled','invalid_request','invalid_reference','invalid_assignment','invalid_timezone','invalid_quantity','invalid_state','version_conflict','operation_conflict','participant_limit','not_found','self_review','photo_limit','invalid_photo','photo_not_uploaded','invalid_capture_time']);
export function operationsError(error){
 if(['55P03','57014','40P01'].includes(error?.code))return {status:503,code:'retry_later'};
 if(['42883','42P01','PGRST202','PGRST205'].includes(error?.code))return {status:503,code:'operations_not_ready'};
 const status=error?.code==='42501'?403:['PT409','40001','23505'].includes(error?.code)?409:error?.code==='P0002'?404:String(error?.code||'').startsWith('22')||['23502','23503','23514'].includes(error?.code)?422:500;
 return {status,code:domainErrors.has(error?.message)?error.message:'request_failed'};
}
export function operationsPreview(){
 return process.env.VERCEL_ENV==='preview'&&process.env.SUPABASE_URL?.replace(/\/$/,'')==='https://mujwsfhkocsuuahlrssn.supabase.co';
}
export async function identifyOperationsActor(db,token,org,runtime){
 // Reuse verified Auth/runtime identity; the canonical membership determines Operations permissions.
 const identity=await identifyVisitActor(db,token,org,runtime);
 if(!identity)return null;
 const {data,error}=await db.from('org_members').select('role,is_active').eq('org_id',org).eq('user_id',identity.userId).maybeSingle();
 if(error||!data||data.is_active!==true||!['owner','admin','tracker'].includes(data.role)||(runtime&&data.role!=='tracker'))return null;
 return {userId:identity.userId,manager:!runtime&&['owner','admin'].includes(data.role)};
}
export function createOperationsHandler({makeDb,identify=identifyOperationsActor,preview=operationsPreview}){
 return async(req,res)=>{
  res.setHeader('Cache-Control','no-store');
  if(!preview())return res.status(404).json({error:'not_available'});
  if(!['GET','POST'].includes(req.method))return res.status(405).json({error:'method_not_allowed'});
  let body={};
  try{
   if(req.method==='POST'){
    if(req.headers?.['content-type']&&!/^application\/json(?:;|$)/i.test(req.headers['content-type']))return res.status(415).json({error:'json_required'});
    const raw=typeof req.body==='string'?req.body:JSON.stringify(req.body??{});
    if(Buffer.byteLength(raw,'utf8')>(req.body?.action==='attach_photo'||(typeof req.body==='string'&&JSON.parse(req.body)?.action==='attach_photo')?2900000:65536))return res.status(413).json({error:'request_too_large'});
    body=typeof req.body==='string'?JSON.parse(req.body):req.body;
    if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).some(k=>!['org_id','operation_id','action','data'].includes(k)))return res.status(400).json({error:'invalid_request'});
    if(!uuid(body.operation_id)||!actions.has(body.action)||!body.data||typeof body.data!=='object'||Array.isArray(body.data))return res.status(400).json({error:'invalid_request'});
   }
  }catch{return res.status(400).json({error:'invalid_request'});}
  const org=req.method==='GET'?req.query?.org_id:body.org_id;
  if(!uuid(org))return res.status(400).json({error:'invalid_org'});
  const runtimeHeader=req.headers?.['x-tracker-runtime'];
  if(runtimeHeader!==undefined&&runtimeHeader!=='1')return res.status(400).json({error:'invalid_request'});
  const runtime=runtimeHeader==='1';
  const mode=req.query?.mode??'orders',id=req.query?.id??null,cursor=req.query?.cursor??null,kind=req.query?.kind;
  if(req.method==='GET'&&(!modes.has(mode)||Object.keys(req.query||{}).some(k=>!['org_id','mode','id','cursor','route','kind'].includes(k))||(id!==null&&!uuid(id))||(cursor!==null&&!uuid(cursor))||(['order','events','execution','progress','photos','execution_device','progress_device','crew_members','crew_bindings'].includes(mode)&&!id)||(['order','photos'].includes(mode)&&cursor)||(mode==='setup'&&(!['activities','people','units'].includes(kind)||id))||(mode!=='setup'&&kind!==undefined)||(['orders','units','crews'].includes(mode)&&id)))return res.status(400).json({error:'invalid_request'});
  const token=/^Bearer (.+)$/i.exec(req.headers?.authorization||'')?.[1];
  if(!token)return res.status(401).json({error:'authentication_required'});
  try{
   const db=makeDb(),actor=await identify(db,token,org,runtime);
   if(!actor||(runtime&&actor.manager))return res.status(403).json({error:'forbidden'});
   if(req.headers?.['x-operations-user']&&req.headers['x-operations-user']!==actor.userId)return res.status(403).json({error:'forbidden'});
   if(((req.method==='POST'&&(!executionActions.has(body.action)||body.action==='review_progress'))||['units','events','setup',...Object.keys(crewModes)].includes(mode))&&(!actor.manager||runtime))return res.status(403).json({error:'forbidden'});
   const result=req.method==='POST'
    ?crewActions.has(body.action)
     ?await db.rpc('save_operations_crew',{p_org:org,p_actor:actor.userId,p_operation:body.operation_id,p_action:body.action,p_data:body.data})
     :body.action==='attach_photo'
     ?await attachOperationsPhoto(db,{org,actor:actor.userId,runtime,operation:body.operation_id,data:body.data})
     :executionActions.has(body.action)&&body.data.captured_at!==undefined
     ?await db.rpc('save_work_execution_device',{p_org:org,p_actor:actor.userId,p_runtime:runtime,p_operation:body.operation_id,p_action:body.action,p_data:body.data})
     :executionActions.has(body.action)
     ?await db.rpc('save_work_execution',{p_org:org,p_actor:actor.userId,p_runtime:runtime,p_operation:body.operation_id,p_action:body.action,p_data:body.data})
     :await db.rpc('save_operations_core',{p_org:org,p_actor:actor.userId,p_operation:body.operation_id,p_action:body.action,p_data:body.data})
    :Object.hasOwn(crewModes,mode)
     ?await db.rpc('read_operations_crews',{p_org:org,p_actor:actor.userId,p_mode:crewModes[mode],p_id:id,p_cursor:cursor})
     :['execution_device','progress_device'].includes(mode)
     ?await db.rpc('read_work_execution_device',{p_org:org,p_actor:actor.userId,p_runtime:runtime,p_mode:mode.replace('_device',''),p_id:id,p_cursor:cursor})
     :mode==='setup'
     ?await db.rpc('read_operations_setup',{p_org:org,p_actor:actor.userId,p_kind:kind,p_cursor:cursor})
     :mode==='photos'
     ?await readOperationsPhotos(db,{org,actor:actor.userId,runtime,id})
     :['execution','progress'].includes(mode)
     ?await db.rpc('read_work_execution',{p_org:org,p_actor:actor.userId,p_runtime:runtime,p_mode:mode,p_id:id,p_cursor:cursor})
     :await db.rpc('read_operations_core',{p_org:org,p_actor:actor.userId,p_runtime:runtime,p_mode:mode,p_id:id,p_cursor:cursor});
   if(result.error)throw result.error;
   if(!result.data||typeof result.data!=='object')return res.status(503).json({error:'invalid_response'});
   return res.status(200).json(result.data);
  }catch(error){const safe=operationsError(error);return res.status(safe.status).json({error:safe.code});}
 };
}
export default createOperationsHandler({makeDb:()=>createClient(process.env.SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false}})});
