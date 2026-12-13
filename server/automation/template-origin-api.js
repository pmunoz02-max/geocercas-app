import {createClient} from '@supabase/supabase-js';
import {identifyOperationsActor,operationsPreview} from '../operations/index.js';
import {templateOriginQuery,templateOriginResponse} from '../../lib/automation-template-origin.js';
function bounded(start,signal){return new Promise((resolve,reject)=>{const abort=()=>reject({code:'57014'});if(signal.aborted)return abort();signal.addEventListener('abort',abort,{once:true});Promise.resolve().then(()=>{if(signal.aborted)throw {code:'57014'};return start();}).then(resolve,reject).finally(()=>signal.removeEventListener('abort',abort));});}
export function createTemplateOriginHandler({makeDb,identify=identifyOperationsActor,preview=operationsPreview,deadlineMs=25000}){return async(req,res)=>{
 res.setHeader('Cache-Control','no-store, private');res.setHeader('Pragma','no-cache');res.setHeader('X-Content-Type-Options','nosniff');
 if(!preview())return res.status(404).json({error:'not_available'});
 if(req.method!=='GET'){res.setHeader('Allow','GET');return res.status(405).json({error:'method_not_allowed'});}
 const token=typeof req.headers?.authorization==='string'?/^Bearer (\S+)$/i.exec(req.headers.authorization)?.[1]:null;
 if(!token||token.length>8192)return res.status(401).json({error:'authentication_required'});
 if(req.headers?.['x-tracker-runtime']!==undefined)return res.status(403).json({error:'manager_required'});
 let q;try{if((req.url?.length||0)>2048||req.body!=null&&req.body!==''&&!(typeof req.body==='object'&&!Array.isArray(req.body)&&Object.keys(req.body).length===0))throw Error();q=templateOriginQuery(req.query);}catch{return res.status(400).json({error:'invalid_request'});}
 const c=new AbortController(),stop=()=>c.abort(),timer=setTimeout(stop,deadlineMs);req.once?.('aborted',stop);res.once?.('close',stop);if(req.aborted||res.destroyed||res.writableEnded)stop();
 try{const db=makeDb(c.signal),actor=await bounded(()=>identify(db,token,q.org,false),c.signal);
  if(actor?.manager!==true||typeof actor.userId!=='string'||!/^[a-f0-9]{8}-[a-f0-9]{4}-[1-5][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(actor.userId)||req.headers?.['x-automation-user']!==undefined&&req.headers['x-automation-user']!==actor.userId)throw {code:'42501'};
  const result=await bounded(()=>{const call=db.rpc('read_template_operation_origin',{p_org:q.org,p_actor:actor.userId,p_job:q.job});return typeof call.abortSignal==='function'?call.abortSignal(c.signal):call;},c.signal);
  if(result.error)throw result.error;if(Buffer.byteLength(JSON.stringify(result.data??null))>600000)throw Error();const value=templateOriginResponse(result.data,q.org,actor.userId,q.job);
  const current=await bounded(()=>identify(db,token,q.org,false),c.signal);if(current?.manager!==true||current.userId!==actor.userId)throw {code:'42501'};
  if(!req.aborted&&!res.destroyed&&!res.writableEnded)return res.status(200).json(value);
 }catch(e){if(req.aborted||res.destroyed||res.writableEnded)return;
  const missing=['42P01','42883','PGRST202','PGRST205'].includes(e?.code),denied=e?.code==='42501',notFound=e?.code==='P0002',invalid=String(e?.code||'').startsWith('22'),retry=['55P03','57014','40001','40P01'].includes(e?.code);
  return res.status(denied?403:notFound?404:invalid?422:503).json({error:missing?'origin_not_ready':denied?'forbidden':notFound?'not_found':invalid?'invalid_request':retry?'retry_later':'invalid_response'});
 }finally{clearTimeout(timer);c.abort();req.removeListener?.('aborted',stop);res.removeListener?.('close',stop);}
};}
export default createTemplateOriginHandler({makeDb:signal=>createClient(process.env.SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false},global:{fetch:(url,options)=>fetch(url,{...options,signal:options?.signal?AbortSignal.any([signal,options.signal]):signal})}})});
