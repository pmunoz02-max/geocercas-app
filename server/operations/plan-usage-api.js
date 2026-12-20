import {createClient} from '@supabase/supabase-js';
import {identifyOperationsActor,operationsPreview} from './index.js';
import {uuid} from '../../lib/automation-primitives.js';
import {planUsageQuery,planUsageResponse,trackerCapacityRow,reportUsageResponse,storageUsageResponse} from '../../lib/plan-usage.js';
export function createPlanUsageHandler({makeDb,identify=identifyOperationsActor,preview=operationsPreview}){return async(req,res)=>{
 res.setHeader('Cache-Control','no-store, private');res.setHeader('X-Content-Type-Options','nosniff');
 if(!preview())return res.status(404).json({error:'not_available'});
 if(req.method!=='GET'){res.setHeader('Allow','GET');return res.status(405).json({error:'method_not_allowed'});}
 const token=typeof req.headers?.authorization==='string'?/^Bearer (\S+)$/i.exec(req.headers.authorization)?.[1]:null;
 if(!token||token.length>8192)return res.status(401).json({error:'authentication_required'});
 if(req.headers?.['x-tracker-runtime']!==undefined)return res.status(403).json({error:'forbidden'});
 let q;try{if(req.body!==undefined&&req.body!==null&&req.body!=='')throw Error();q=planUsageQuery(req.query);}catch{return res.status(400).json({error:'invalid_request'});}
 const signal=AbortSignal.timeout(20000);
 try{
  const db=makeDb(signal),actor=await identify(db,token,q.org,false);
  if(!actor?.manager||!uuid(actor.userId)||req.headers?.['x-usage-user']!==undefined&&req.headers['x-usage-user']!==actor.userId)return res.status(403).json({error:'forbidden'});
  const r=await db.rpc('read_organization_plan_usage',{p_org:q.org,p_actor:actor.userId}).abortSignal(signal);
  if(r.error)throw r.error;
  let data=planUsageResponse(r.data,{org:q.org,includeTrackers:false},actor.userId);
  if(q.includeTrackers){
   const capacity=await db.from('v_billing_panel').select('org_id,trackers_used').eq('org_id',q.org).abortSignal(signal).maybeSingle();
   if(!capacity.error){
    const used=trackerCapacityRow(capacity.data,q.org);
    if(used!==null)data={...data,metrics:{...data.metrics,trackers:{status:'measured',value:used}}};
   }else if(signal.aborted)throw Error('read_failed');
  }
  if(q.includeReports){
   const report=await db.rpc('read_organization_report_usage',{p_org:q.org,p_actor:actor.userId,p_as_of:data.queried_at}).abortSignal(signal);
   if(report.error){if(!['42883','PGRST202','42P01'].includes(report.error.code))throw report.error;}
   else{
    const count=reportUsageResponse(report.data,data,q,actor.userId);
    data={...data,metrics:{...data.metrics,generatedReports:{status:'measured',value:count}}};
   }
  }
  if(q.includeStorage){
   const storage=await db.rpc('read_organization_storage_usage',{p_org:q.org,p_actor:actor.userId}).abortSignal(signal);
   if(storage.error){if(!['42883','PGRST202','42P01'].includes(storage.error.code))throw storage.error;}
   else data={...data,metrics:{...data.metrics,storageBytes:storageUsageResponse(storage.data,data,q,actor.userId)}};
  }
  return res.status(200).json(planUsageResponse(data,q,actor.userId));
 }catch(e){const denied=e.code==='42501';return res.status(denied?403:503).json({error:denied?'forbidden':['42883','PGRST202','42P01'].includes(e.code)?'usage_not_ready':'read_failed'});}
};}
export default createPlanUsageHandler({makeDb:signal=>createClient(process.env.SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false},global:{fetch:(url,options)=>fetch(url,{...options,signal})}})});
