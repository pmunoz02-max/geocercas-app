import {createClient} from '@supabase/supabase-js';
import {identifyOperationsActor,operationsPreview} from './index.js';
import {importReferenceBody,importReferenceResult} from '../../lib/operations-import-references.js';
const timeout=()=>Object.assign(Error('timeout'),{code:'57014'});
function bounded(start,signal){return new Promise((resolve,reject)=>{const abort=()=>reject(timeout());if(signal.aborted)return abort();signal.addEventListener('abort',abort,{once:true});Promise.resolve().then(()=>{if(signal.aborted)throw timeout();return start();}).then(resolve,reject).finally(()=>signal.removeEventListener('abort',abort));});}
export function createImportReferenceHandler({makeDb,identify=identifyOperationsActor,preview=operationsPreview,deadlineMs=25000}){return async(req,res)=>{
 res.setHeader('Cache-Control','no-store, private');res.setHeader('Pragma','no-cache');res.setHeader('X-Content-Type-Options','nosniff');
 if(!preview())return res.status(404).json({error:'not_available'});
 if(req.method!=='POST'){res.setHeader('Allow','POST');return res.status(405).json({error:'method_not_allowed'});}
 const token=typeof req.headers?.authorization==='string'?/^Bearer (\S+)$/i.exec(req.headers.authorization)?.[1]:null;
 if(!token||token.length>8192)return res.status(401).json({error:'authentication_required'});
 if(req.headers?.['x-tracker-runtime']!==undefined)return res.status(403).json({error:'forbidden'});
 let body;try{
  if(Object.keys(req.query||{}).some(k=>k!=='route')||req.query?.route!==undefined&&req.query.route!=='csv-reference-validation')throw Error();
  if(!/^application\/json(?:;|$)/i.test(req.headers?.['content-type']||''))return res.status(415).json({error:'json_required'});
  const raw=typeof req.body==='string'?req.body:JSON.stringify(req.body??null);if(Buffer.byteLength(raw)>120000)return res.status(413).json({error:'request_too_large'});body=importReferenceBody(JSON.parse(raw));
 }catch{return res.status(400).json({error:'invalid_request'});}
 const c=new AbortController(),stop=()=>c.abort(),timer=setTimeout(stop,deadlineMs);req.once?.('aborted',stop);res.once?.('close',stop);if(req.aborted||res.destroyed||res.writableEnded)stop();
 try{const db=makeDb(c.signal),actor=await bounded(()=>identify(db,token,body.org_id,false),c.signal);
  if(actor?.manager!==true||typeof actor.userId!=='string'||! /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(actor.userId)||req.headers?.['x-operations-user']!==undefined&&req.headers['x-operations-user']!==actor.userId)throw {code:'42501'};
  const result=await bounded(()=>{const r=db.rpc('validate_operation_csv_references',{p_org:body.org_id,p_actor:actor.userId,p_source_sha256:body.source_sha256,p_rows:body.rows});return typeof r.abortSignal==='function'?r.abortSignal(c.signal):r;},c.signal);
  if(result.error)throw result.error;if(Buffer.byteLength(JSON.stringify(result.data??null))>350000)throw Error('invalid_response');
  const value=importReferenceResult(result.data,body,actor.userId),after=await bounded(()=>identify(db,token,body.org_id,false),c.signal);
  if(after?.manager!==true||after.userId!==actor.userId)throw {code:'42501'};
  if(!req.aborted&&!res.destroyed&&!res.writableEnded)return res.status(200).json(value);
 }catch(e){if(req.aborted||res.destroyed||res.writableEnded)return;const missing=['42883','42P01','PGRST202','PGRST205'].includes(e?.code),denied=e?.code==='42501',invalid=String(e?.code||'').startsWith('22');return res.status(denied?403:invalid?422:503).json({error:missing?'reference_validation_not_ready':denied?(e.message==='module_disabled'?'module_disabled':'forbidden'):invalid?'invalid_request':'reference_validation_failed'});
 }finally{clearTimeout(timer);c.abort();req.removeListener?.('aborted',stop);res.removeListener?.('close',stop);}
};}
export default createImportReferenceHandler({makeDb:signal=>createClient(process.env.SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false},global:{fetch:(url,options)=>fetch(url,{...options,signal:options?.signal?AbortSignal.any([signal,options.signal]):signal})}})});
