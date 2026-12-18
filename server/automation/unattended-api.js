import {createClient} from '@supabase/supabase-js';
import {identifyOperationsActor,operationsPreview} from '../operations/index.js';
import {uuid} from './contract.js';
import {automationError} from './index.js';
import {runUnattendedPilot,pilotOrg} from './unattended-pilot.js';
const exact=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
export function createUnattendedHandler({makeDb,identify=identifyOperationsActor,preview=operationsPreview,pilot=runUnattendedPilot}){return async(req,res)=>{
 res.setHeader('Cache-Control','no-store, private');res.setHeader('X-Content-Type-Options','nosniff');
 if(!preview())return res.status(404).json({error:'not_available'});
 if(!['GET','POST'].includes(req.method)){res.setHeader('Allow','GET, POST');return res.status(405).json({error:'method_not_allowed'});}
 const token=/^Bearer (\S+)$/i.exec(req.headers?.authorization||'')?.[1];
 if(!token||token.length>8192)return res.status(401).json({error:'authentication_required'});
 if(req.headers?.['x-tracker-runtime']!==undefined)return res.status(403).json({error:'manager_required'});
 let org,body,runOnce=false;
 try{
  const query=req.query||{};
  if(Object.keys(query).some(k=>!['route',...(req.method==='GET'?['org_id']:[])].includes(k))||query.route!==undefined&&query.route!=='automation-unattended')throw Error();
  if(req.method==='POST'){
   if(!/^application\/json(?:;|$)/i.test(req.headers?.['content-type']||''))return res.status(415).json({error:'json_required'});
   const raw=typeof req.body==='string'?req.body:JSON.stringify(req.body??null);if(Buffer.byteLength(raw)>8192)return res.status(413).json({error:'request_too_large'});
   body=JSON.parse(raw);
   runOnce=body?.action==='run_once';
   if(runOnce){
    if(!exact(body,['org_id','operation_id','action'])||body.org_id!==pilotOrg||!uuid(body.operation_id))throw Error();
   }else{
   if(!exact(body,['org_id','operation_id','expected_version','config'])||!uuid(body.operation_id)||typeof body.expected_version!=='string'||!/^(0|[1-9]\d{0,18})$/.test(body.expected_version)||BigInt(body.expected_version)>9223372036854775807n)throw Error();
   const c=body.config;
   if(!exact(c,['enabled','expires_at','templates','daily_jobs','daily_bytes'])||typeof c.enabled!=='boolean'||typeof c.expires_at!=='string'||c.expires_at.length>40||!Number.isFinite(Date.parse(c.expires_at))||!Array.isArray(c.templates)||c.templates.length<1||c.templates.length>20||!c.templates.every(uuid)||new Set(c.templates.map(x=>x.toLowerCase())).size!==c.templates.length||!Number.isInteger(c.daily_jobs)||c.daily_jobs<1||c.daily_jobs>10||!Number.isInteger(c.daily_bytes)||c.daily_bytes<2097152||c.daily_bytes>62914560)throw Error();
   }
   org=body.org_id;
  }else org=query.org_id;
  if(!uuid(org))throw Error();org=org.toLowerCase();
 }catch{return res.status(400).json({error:'invalid_request'});}
 const controller=new AbortController();const stop=()=>controller.abort();const timer=setTimeout(stop,runOnce?45000:20000);
 req.once?.('aborted',stop);res.once?.('close',stop);
 try{
  const db=makeDb(controller.signal);const actor=await identify(db,token,org,false);
  if(controller.signal.aborted)throw Object.assign(Error('timeout'),{code:'57014'});
  if(actor?.manager!==true||!uuid(actor.userId))return res.status(403).json({error:'forbidden'});
  if(runOnce){
   const cleanupController=new AbortController();let cleanupTimer;
   try{
    const value=await pilot(db,{org,actor:actor.userId,operation:body.operation_id.toLowerCase(),signal:controller.signal},{cleanupDb:()=>{cleanupTimer=setTimeout(()=>cleanupController.abort(),8000);return makeDb(cleanupController.signal);}});
    return res.status(200).json(value);
   }finally{clearTimeout(cleanupTimer);cleanupController.abort();}
  }
  const args=req.method==='GET'?{p_org:org,p_actor:actor.userId}:{p_org:org,p_actor:actor.userId,p_operation:body.operation_id.toLowerCase(),p_expected_version:body.expected_version,p_config:body.config};
  const call=db.rpc(req.method==='GET'?'read_operation_unattended':'configure_operation_unattended',args);
  const r=await (typeof call.abortSignal==='function'?call.abortSignal(controller.signal):call);
  if(r.error)throw r.error;if(controller.signal.aborted)throw Object.assign(Error('timeout'),{code:'57014'});
  if(!r.data||r.data.org_id!==org||Buffer.byteLength(JSON.stringify(r.data))>100000)throw Error('invalid_source');
  return res.status(200).json(r.data);
 }catch(e){const error=automationError(e,req.method==='POST');return res.status(error.status).json({error:error.error,...(error.retry_same_operation?{retry_same_operation:true}:{})});}
 finally{clearTimeout(timer);controller.abort();req.removeListener?.('aborted',stop);res.removeListener?.('close',stop);}
};}
export default createUnattendedHandler({makeDb:signal=>createClient(process.env.SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false},global:{fetch:(url,options)=>fetch(url,{...options,signal:options?.signal?AbortSignal.any([signal,options.signal]):signal})}})});
