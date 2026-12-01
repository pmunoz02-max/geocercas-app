import {publicArtifactRead} from './artifact-read.js';
import {validateExecutionRead} from './execution-read.js';
import {createClient} from '@supabase/supabase-js';
import {identifyOperationsActor,operationsPreview} from '../operations/index.js';
import {uuid,readQuery,writeBody,validateDocument,validateList} from './contract.js';
export function automationError(e,write){const code=e?.code,msg=e?.message;
 if(['42883','42P01','PGRST202','PGRST205'].includes(code))return {status:503,error:'automation_not_ready'};
 if(code==='42501')return {status:403,error:'forbidden'};
 if(code==='P0002')return {status:404,error:'not_found'};
 if(code==='PT409'||code==='23505')return {status:409,error:'operation_conflict'};
 if(code==='40001'&&msg==='source_version_conflict')return {status:409,error:'source_version_conflict'};
 if(String(code||'').startsWith('22')||code==='23514')return {status:422,error:'invalid_request'};
 if(['55P03','57014','40001','40P01'].includes(code)||['TimeoutError','AbortError'].includes(e?.name))return {status:503,error:write?'uncertain_result':'retry_later',...(write?{retry_same_operation:true}:{})};
 return {status:503,error:'request_failed',...(write?{retry_same_operation:true}:{})};
}
export function createAutomationHandler({makeDb,identify=identifyOperationsActor,preview=operationsPreview}){return async(req,res)=>{
 res.setHeader('Cache-Control','no-store, private');res.setHeader('Pragma','no-cache');if(!preview())return res.status(404).json({error:'not_available'});
 if(!['GET','POST'].includes(req.method)){res.setHeader('Allow','GET, POST');return res.status(405).json({error:'method_not_allowed'});}
 const token=typeof req.headers?.authorization==='string'?/^Bearer (\S+)$/i.exec(req.headers.authorization)?.[1]:null;if(!token||token.length>8192)return res.status(401).json({error:'authentication_required'});
 if(req.headers?.['x-tracker-runtime']!==undefined)return res.status(403).json({error:'manager_required'});
 const write=req.method==='POST';let q;
 try{if(write){if(Object.keys(req.query||{}).some(k=>k!=='route')||req.query?.route!==undefined&&req.query.route!=='automation')throw Error('invalid_request');if(!/^application\/json(?:;|$)/i.test(req.headers?.['content-type']||''))return res.status(415).json({error:'json_required'});const raw=typeof req.body==='string'?req.body:JSON.stringify(req.body??null);if(Buffer.byteLength(raw)>65536)return res.status(413).json({error:'request_too_large'});let parsed;try{parsed=JSON.parse(raw);}catch{return res.status(400).json({error:'invalid_json'});}q=writeBody(parsed);}else q=readQuery(req.query);}catch{return res.status(400).json({error:'invalid_request'});}
 try{const db=makeDb(),actor=await identify(db,token,q.org,false);if(actor?.manager!==true||!uuid(actor.userId)||req.headers?.['x-automation-user']!==undefined&&req.headers['x-automation-user']!==actor.userId||q.owner&&q.owner!==actor.userId)return res.status(403).json({error:'forbidden'});
  const call=write?db.rpc('request_operation_automation',{p_org:q.org,p_actor:actor.userId,p_operation:q.operation,p_request:q.request}):q.mode==='artifact'?db.rpc('read_operation_automation_artifact',{p_org:q.org,p_actor:actor.userId,p_job:q.id}):q.mode==='execution'?db.rpc('read_operation_automation_execution',{p_org:q.org,p_actor:actor.userId,p_job:q.id}):db.rpc('read_operation_automation',{p_org:q.org,p_actor:actor.userId,p_mode:q.mode,p_id:q.id,p_cursor:q.cursor});
  const result=await(typeof call.abortSignal==='function'?call.abortSignal(AbortSignal.timeout(20000)):call);if(result.error)throw result.error;if(Buffer.byteLength(JSON.stringify(result.data??null))>1000000)throw Error('invalid_source');
  const value=!write&&q.mode==='artifact'?await publicArtifactRead(result.data,q.org,actor.userId,q.id):!write&&q.mode==='execution'?validateExecutionRead(result.data,q.org,actor.userId,q.id):!write&&q.mode==='requests'?validateList(result.data,q.org,actor.userId,q.cursor):validateDocument(result.data,q.org,actor.userId,{operation:write?q.operation:q.mode==='operation'?q.id:null,id:q.mode==='request'?q.id:null,request:write?q.request:null,write});return res.status(200).json(value);
 }catch(e){const mapped=automationError(e,write),{status,...body}=mapped;return res.status(status).json(body);}
};}
export default createAutomationHandler({makeDb:()=>createClient(process.env.SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false},global:{fetch:(url,options)=>fetch(url,{...options,signal:options?.signal?AbortSignal.any([options.signal,AbortSignal.timeout(20000)]):AbortSignal.timeout(20000)})}})});
