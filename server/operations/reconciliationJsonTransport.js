import {types as nodeTypes} from 'node:util';
import {resolveReconciliationIdentity} from './reconciliationIdentity.js';
import {historicalUuid,validateHistoricalReconciliation} from './reconciliationValidation.js';
import {HISTORICAL_JSON_LIMITS,HistoricalJsonError,isHistoricalJsonError,historicalJsonValue,historicalJsonSource,historicalJsonFragment,historicalNumberText,parseHistoricalJson} from './historicalJson.js';

const previewUrl='https://mujwsfhkocsuuahlrssn.supabase.co';
const identities=new WeakMap();
const fail=code=>{throw new HistoricalJsonError(code);};
function canonical(value){if(!historicalUuid(value))return null;const hex=value.replace(/[{}-]/g,'').toLowerCase();return hex.slice(0,8)+'-'+hex.slice(8,12)+'-'+hex.slice(12,16)+'-'+hex.slice(16,20)+'-'+hex.slice(20);}

// The caller supplies its trusted Preview database client.
// This capability cannot be created from a request body or an asserted actor/runtime.
export async function resolveHistoricalRpcIdentity(db,request,organization){
 const org=canonical(organization);
 const result=await resolveReconciliationIdentity(db,request,org??organization);
 if(!result.ok)return result;
 const context=Object.freeze(Object.create(null));identities.set(context,{identity:result.context,used:false});return {ok:true,context};
}
export function validateHistoricalJsonRequest(document){return validateHistoricalReconciliation(historicalJsonValue(document),{numberText:historicalNumberText});}
function identity(context){const entry=identities.get(context);if(!entry||entry.used)fail('forbidden');return entry;}
export function historicalRpcIdentityAssertions(context){return identity(context).identity;}
export function historicalRpcBody(document,context){
 const {identity:actor}=identity(context),request=historicalJsonValue(document);
 const validation=validateHistoricalJsonRequest(document);
 if(!validation.ok)fail('invalid_request');
 if((['C','W'].includes(validation.family)||request.action==='review_progress')&&(!actor.manager||actor.runtime))fail('forbidden');
 if(canonical(request.org_id)!==canonical(actor.orgId))fail('forbidden');
 const data=historicalJsonFragment(document,request.data);
 // Only trusted scalar assertions are encoded normally. p_data is its original
 // raw JSON fragment: never send lossless scalars through SDK JSON.stringify.
 const body='{"p_org":'+JSON.stringify(actor.orgId)+',"p_actor":'+JSON.stringify(actor.userId)+',"p_runtime":'+(actor.runtime?'true':'false')+',"p_operation":'+JSON.stringify(request.operation_id)+',"p_action":'+JSON.stringify(request.action)+',"p_data":'+data+'}';
 if(Buffer.byteLength(body,'utf8')>HISTORICAL_JSON_LIMITS.bytes+1024)fail('invalid_request');
 return body;
}
async function responseText(response,signal){
 const declared=response.headers.get('content-length');
 if(declared&&(!/^[0-9]+$/.test(declared)||declared.length>10||BigInt(declared)>BigInt(HISTORICAL_JSON_LIMITS.bytes)))fail('invalid_response');
 if(!/^application\/json(?:;|$)/i.test(response.headers.get('content-type')||''))fail('invalid_response');
 if(!response.body)fail('invalid_response');
 const reader=response.body.getReader(),parts=[];let length=0,chunks=0;
 const abort=()=>{void reader.cancel().catch(()=>{});};signal.addEventListener('abort',abort,{once:true});
 try{
  while(true){const item=await reader.read();if(item.done)break;
   if(++chunks>65536||!nodeTypes.isUint8Array(item.value)||length+item.value.byteLength>HISTORICAL_JSON_LIMITS.bytes){void reader.cancel().catch(()=>{});fail('invalid_response');}
   length+=item.value.byteLength;parts.push(Buffer.from(item.value));
  }
 }finally{signal.removeEventListener('abort',abort);reader.releaseLock();}
 return Buffer.concat(parts,length);
}
function rpcFailure(status,document){
 const code=document?historicalJsonValue(document)?.code:null;
 if(code==='42501')fail('forbidden');
 if(typeof code==='string'&&(code.startsWith('08')||['57014','55P03','40P01','53300','57P01','57P02','57P03','PGRST000','PGRST001','PGRST002','PGRST003','PGRST202','PGRST205','42P01','42883'].includes(code)))fail('reconciliation_unavailable');
 if(typeof code==='string'&&code.startsWith('22'))fail('invalid_rpc_request');
 if(status===400&&code==null)fail('invalid_request');
 fail('request_failed');
}
function checkResponse(document,request,actor){
 const result=historicalJsonValue(document);
 if(!result||Array.isArray(result)||historicalNumberText(result.contract_version)!=='1'||result.can_dispatch!==false||canonical(result.scope?.org_id)!==canonical(actor.orgId)||canonical(result.scope?.actor_id)!==canonical(actor.userId)||canonical(result.operation_id)!==canonical(request.operation_id)||result.action!==request.action||!['confirmed','not_found_as_of','evidence_incomplete','payload_mismatch'].includes(result.request?.status))fail('invalid_response');
 if(result.request.status==='confirmed'&&(result.request.payload_match!==true||!result.request.receipt||typeof result.request.receipt!=='object'||Array.isArray(result.request.receipt)||historicalNumberText(result.request.receipt)!==null))fail('invalid_response');
 // Do not infer a confirmation or an absence from HTTP status; retain the SQL document.
 return document;
}

