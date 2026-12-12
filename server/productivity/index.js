import {productivityComparisonQuery,makeProductivityComparison} from '../../lib/productivity-comparison.js';
import {createClient} from '@supabase/supabase-js';
import {identifyOperationsActor,operationsPreview} from '../operations/index.js';
import {productivityQuery} from '../../lib/productivity-query.js';
import {operationsProductivity} from '../../lib/operations-productivity.js';
import {uuid} from '../api-lib/visits.js';
function source(value,org,user,orders){
 if(!value||value.schema_version!==1||value.kind!=='operations_productivity_source'||value.org_id!==org||value.user_id!==user||!Array.isArray(value.reports)||value.reports.length!==orders.length||typeof value.generated_at!=='string'||!Number.isFinite(Date.parse(value.generated_at)))throw Error('invalid_source');
 const seen=new Set();let count=0;
 for(const r of value.reports){if(!orders.includes(r?.order?.id)||seen.has(r.order.id)||typeof r.order.version!=='string'||!/^\d+$/.test(r.order.version)||typeof r.order.target_quantity!=='string'||!Array.isArray(r.entries))throw Error('invalid_source');seen.add(r.order.id);
  for(const name of ['declared','approved','pending','rejected'])if(typeof r.totals?.[name]!=='string')throw Error('invalid_source');
  for(const e of r.entries){if(++count>10000||typeof e.declared_quantity!=='string'||e.approved_quantity!==null&&typeof e.approved_quantity!=='string')throw Error('invalid_source');}
 }
 return value;
}
export function createProductivityHandler({makeDb,identify=identifyOperationsActor,preview=operationsPreview}){return async(req,res)=>{
 res.setHeader('Cache-Control','no-store, private');res.setHeader('Pragma','no-cache');
 if(!preview())return res.status(404).json({error:'not_available'});
 if(req.method!=='GET'){res.setHeader('Allow','GET');return res.status(405).json({error:'method_not_allowed'});}
 let q,comparison=null;try{if(req.query?.mode==='compare'){comparison=productivityComparisonQuery(req.query);q=comparison;}else q=productivityQuery(req.query);}catch{return res.status(400).json({error:'invalid_request'});}
 const token=typeof req.headers?.authorization==='string'?/^Bearer (\S+)$/i.exec(req.headers.authorization)?.[1]:null;
 if(!token)return res.status(401).json({error:'authentication_required'});
 if(req.headers?.['x-tracker-runtime']!==undefined)return res.status(403).json({error:'manager_required'});
 try{
  const db=makeDb(),actor=await identify(db,token,q.org,false);
  if(actor?.manager!==true||!uuid(actor.userId)||req.headers?.['x-productivity-user']&&req.headers['x-productivity-user']!==actor.userId)return res.status(403).json({error:'forbidden'});
  const call=db.rpc('read_operations_productivity_source',{p_org:q.org,p_actor:actor.userId,p_orders:q.orders});
  const result=await(typeof call.abortSignal==='function'?call.abortSignal(AbortSignal.timeout(20000)):call);
  if(result.error)throw result.error;
  if(Buffer.byteLength(JSON.stringify(result.data??null))>2000000)throw Error('invalid_source');
  const snapshot=source(result.data,q.org,actor.userId,q.orders);
  if(comparison){
   const report=period=>({...operationsProductivity(snapshot.reports,{orgId:q.org,groupBy:q.groupBy,...period}),kind:'operations_productivity',user_id:actor.userId,generated_at:snapshot.generated_at,source_versions:snapshot.reports.map(r=>({order_id:r.order.id,version:r.order.version}))});
   const value=makeProductivityComparison(report(q.a),report(q.b),q,actor.userId),confirmed=await identify(db,token,q.org,false);
   if(confirmed?.manager!==true||confirmed.userId!==actor.userId)return res.status(403).json({error:'forbidden'});
   if(Buffer.byteLength(JSON.stringify(value))>4000000)throw {code:'54000'};
   return res.status(200).json(value);
  }
  const metrics=operationsProductivity(snapshot.reports,{orgId:q.org,groupBy:q.groupBy,from:q.from,to:q.to});
  return res.status(200).json({...metrics,kind:'operations_productivity',user_id:actor.userId,generated_at:snapshot.generated_at,source_versions:snapshot.reports.map(r=>({order_id:r.order.id,version:r.order.version}))});
 }catch(e){const unavailable=['42883','42P01','PGRST202','PGRST205'].includes(e?.code),denied=e?.code==='42501',limit=e?.code==='54000';return res.status(unavailable?503:denied?403:limit?422:503).json({error:unavailable?'productivity_not_ready':denied?'forbidden':limit?'report_limit':['57014','55P03','40001','40P01'].includes(e?.code)||['TimeoutError','AbortError'].includes(e?.name)?'retry_later':'invalid_source'});}
};}
export default createProductivityHandler({makeDb:()=>createClient(process.env.SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false},global:{fetch:(url,options)=>fetch(url,{...options,signal:AbortSignal.timeout(20000)})}})});
