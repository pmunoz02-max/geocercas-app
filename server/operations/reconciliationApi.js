import {createClient} from '@supabase/supabase-js';
import {HISTORICAL_JSON_LIMITS,HistoricalJsonError,historicalJsonError,parseHistoricalJson,historicalJsonValue} from './historicalJson.js';
import {resolveHistoricalRpcIdentity,validateHistoricalJsonRequest,historicalRpcIdentityAssertions,createHistoricalReconciliationTransport,historicalRpcResponseText} from './reconciliationJsonTransport.js';
import {validateReconciliationResponse} from './reconciliationResponse.js';
const URL='https://mujwsfhkocsuuahlrssn.supabase.co';
const fail=code=>{throw new HistoricalJsonError(code);};
const closed=res=>res.headersSent||res.writableEnded||res.finished||res.destroyed;
function send(res,status,body){if(closed(res))return;res.statusCode=status;res.setHeader('Content-Type','application/json; charset=utf-8');res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');res.end(body);}
function publicError(_status,error){return JSON.stringify({error});}
// Only the four identity selectors are exposed; RPC/Storage/mutation methods do not exist.
export function reconciliationIdentityReader(db){
 const tables=new Set(['organizations','memberships','org_members','tracker_runtime_sessions']);
 return Object.freeze({auth:Object.freeze({getUser:token=>db.auth.getUser(token)}),from(table){
  if(!tables.has(table))fail('request_failed');
  const wrap=q=>Object.freeze({select:(...a)=>wrap(q.select(...a)),eq:(...a)=>wrap(q.eq(...a)),is:(...a)=>wrap(q.is(...a)),maybeSingle:()=>q.maybeSingle(),then:(yes,no)=>q.then(yes,no)});
  return wrap(db.from(table));
 }});
}
function checkHeaders(req){
 const h=req.headers||{},seen=new Set();
 for(let i=0;i<(req.rawHeaders?.length||0);i+=2){const k=req.rawHeaders[i].toLowerCase();if(['authorization','content-type','content-length','content-encoding','transfer-encoding'].includes(k)){if(seen.has(k))fail('invalid_request');seen.add(k);}}
 if(typeof h.authorization!=='string'||h.authorization.length>8192||!/^Bearer [^\s]+$/i.test(h.authorization))fail('authentication_required');
 if(!/^application\/json(?:\s*;\s*charset\s*=\s*utf-8)?\s*$/i.test(h['content-type']||''))return {status:415,error:'unsupported_media_type'};
 if(h['content-encoding']&&h['content-encoding']!=='identity')return {status:415,error:'unsupported_media_type'};
 if(h['transfer-encoding']!==undefined&&h['transfer-encoding']!=='chunked')fail('invalid_request');
 if(h['content-length']!==undefined){const s=h['content-length'];if(typeof s!=='string'||!/^\d{1,10}$/.test(s)||h['transfer-encoding'])fail('invalid_request');if(BigInt(s)>BigInt(HISTORICAL_JSON_LIMITS.bytes))fail('json_too_large');}
 if(req.url?.includes('?')||Object.keys(req.query||{}).length)fail('invalid_request');
 return null;
}
function readRaw(req,timeoutMs){
 // Vercel's standalone Node helper installs a lazy JSON.parse getter on body,
 // independently of Next's config.api.bodyParser, and replays the original bytes.
 // Never invoke that getter: it rounds historical numbers before validation.
 const body=Object.getOwnPropertyDescriptor(req,'body');
 if(body&&Object.hasOwn(body,'value')&&body.value!==undefined){
  if(typeof body.value!=='string'&&!Buffer.isBuffer(body.value))fail('invalid_json_input');
  return Promise.resolve(body.value);
 }
 // Only the original/replayed stream or an own raw value is authoritative.
 // Already parsed objects are rejected; no JSON.stringify reconstruction.
 return new Promise((resolve,reject)=>{
  let size=0,count=0,done=false;const parts=[];
  const finish=(error)=>{if(done)return;done=true;clearTimeout(timer);for(const [event,fn] of [['data',data],['end',end],['error',errorFn],['aborted',aborted],['close',close]])req.removeListener(event,fn);if(error){req.pause();req.once('error',()=>{});reject(error);}else resolve(Buffer.concat(parts,size));};
  const data=chunk=>{if(!Buffer.isBuffer(chunk)){finish(new HistoricalJsonError('invalid_json_input'));return;}size+=chunk.length;if(size>HISTORICAL_JSON_LIMITS.bytes||++count>65536){finish(new HistoricalJsonError('json_too_large'));return;}parts.push(chunk);};
  const end=()=>finish(),errorFn=()=>finish(new HistoricalJsonError('invalid_request')),aborted=errorFn,close=()=>{if(!req.complete&&!req.readableEnded)errorFn();};
  const timer=setTimeout(errorFn,timeoutMs);
  req.on('data',data);req.once('end',end);req.once('error',errorFn);req.once('aborted',aborted);req.once('close',close);
 });
}
async function deadline(work,ms){let timer;try{return await Promise.race([work,new Promise((_,reject)=>{timer=setTimeout(()=>reject(new HistoricalJsonError('reconciliation_unavailable')),ms);})]);}finally{clearTimeout(timer);}}
// Dedicated raw-body route: never disable JSON parsing for existing API consumers.
export function createOperationsReconciliationHandler({env=process.env,makeDb,fetchImpl=globalThis.fetch,readTimeoutMs=5000,identityTimeoutMs=10000,transportTimeoutMs=10000}={}){
 if(!Number.isInteger(readTimeoutMs)||readTimeoutMs<1||readTimeoutMs>5000||!Number.isInteger(identityTimeoutMs)||identityTimeoutMs<1||identityTimeoutMs>10000)throw new Error('invalid_configuration');
 return async(req,res)=>{
  try{
   if(closed(res))return;
   if(env.VERCEL_ENV!=='preview'||env.SUPABASE_URL?.replace(/\/$/,'')!==URL){send(res,404,publicError(404,'not_available'));return;}
   if(req.method!=='POST'){res.setHeader('Allow','POST');send(res,405,publicError(405,'method_not_allowed'));return;}
   const headerError=checkHeaders(req);if(headerError){send(res,headerError.status,publicError(headerError.status,headerError.error));return;}
   const raw=await readRaw(req,readTimeoutMs);
   if(req.headers['content-length']!==undefined&&BigInt(req.headers['content-length'])!==BigInt(Buffer.byteLength(raw)))fail('invalid_request');
   const document=parseHistoricalJson(raw);if(!validateHistoricalJsonRequest(document).ok)fail('invalid_request');
   if(!env.SUPABASE_SERVICE_ROLE_KEY)fail('reconciliation_unavailable');
   const db=makeDb?makeDb():createClient(URL,env.SUPABASE_SERVICE_ROLE_KEY,{auth:{autoRefreshToken:false,persistSession:false,detectSessionInUrl:false}});
   const identified=await deadline(resolveHistoricalRpcIdentity(reconciliationIdentityReader(db),req,historicalJsonValue(document).org_id),identityTimeoutMs);
   if(!identified.ok){const allowed={400:['invalid_org'],401:['authentication_required'],403:['forbidden'],503:['identity_unavailable'],500:['request_failed']};const status=allowed[identified.status]?.includes(identified.error)?identified.status:500;send(res,status,publicError(status,status===500?'request_failed':identified.error));return;}
   const actor=historicalRpcIdentityAssertions(identified.context);
   const transport=createHistoricalReconciliationTransport({env,fetchImpl,timeoutMs:transportTimeoutMs});
   const response=await transport(document,identified.context);
   validateReconciliationResponse(response,document,actor);
   send(res,200,historicalRpcResponseText(response));
  }catch(error){const safe=historicalJsonError(error);if(!closed(res)&&['json_too_large','invalid_request','invalid_json_input'].includes(safe.error))res.setHeader('Connection','close');send(res,safe.status,publicError(safe.status,safe.error));}
 };
}
export default createOperationsReconciliationHandler();
