import {createClient} from '@supabase/supabase-js';
import {identifyOperationsActor,operationsPreview} from '../operations/index.js';
import {uuid} from '../api-lib/visits.js';
import {correctiveActionCommand,correctiveActionRead,validateCorrectiveActionResponse} from '../../lib/incident-actions.js';
const safe=new Set(['forbidden','module_disabled','invalid_request','incident_unavailable','action_unavailable','incident_closed','incident_version_conflict','action_version_conflict','operation_conflict','action_terminal','invalid_initial_action','invalid_action_transition','resolution_required','responsible_unavailable','invalid_due_time','action_unchanged','invalid_action_response']);
export function incidentActionsError(e){
 if(['42883','42P01','PGRST202','PGRST205'].includes(e?.code))return {status:503,code:'actions_not_ready'};
 if(['AbortError','TimeoutError'].includes(e?.name)||['55P03','57014','40P01','40001'].includes(e?.code))return {status:503,code:'retry_later'};
 if(e?.message==='invalid_action_response')return {status:503,code:'invalid_action_response'};
 const status=e?.code==='42501'?403:['PT409','23505'].includes(e?.code)?409:String(e?.code||'').startsWith('22')||['23502','23503','23514'].includes(e?.code)?422:500;
 return {status,code:safe.has(e?.message)?e.message:'request_failed'};
}
export function createIncidentActionsHandler({makeDb,identify=identifyOperationsActor,preview=operationsPreview}){
 return async(req,res)=>{
  res.setHeader('Cache-Control','no-store, private');
  if(!preview())return res.status(404).json({error:'not_available'});
  if(!['GET','POST'].includes(req.method)){res.setHeader('Allow','GET, POST');return res.status(405).json({error:'method_not_allowed'});}
  let body,command,read;
  try{
   if(req.method==='POST'){
    if(typeof req.headers?.['content-type']!=='string'||!/^application\/json(?:;|$)/i.test(req.headers['content-type']))return res.status(415).json({error:'json_required'});
    const raw=typeof req.body==='string'?req.body:JSON.stringify(req.body??null);
    if(Buffer.byteLength(raw,'utf8')>65536)return res.status(413).json({error:'request_too_large'});
    body=typeof req.body==='string'?JSON.parse(req.body):req.body;
    if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).some(k=>!['org_id','operation_id','action','data'].includes(k))||body.action!=='save'||!uuid(body.operation_id))throw Error('invalid_request');
    command=correctiveActionCommand(body.data);
    body={...body,operation_id:body.operation_id.toLowerCase()};
   }else read=correctiveActionRead(req.query);
  }catch(e){return res.status(400).json({error:['reason_required','resolution_required'].includes(e.message)?e.message:'invalid_request'});}
  const requestedOrg=req.method==='GET'?req.query.org_id:body.org_id;
  if(!uuid(requestedOrg))return res.status(400).json({error:'invalid_org'});
  const org=requestedOrg.toLowerCase();
  const auth=req.headers?.authorization,token=typeof auth==='string'?/^Bearer (\S+)$/i.exec(auth)?.[1]:null;
  if(!token)return res.status(401).json({error:'authentication_required'});
  if(req.headers?.['x-tracker-runtime']==='1')return res.status(403).json({error:'forbidden'});
  try{
   const db=makeDb(),actor=await identify(db,token,org,false);
   if(!actor||!uuid(actor.userId)||actor.manager!==true||(req.headers?.['x-incident-actions-user']&&req.headers['x-incident-actions-user']!==actor.userId))return res.status(403).json({error:'forbidden'});
   const name=command?'save_incident_corrective_action':read.mode==='responsibles'?'list_incident_responsibles':read.mode==='detail'?'read_incident_corrective_action':'read_incident_corrective_actions';
   const params={p_org:org,p_actor:actor.userId,...(command?{p_operation:body.operation_id,p_data:command}:read.params)};
   const call=db.rpc(name,params),r=await(typeof call.abortSignal==='function'?call.abortSignal(AbortSignal.timeout(25000)):call);
   if(r.error)throw r.error;
   if(Buffer.byteLength(JSON.stringify(r.data??null),'utf8')>1000000)return res.status(413).json({error:'response_too_large'});
   validateCorrectiveActionResponse(r.data,{org,incident:command?.incident_id??read.params.p_incident,id:command?.id??read?.params.p_id,
    operation:command?body.operation_id:null,mode:read?.mode,after:read?.params.p_after,before:read?.params.p_before_version,
    expectedVersion:command?.expected_version,expectedIncidentVersion:command?.expected_incident_version});
   return res.status(200).json({...r.data,schema_version:1,kind:'incident_corrective_actions',org_id:org,user_id:actor.userId});
  }catch(e){const {status,code}=incidentActionsError(e);return res.status(status).json({error:code});}
 };
}
export default createIncidentActionsHandler({makeDb:()=>createClient(process.env.SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{
 auth:{persistSession:false},global:{fetch:(url,options)=>fetch(url,{...options,signal:AbortSignal.timeout(25000)})}
})});
