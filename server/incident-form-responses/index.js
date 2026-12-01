import {createClient} from '@supabase/supabase-js';
import {identifyOperationsActor,operationsPreview} from '../operations/index.js';
import {uuid} from '../api-lib/visits.js';
import {validateFormAnswers} from '../../lib/dynamic-forms.js';
import {incidentResponseCommand,incidentResponseRead,validateIncidentResponseContext,validateIncidentResponseResult} from '../../lib/incident-form-responses.js';
const safe=new Set(['forbidden','module_disabled','invalid_request','invalid_cursor','operation_conflict','incident_version_conflict','incident_closed','incident_classification_required','incident_form_not_accepting','incident_form_unavailable','incident_form_binding_conflict','incident_form_version_conflict','invalid_capture_time','response_unavailable']);
export function incidentResponseError(e){
 if(['42883','42P01','PGRST202','PGRST205'].includes(e?.code))return {status:503,error:'incident_responses_not_ready'};
 if(['AbortError','TimeoutError'].includes(e?.name)||['55P03','57014','40P01','40001'].includes(e?.code))return {status:503,error:'retry_later'};
 if(e?.message==='invalid_capture_response')return {status:503,error:e.message};
 return {status:e?.code==='42501'?403:['PT409','23505'].includes(e?.code)?409:String(e?.code||'').startsWith('22')||['23502','23503','23514'].includes(e?.code)?422:500,error:safe.has(e?.message)?e.message:'request_failed'};
}
export function createIncidentResponseHandler({makeDb,identify=identifyOperationsActor,preview=operationsPreview}){
 return async(req,res)=>{
  res.setHeader('Cache-Control','no-store, private');
  if(!preview())return res.status(404).json({error:'not_available'});
  if(!['GET','POST'].includes(req.method)){res.setHeader('Allow','GET, POST');return res.status(405).json({error:'method_not_allowed'});}
  let body,command,read;
  try{
   if(req.method==='POST'){
    if(typeof req.headers?.['content-type']!=='string'||!/^application\/json(?:;|$)/i.test(req.headers['content-type']))return res.status(415).json({error:'json_required'});
    const raw=typeof req.body==='string'?req.body:JSON.stringify(req.body??null);if(Buffer.byteLength(raw,'utf8')>65536)return res.status(413).json({error:'request_too_large'});
    body=typeof req.body==='string'?JSON.parse(req.body):req.body;
    if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).some(k=>!['org_id','operation_id','action','data'].includes(k))||body.action!=='submit'||!uuid(body.operation_id))throw Error('invalid_request');
    command=incidentResponseCommand(body.data);body={...body,operation_id:body.operation_id.toLowerCase()};
   }else read=incidentResponseRead(req.query);
  }catch{return res.status(400).json({error:'invalid_request'});}
  const requested=req.method==='POST'?body.org_id:req.query.org_id;if(!uuid(requested))return res.status(400).json({error:'invalid_org'});
  const org=requested.toLowerCase(),incident=command?.incident_id??read.params.p_incident,auth=req.headers?.authorization,token=typeof auth==='string'?/^Bearer (\S+)$/i.exec(auth)?.[1]:null;
  if(!token)return res.status(401).json({error:'authentication_required'});
  const runtimeHeader=req.headers?.['x-tracker-runtime'];
  if(runtimeHeader!==undefined&&runtimeHeader!=='1')return res.status(400).json({error:'invalid_request'});
  const runtime=runtimeHeader==='1';
  try{
   const db=makeDb(),actor=await identify(db,token,org,runtime);
   if(!actor||!uuid(actor.userId)||(runtime&&actor.manager)||(req.headers?.['x-incident-form-responses-user']&&req.headers['x-incident-form-responses-user']!==actor.userId))return res.status(403).json({error:'forbidden'});
   const rpc=async(name,params)=>{const call=db.rpc(name,{p_org:org,p_actor:actor.userId,...params}),r=await(typeof call.abortSignal==='function'?call.abortSignal(AbortSignal.timeout(25000)):call);if(r.error)throw r.error;if(Buffer.byteLength(JSON.stringify(r.data??null),'utf8')>1000000)throw Error('invalid_capture_response');return r.data;};
   let value;
   if(command){
    const params={p_operation:body.operation_id,p_data:command},prepared=await rpc('prepare_incident_form_response',params);
    if(prepared?.replay===true)value=prepared.result;
    else{
     if(prepared?.replay!==false)throw Error('invalid_capture_response');
     const context=validateIncidentResponseContext(prepared.context,{org,incident,command});
     const validation=validateFormAnswers(context.version.definition,command.answers);
     if(!validation.ok)return res.status(422).json({error:'invalid_form_data',issues:validation.errors});
     if(!context.photos_supported&&context.version.definition.fields.some(f=>f.type==='photo'&&Array.isArray(command.answers[f.id])&&command.answers[f.id].length))return res.status(422).json({error:'form_photos_not_supported'});
     value=await rpc('save_incident_form_response',params);
    }
   }else value=await rpc(read.mode==='capture'?'read_incident_form_capture':'read_incident_form_responses',read.params);
   validateIncidentResponseResult(value,{org,incident,command,operation:body?.operation_id,user:actor.userId,read});
   return res.status(200).json({...value,schema_version:1,kind:'incident_form_responses',org_id:org,user_id:actor.userId});
  }catch(e){const {status,error}=incidentResponseError(e);return res.status(status).json({error});}
 };
}
export default createIncidentResponseHandler({makeDb:()=>createClient(process.env.SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false},global:{fetch:(url,options)=>fetch(url,{...options,signal:AbortSignal.timeout(25000)})}})});
