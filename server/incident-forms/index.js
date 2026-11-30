import {createClient} from '@supabase/supabase-js';
import {identifyOperationsActor,operationsPreview} from '../operations/index.js';
import {uuid} from '../api-lib/visits.js';
import {incidentFormCommand,incidentFormRead,validateIncidentFormResponse} from '../../lib/incident-forms.js';
const safe=new Set(['forbidden','module_disabled','invalid_request','operation_conflict','incident_form_revision_conflict','incident_form_identity_immutable','incident_form_not_accepting','incident_form_category_invalid','incident_form_subcategory_invalid','incident_form_version_invalid','binding_unchanged','binding_unavailable']);
export function incidentFormsError(e){
 if(['42883','42P01','PGRST202','PGRST205'].includes(e?.code))return {status:503,code:'incident_forms_not_ready'};
 if(['AbortError','TimeoutError'].includes(e?.name)||['55P03','57014','40P01','40001'].includes(e?.code))return {status:503,code:'retry_later'};
 if(e?.message==='invalid_binding_response')return {status:503,code:e.message};
 return {status:e?.code==='42501'?403:['PT409','23505'].includes(e?.code)?409:String(e?.code||'').startsWith('22')||['23502','23503','23514'].includes(e?.code)?422:500,code:safe.has(e?.message)?e.message:'request_failed'};
}
export function createIncidentFormsHandler({makeDb,identify=identifyOperationsActor,preview=operationsPreview}){
 return async(req,res)=>{
  res.setHeader('Cache-Control','no-store, private');
  if(!preview())return res.status(404).json({error:'not_available'});
  if(!['GET','POST'].includes(req.method)){res.setHeader('Allow','GET, POST');return res.status(405).json({error:'method_not_allowed'});}
  let body,command,read;
  try{
   if(req.method==='POST'){
    if(typeof req.headers?.['content-type']!=='string'||!/^application\/json(?:;|$)/i.test(req.headers['content-type']))return res.status(415).json({error:'json_required'});
    const raw=typeof req.body==='string'?req.body:JSON.stringify(req.body??null);
    if(Buffer.byteLength(raw,'utf8')>16384)return res.status(413).json({error:'request_too_large'});
    body=typeof req.body==='string'?JSON.parse(req.body):req.body;
    if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).some(k=>!['org_id','operation_id','action','data'].includes(k))||body.action!=='save'||!uuid(body.operation_id))throw Error('invalid_request');
    command=incidentFormCommand(body.data);body={...body,operation_id:body.operation_id.toLowerCase()};
   }else read=incidentFormRead(req.query);
  }catch(e){return res.status(400).json({error:e.message==='reason_required'?e.message:'invalid_request'});}
  const requested=req.method==='POST'?body.org_id:req.query.org_id;
  if(!uuid(requested))return res.status(400).json({error:'invalid_org'});
  const org=requested.toLowerCase(),auth=req.headers?.authorization,token=typeof auth==='string'?/^Bearer (\S+)$/i.exec(auth)?.[1]:null;
  if(!token)return res.status(401).json({error:'authentication_required'});
  if(req.headers?.['x-tracker-runtime']!==undefined)return res.status(403).json({error:'forbidden'});
  try{
   const db=makeDb(),actor=await identify(db,token,org,false);
   if(!actor||!uuid(actor.userId)||actor.manager!==true||(req.headers?.['x-incident-forms-user']&&req.headers['x-incident-forms-user']!==actor.userId))return res.status(403).json({error:'forbidden'});
   const call=db.rpc(command?'save_incident_form_binding':'read_incident_form_bindings',{p_org:org,p_actor:actor.userId,...(command?{p_operation:body.operation_id,p_data:command}:read.params)});
   const r=await(typeof call.abortSignal==='function'?call.abortSignal(AbortSignal.timeout(25000)):call);
   if(r.error)throw r.error;
   if(Buffer.byteLength(JSON.stringify(r.data??null),'utf8')>1000000)return res.status(413).json({error:'response_too_large'});
   validateIncidentFormResponse(r.data,{org,command,read,operation:body?.operation_id});
   return res.status(200).json({...r.data,schema_version:1,kind:'incident_form_bindings',org_id:org,user_id:actor.userId});
  }catch(e){const {status,code}=incidentFormsError(e);return res.status(status).json({error:code});}
 };
}
export default createIncidentFormsHandler({makeDb:()=>createClient(process.env.SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false},global:{fetch:(url,options)=>fetch(url,{...options,signal:AbortSignal.timeout(25000)})}})});
