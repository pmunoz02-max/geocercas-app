import {createHash} from 'node:crypto';
import {createClient} from '@supabase/supabase-js';
import {identifyOperationsActor,operationsPreview} from '../operations/index.js';
import {actionReportFilters,actionReportContext,reportId,validateActionReport} from '../../lib/incident-action-report.js';
const hash=(org,user,f,s)=>createHash('sha256').update(actionReportContext(org,user,f,s)).digest('hex');
export function createIncidentActionReportHandler({makeDb,identify=identifyOperationsActor,preview=operationsPreview}){
 return async(req,res)=>{
  res.setHeader('Cache-Control','no-store, private');
  if(!preview())return res.status(404).json({error:'not_available'});
  if(req.method!=='GET'){res.setHeader('Allow','GET');return res.status(405).json({error:'method_not_allowed'});}
  let org,filters,cursor=null;
  try{
   const q=req.query;if(!q||Object.keys(q).some(k=>!['route','org_id','filters','cursor'].includes(k))||Object.values(q).some(v=>typeof v!=='string')||req.body!==undefined&&req.body!==null&&req.body!=='')throw Error();
   org=q.org_id;if(!reportId(org)||q.filters?.length>2000||q.cursor?.length>2000)throw Error();
   filters=actionReportFilters(q.filters===undefined?{}:JSON.parse(q.filters));
   if(q.cursor!==undefined){cursor=JSON.parse(q.cursor);if(!cursor||Array.isArray(cursor)||Object.keys(cursor).sort().join(',')!=='after,context_hash,org_id,schema_version,user_id'||cursor.schema_version!==1||cursor.org_id!==org||!reportId(cursor.user_id)||!reportId(cursor.after)||typeof cursor.context_hash!=='string'||!/^[a-f0-9]{64}$/.test(cursor.context_hash))throw Error();}
  }catch{return res.status(400).json({error:'invalid_request'});}
  const token=typeof req.headers?.authorization==='string'?/^Bearer (\S+)$/i.exec(req.headers.authorization)?.[1]:null;
  if(!token)return res.status(401).json({error:'authentication_required'});
  if(req.headers?.['x-tracker-runtime']!==undefined)return res.status(403).json({error:'forbidden'});
  try{
   const db=makeDb(),actor=await identify(db,token,org,false);
   if(!actor||!reportId(actor.userId)||actor.manager!==true||cursor&&cursor.user_id!==actor.userId||req.headers?.['x-incident-actions-user']!==undefined&&req.headers['x-incident-actions-user']!==actor.userId)return res.status(403).json({error:'forbidden'});
   const call=db.rpc('read_incident_action_report',{p_org:org,p_actor:actor.userId,p_filters:filters,p_after:cursor?.after??null});
   const r=await(typeof call.abortSignal==='function'?call.abortSignal(AbortSignal.timeout(25000)):call);if(r.error)throw r.error;
   if(Buffer.byteLength(JSON.stringify(r.data??null),'utf8')>1000000)throw Error('invalid_report_response');
   validateActionReport(r.data,{org,user:actor.userId,filters,after:cursor?.after??null});
   const context=hash(org,actor.userId,filters,r.data.summary);
   if(cursor&&cursor.context_hash!==context)return res.status(409).json({error:'source_changed'});
   const current=await identify(db,token,org,false);if(current?.userId!==actor.userId||current.manager!==true)return res.status(403).json({error:'forbidden'});
   return res.status(200).json({...r.data,context_hash:context,next_cursor:r.data.has_more?JSON.stringify({schema_version:1,org_id:org,user_id:actor.userId,after:r.data.next_id,context_hash:context}):null});
  }catch(e){
   const code=e?.code;
   if(e?.message==='invalid_report_response')return res.status(503).json({error:'invalid_report_response'});
   if(code==='42501')return res.status(403).json({error:'forbidden'});
   if(code==='54000')return res.status(422).json({error:'report_limit'});
   if(['42883','42P01','PGRST202','PGRST205'].includes(code))return res.status(503).json({error:'report_not_ready'});
   if(['AbortError','TimeoutError'].includes(e?.name)||['55P03','57014','40P01','40001'].includes(code))return res.status(503).json({error:'retry_later'});
   return res.status(500).json({error:'request_failed'});
  }
 };
}
export default createIncidentActionReportHandler({makeDb:()=>createClient(process.env.SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false},global:{fetch:(url,options)=>fetch(url,{...options,signal:AbortSignal.timeout(25000)})}})});
