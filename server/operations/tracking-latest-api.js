import {createClient} from '@supabase/supabase-js';
import {identifyOperationsActor,operationsPreview} from './index.js';
import {uuid} from '../../lib/automation-primitives.js';
import {trackingPage} from '../../lib/tracking-latest.js';
export function createTrackingLatestHandler({makeDb,identify=identifyOperationsActor,preview=operationsPreview}){return async(req,res)=>{
 res.setHeader('Cache-Control','no-store, private');
 if(!preview())return res.status(404).json({error:'not_available'});
 if(req.method!=='GET')return res.status(405).json({error:'method_not_allowed'});
 const token=/^Bearer (\S+)$/i.exec(req.headers?.authorization||'')?.[1];
 if(!token||token.length>8192)return res.status(401).json({error:'authentication_required'});
 if(req.headers?.['x-tracker-runtime']!==undefined)return res.status(403).json({error:'forbidden'});
 const q=req.query||{},org=q.org_id,after=q.after_user??null;
 if(!uuid(org)||(after!==null&&!uuid(after))||Object.keys(q).some(k=>!['route','org_id','after_user'].includes(k))||req.body!=null&&req.body!=='')return res.status(400).json({error:'invalid_request'});
 try{
 const db=makeDb(),actor=await identify(db,token,org,false);
 if(!actor?.manager||!uuid(actor.userId)||req.headers['x-gps-user']!==actor.userId)return res.status(403).json({error:'forbidden'});
 const {data,error}=await db.rpc('read_tracking_latest_preview',{p_org:org,p_actor:actor.userId,p_limit:500,p_after_user:after}).abortSignal(AbortSignal.timeout(12000));
 if(error)throw error;
 return res.status(200).json(trackingPage(data,org,actor.userId,after));
 }catch(e){return res.status(e.code==='42501'?403:503).json({error:e.code==='42501'?'forbidden':'gps_read_unavailable'});}
};}
export default createTrackingLatestHandler({makeDb:()=>createClient(process.env.SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false}})});
