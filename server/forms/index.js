import {formsStage2cReady} from '../../lib/forms-stage.js';
import {attachFormPhoto,formPhotos} from './photos.js';
import {createClient} from '@supabase/supabase-js';
import {identifyOperationsActor,operationsPreview,operationsError} from '../operations/index.js';
import {uuid} from '../api-lib/visits.js';
import {validateFormDefinition,validateFormAnswers} from '../../lib/dynamic-forms.js';
const actions=new Set(['create_form','save_form_draft','publish_form','retire_form_version','set_form_active','assign_form','submit_form_response','attach_form_photo']);
const modes=new Set(['orders','catalog','versions','version','assignments','capture','responses','response','units','photos','photo']);
const writeKeys={attach_form_photo:['id','response_id','field_id','mime_type','sha256','base64'],create_form:['id','code','version_id','definition'],save_form_draft:['id','form_id','expected_revision','definition'],publish_form:['id','expected_revision'],retire_form_version:['id','expected_revision'],set_form_active:['id','expected_revision','active'],assign_form:['id','form_version_id','work_order_id','expected_revision','active'],submit_form_response:['id','assignment_id','schema_hash','answers','captured_at']};
export function createFormsHandler({makeDb,identify=identifyOperationsActor,preview=operationsPreview,stage2c=formsStage2cReady,native=true}){
 return async(req,res)=>{
  res.setHeader('Cache-Control','no-store');
  if(!preview())return res.status(404).json({error:'not_available'});
  if(!['GET','POST'].includes(req.method))return res.status(405).json({error:'method_not_allowed'});
  const runtimeHeader=req.headers?.['x-tracker-runtime'];
  if(runtimeHeader!==undefined&&runtimeHeader!=='1')return res.status(400).json({error:'invalid_request'});
  const runtime=runtimeHeader==='1';
  if(runtime&&(!native||!stage2c))return res.status(403).json({error:'forms_web_only'});
  if(runtime&&!uuid(req.headers?.['x-forms-user']))return res.status(403).json({error:'forbidden'});
  let body={};
  try{if(req.method==='POST'){
   if(req.headers?.['content-type']&&!/^application\/json(?:;|$)/i.test(req.headers['content-type']))return res.status(415).json({error:'json_required'});
   const raw=typeof req.body==='string'?req.body:JSON.stringify(req.body??{});if(Buffer.byteLength(raw,'utf8')>((typeof req.body==='string'?JSON.parse(req.body):req.body)?.action==='attach_form_photo'?2900000:64000))return res.status(413).json({error:'request_too_large'});
   body=typeof req.body==='string'?JSON.parse(req.body):req.body;
   if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).some(k=>!['org_id','operation_id','action','data'].includes(k))||!uuid(body.operation_id)||!actions.has(body.action)||!body.data||typeof body.data!=='object'||Array.isArray(body.data)||!uuid(body.data.id)||Object.keys(body.data).some(k=>!writeKeys[body.action].includes(k)))return res.status(400).json({error:'invalid_request'});
  }}catch{return res.status(400).json({error:'invalid_request'});}
  const q=req.query||{},org=req.method==='POST'?body.org_id:q.org_id,mode=q.mode||'orders',id=q.id??null,cursor=q.cursor??null;
  if(!uuid(org))return res.status(400).json({error:'invalid_org'});
  if(req.method==='GET'&&(!modes.has(mode)||Object.keys(q).some(k=>!['org_id','mode','id','cursor','route','response_id'].includes(k))||(id!==null&&!uuid(id))||(cursor!==null&&!uuid(cursor))||(['orders','catalog','units'].includes(mode)?id!==null:!id)||(['version','capture','response','photos','photo'].includes(mode)&&cursor)||(mode==='photo'?!uuid(q.response_id):q.response_id!==undefined)))return res.status(400).json({error:'invalid_request'});
  const token=/^Bearer (.+)$/i.exec(req.headers?.authorization||'')?.[1];if(!token)return res.status(401).json({error:'authentication_required'});
  try{
   const db=makeDb(),actor=await identify(db,token,org,runtime);
   if(!actor||(runtime&&actor.manager)||(req.headers?.['x-forms-user']&&req.headers['x-forms-user']!==actor.userId))return res.status(403).json({error:'forbidden'});
   if((req.method==='POST'?!['submit_form_response','attach_form_photo'].includes(body.action):['catalog','versions','version','units'].includes(mode))&&!actor.manager)return res.status(403).json({error:'forbidden'});
   const rpc=async(name,args)=>{const r=await db.rpc(name,args);if(r.error)throw r.error;if(!r.data||typeof r.data!=='object')throw {code:'PGRST202'};return r.data;};
   const read=(m,i)=>rpc('read_dynamic_forms',{p_org:org,p_actor:actor.userId,p_mode:m,p_id:i,p_cursor:null});
   if(!stage2c&&(req.method==='POST'?body.action==='attach_form_photo':['units','photos','photo'].includes(mode)))return res.status(503).json({error:'forms_stage2c_not_ready'});
   if(req.method==='POST'&&body.action==='attach_form_photo')return res.status(200).json(await attachFormPhoto(db,{org,actor:actor.userId,operation:body.operation_id,data:body.data}));
   if(req.method==='GET'&&['photos','photo'].includes(mode))return res.status(200).json(await formPhotos(db,{org,actor:actor.userId,response:mode==='photos'?id:q.response_id,id:mode==='photo'?id:null}));
   if(req.method==='GET'&&mode==='units')return res.status(200).json(await rpc('read_operations_setup',{p_org:org,p_actor:actor.userId,p_kind:'units',p_cursor:cursor}));
   if(req.method==='GET')return res.status(200).json(mode==='orders'?await rpc('read_operations_core',{p_org:org,p_actor:actor.userId,p_runtime:runtime,p_mode:'orders',p_id:null,p_cursor:cursor}):await rpc('read_dynamic_forms',{p_org:org,p_actor:actor.userId,p_mode:mode,p_id:id,p_cursor:cursor}));
   let validation;
   if(['create_form','save_form_draft'].includes(body.action))validation=validateFormDefinition(body.data.definition);
   if(body.action==='publish_form')validation=validateFormDefinition((await read('version',body.data.id)).version?.definition);
   if(body.action==='submit_form_response'){
    if(!uuid(body.data.assignment_id)||typeof body.data.schema_hash!=='string'||!/^[0-9a-f]{64}$/.test(body.data.schema_hash))return res.status(400).json({error:'invalid_request'});
    const context=await read('capture',body.data.assignment_id);
    if(body.data.schema_hash!==context.version?.schema_hash)return res.status(409).json({error:'schema_mismatch'});
    validation=validateFormAnswers(context.version.definition,body.data.answers);
    const time=validateFormAnswers({schema_version:1,title:{es:'Time'},fields:[{id:'at',type:'datetime',label:{es:'Time'},required:true}]},{at:body.data.captured_at});
    if(!time.ok)return res.status(422).json({error:'invalid_capture_time'});
   }
   if(!stage2c&&['create_form','save_form_draft'].includes(body.action)&&body.data.definition?.schema_version===2)return res.status(503).json({error:'forms_stage2c_not_ready'});
   if(validation&&!validation.ok)return res.status(422).json({error:'invalid_form_data',issues:validation.errors});
   return res.status(200).json(await rpc('save_dynamic_form',{p_org:org,p_actor:actor.userId,p_operation:body.operation_id,p_action:body.action,p_data:body.data}));
  }catch(e){const extra=new Set(['form_not_accepting','schema_mismatch','invalid_version_state','immutable_form_version','immutable_form_identity']);const safe=operationsError(e);return res.status(safe.status).json({error:extra.has(e?.message)?e.message:safe.code==='operations_not_ready'?'forms_not_ready':safe.code});}
 };
}
export default createFormsHandler({makeDb:()=>createClient(process.env.SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false}})});
