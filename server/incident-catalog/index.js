import {createClient} from '@supabase/supabase-js';
import {identifyVisitActor,uuid} from '../api-lib/visits.js';
import {operationsPreview} from '../operations/index.js';
import {catalogCommand,catalogRead} from '../../lib/incident-catalog.js';
const safe=new Set(['forbidden','module_disabled','invalid_request','reason_required','operation_conflict','version_conflict','catalog_conflict','invalid_state','active_children','parent_unavailable','not_found']);
export function catalogError(e){
 if(['42883','42P01','42703','PGRST202','PGRST205'].includes(e?.code))return {status:503,code:'catalog_not_ready'};
 if(['AbortError','TimeoutError'].includes(e?.name)||['55P03','57014','40P01','40001'].includes(e?.code))return {status:503,code:'retry_later'};
 const status=e?.code==='42501'?403:['PT409','23505'].includes(e?.code)?409:e?.code==='P0002'?404:String(e?.code||'').startsWith('22')||['23502','23503','23514'].includes(e?.code)?422:500;
 return {status,code:safe.has(e?.message)?e.message:'request_failed'};
}
export function createIncidentCatalogHandler({makeDb,identify=identifyVisitActor,preview=operationsPreview}){
 return async(req,res)=>{
  res.setHeader('Cache-Control','no-store, private');
  if(!preview())return res.status(404).json({error:'not_available'});
  if(!['GET','POST'].includes(req.method))return res.status(405).json({error:'method_not_allowed'});
  let body={},params;
  try{
   if(req.method==='POST'){
    if(req.headers?.['content-type']&&!/^application\/json(?:;|$)/i.test(req.headers['content-type']))return res.status(415).json({error:'json_required'});
    const raw=typeof req.body==='string'?req.body:JSON.stringify(req.body??{});
    if(Buffer.byteLength(raw,'utf8')>16384)return res.status(413).json({error:'request_too_large'});
    body=typeof req.body==='string'?JSON.parse(req.body):req.body;
    if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).some(k=>!['org_id','operation_id','entity','action','data'].includes(k))||!uuid(body.operation_id))throw Error('invalid_request');
    params=catalogCommand(body.entity,body.action,body.data);
   }else params=catalogRead(req.query);
  }catch(e){return res.status(400).json({error:e.message==='reason_required'?'reason_required':'invalid_request'});}
  const org=req.method==='GET'?req.query.org_id:body.org_id;
  if(!uuid(org))return res.status(400).json({error:'invalid_org'});
  const token=/^Bearer (.+)$/i.exec(req.headers?.authorization||'')?.[1];if(!token)return res.status(401).json({error:'authentication_required'});
  const runtime=req.headers?.['x-tracker-runtime']==='1';
  if(runtime&&req.method==='POST')return res.status(403).json({error:'forbidden'});
  try{
   const db=makeDb(),actor=await identify(db,token,org,runtime);
   if(!actor||(req.headers?.['x-incident-catalog-user']&&req.headers['x-incident-catalog-user']!==actor.userId)||((req.method==='POST'||params.p_mode==='events')&&!actor.manager))return res.status(403).json({error:'forbidden'});
   const r=await db.rpc(req.method==='POST'?'save_incident_catalog':'read_incident_catalog',req.method==='POST'?{p_org:org,p_actor:actor.userId,p_operation:body.operation_id,p_entity:body.entity,p_action:body.action,p_data:params}:{p_org:org,p_actor:actor.userId,...params});
   if(r.error)throw r.error;
   if(Buffer.byteLength(JSON.stringify(r.data),'utf8')>1000000)return res.status(413).json({error:'response_too_large'});
   return res.status(200).json(r.data);
  }catch(e){const {status,code}=catalogError(e);return res.status(status).json({error:code});}
 };
}
export default createIncidentCatalogHandler({makeDb:()=>createClient(process.env.SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false},global:{fetch:(url,options)=>fetch(url,{...options,signal:AbortSignal.timeout(25000)})}})});