// Prepared transport only: no route, worker, retries or automatic invocation.
// The only URL is this Preview read RPC. No SDK serializer and no dynamic RPC name.
export function createHistoricalReconciliationTransport({fetchImpl=globalThis.fetch,env=process.env,timeoutMs=10000}={}){
 if(!Number.isInteger(timeoutMs)||timeoutMs<1||timeoutMs>10000)fail('invalid_request');
 return async(document,context)=>{
  if(env.VERCEL_ENV!=='preview'||env.SUPABASE_URL?.replace(/\/$/,'')!==previewUrl)fail('not_available');
  if(typeof env.SUPABASE_SERVICE_ROLE_KEY!=='string'||!env.SUPABASE_SERVICE_ROLE_KEY)fail('reconciliation_unavailable');
  const entry=identity(context),body=historicalRpcBody(document,context),request=historicalJsonValue(document);
  entry.used=true;
  const controller=new AbortController();let timer;
  const deadline=new Promise((_resolve,reject)=>{timer=setTimeout(()=>{controller.abort();reject(new HistoricalJsonError('reconciliation_unavailable'));},timeoutMs);});
  const work=(async()=>{
   let response;
   try{response=await fetchImpl(previewUrl+'/rest/v1/rpc/read_operations_reconciliation',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+env.SUPABASE_SERVICE_ROLE_KEY,apikey:env.SUPABASE_SERVICE_ROLE_KEY},body,redirect:'error',credentials:'omit',signal:controller.signal});}catch{fail('reconciliation_unavailable');}
   // User authentication already succeeded; a rejected service credential is a dependency failure.
   if(response.status===401)fail('reconciliation_unavailable');
   if(response.status===403)fail('forbidden');
   if([404,429,502,503,504].includes(response.status)||(response.status>=300&&response.status<400))fail('reconciliation_unavailable');
   let parsed;
   try{parsed=parseHistoricalJson(await responseText(response,controller.signal));}catch(error){if(isHistoricalJsonError(error))fail('invalid_response');fail('reconciliation_unavailable');}
   if(response.status!==200)rpcFailure(response.status,parsed);
   return checkResponse(parsed,request,entry.identity);
  })();
  try{return await Promise.race([work,deadline]);}catch(error){if(isHistoricalJsonError(error))throw error;fail('request_failed');}finally{clearTimeout(timer);controller.abort();}
 };
}

// Explicit lossless response serialization for a future endpoint; no object rebuild.
export const historicalRpcResponseText=document=>historicalJsonSource(document);
