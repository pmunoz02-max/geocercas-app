import {createClient} from '@supabase/supabase-js';
import {identifyOperationsActor,operationsPreview} from './index.js';
import {uuid} from '../../lib/automation-primitives.js';
import {trackerHealthQuery,trackerHealthResponse,healthSource} from '../../lib/tracker-health.js';

// Existing columns only. Never select locations, credential hashes, payloads or Storage.
export function createTrackingHealthHandler({makeDb,identify=identifyOperationsActor,preview=operationsPreview,now=()=>new Date().toISOString()}) {
 return async(req,res)=>{
  res.setHeader('Cache-Control','no-store, private');res.setHeader('X-Content-Type-Options','nosniff');
  if(!preview())return res.status(404).json({error:'not_available'});
  if(req.method!=='GET')return res.status(405).json({error:'method_not_allowed'});
  const token=typeof req.headers?.authorization==='string'?/^Bearer (\S+)$/i.exec(req.headers.authorization)?.[1]:null;
  if(!token||token.length>8192)return res.status(401).json({error:'authentication_required'});
  const runtime=req.headers?.['x-tracker-runtime']==='1';
  if(req.headers?.['x-tracker-runtime']!==undefined&&!runtime)return res.status(400).json({error:'invalid_request'});
  let q;try{q=trackerHealthQuery(req.query);if(req.body!=null&&req.body!=='')throw Error();}catch{return res.status(400).json({error:'invalid_request'});}
  try {
   const signal=AbortSignal.timeout(12000),db=makeDb(signal);
   const actor=await identify(db,token,q.org,runtime);
   if(!actor||!uuid(actor.userId)||req.headers?.['x-health-user']!==actor.userId||
      (!actor.manager&&actor.userId!==q.subject)||runtime&&actor.manager)return res.status(403).json({error:'forbidden'});
   const [communication,persistence]=await Promise.all([
    db.from('tracker_runtime_sessions').select('org_id,tracker_user_id,last_seen_at').eq('org_id',q.org).eq('tracker_user_id',q.subject)
      .order('last_seen_at',{ascending:false,nullsFirst:false}).limit(1).abortSignal(signal).maybeSingle(),
    db.from('tracker_positions').select('org_id,user_id,recorded_at,created_at').eq('org_id',q.org).eq('user_id',q.subject)
      .order('recorded_at',{ascending:false,nullsFirst:false}).limit(1).abortSignal(signal).maybeSingle(),
   ]);
   if(signal.aborted)throw Error('read_unavailable');
   const sources={communication:healthSource(communication,q.org,q.subject,'communication'),persistence:healthSource(persistence,q.org,q.subject,'persistence')};
   // Recheck membership/role before releasing privileged metadata. No refresh/touch RPC.
   const current=await identify(db,token,q.org,runtime);
   if(!current||current.userId!==actor.userId||current.manager!==actor.manager)return res.status(403).json({error:'forbidden'});
   if(signal.aborted)throw Error('read_unavailable');
   return res.status(200).json(trackerHealthResponse({schema_version:1,kind:'tracker_health',org_id:q.org,actor_id:actor.userId,subject_id:q.subject,
    queried_at:now(),service:{state:'unknown'},...sources,synchronization:{state:'unknown',pending:null},pipeline:{evaluation:'unknown',events:'unknown'}},q.org,actor.userId,q.subject));
  } catch(error) {const denied=error?.code==='42501';return res.status(denied?403:503).json({error:denied?'forbidden':'tracker_health_unavailable'});}
 };
}
export default createTrackingHealthHandler({makeDb:signal=>createClient(process.env.SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,
 {auth:{persistSession:false},global:{fetch:(url,options)=>fetch(url,{...options,signal})}})});
