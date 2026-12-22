import {supabase,SUPABASE_URL,detectEnvKind} from './supabaseClient';
import {normalizeHistoricalOperation} from './operationsHistory';
import {readReconciliationRecord} from './operationsReconciliationStore';
// These modules contain only protocol validation, never Auth, service credentials,
// RPC invocation or Storage. Browser builds substitute their platform seam only.
import {parseHistoricalJson,historicalJsonValue,historicalNumberText,HISTORICAL_JSON_LIMITS} from '../../server/operations/historicalJson.js';
import {validateHistoricalReconciliation} from '../../server/operations/reconciliationValidation.js';
import {validateReconciliationResponse} from '../../server/operations/reconciliationResponse.js';
const preview='https://mujwsfhkocsuuahlrssn.supabase.co';
const own=(o,k)=>Object.hasOwn(o,k);
const identity=async()=>{const {data,error}=await supabase.auth.getSession();return error?null:data?.session?{userId:data.session.user?.id,token:data.session.access_token}:null;};
// Strict lexical match to persisted numeric values; never reconstruct an envelope
// from a receipt, metadata or a parsed body. Unknown original lexemes stay unknown.
function matches(value,stored){
 const number=historicalNumberText(value);
 if(number!==null)return typeof stored==='number'&&Number.isFinite(stored)&&(!Number.isInteger(stored)||Number.isSafeInteger(stored))&&number===JSON.stringify(stored);
 if(value===null||typeof value!=='object')return value===stored;
 if(!stored||typeof stored!=='object'||Array.isArray(value)!==Array.isArray(stored))return false;
 const descriptors=Object.getOwnPropertyDescriptors(stored),keys=Object.keys(value);
 if(Reflect.ownKeys(descriptors).some(k=>typeof k!=='string'||(!Array.isArray(stored)||k!=='length')&&!keys.includes(k)))return false;
 return keys.every(k=>own(descriptors,k)&&own(descriptors[k],'value')&&matches(value[k],descriptors[k].value));
}
function snapshot(record,key,scope,request){
 if(!record||record.key!==key)return null;
 const n=normalizeHistoricalOperation(record);
 return n.status==='normalized'&&n.scope===scope&&n.operationId===request.operation_id&&matches(request,record.body)?n:null;
}
async function readText(response,signal){
 if(!/^application\/json(?:;|$)/i.test(response.headers.get('content-type')||'')||!response.body||response.redirected)throw Error('invalid_response');
 const length=response.headers.get('content-length');if(length&&(!/^\d{1,10}$/.test(length)||BigInt(length)>BigInt(HISTORICAL_JSON_LIMITS.bytes)))throw Error('invalid_response');
 const reader=response.body.getReader(),decoder=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true});let bytes=0,chunks=0,text='';
 const cancel=()=>{void reader.cancel().catch(()=>{});};signal.addEventListener('abort',cancel,{once:true});
 try{while(true){const part=await reader.read();if(signal.aborted)throw Error('unavailable');if(part.done)break;
  if(!(part.value instanceof Uint8Array)||++chunks>65536||(bytes+=part.value.byteLength)>HISTORICAL_JSON_LIMITS.bytes)throw Error('invalid_response');
  text+=decoder.decode(part.value,{stream:true});
 }return text+decoder.decode();}finally{signal.removeEventListener('abort',cancel);void reader.cancel().catch(()=>{});reader.releaseLock();}
}
const states={confirmed:'confirmed',not_found_as_of:'absent',payload_mismatch:'discrepant',evidence_incomplete:'inconclusive'};
/** Explicit read query only. Returned evidence is NOT an IndexedDB acknowledgment. */
export function createOperationsReconciliationClient({orgId,userId,getIdentity=identity,readRecord=readReconciliationRecord,fetchImpl=globalThis.fetch,environment=()=>({kind:detectEnvKind(),url:SUPABASE_URL}),isCurrent=()=>true,timeoutMs=15000}={}){
 if(!Number.isInteger(timeoutMs)||timeoutMs<1||timeoutMs>20000)throw Error('invalid_timeout');
 return async(key,historicalJson)=>{
  const scope=orgId+':'+userId;
  const result=(status,reason,extra={})=>Object.freeze({status,reason,scope,readOnly:true,canDispatch:false,localStateChanged:false,...extra});
  const inconclusive=reason=>result('inconclusive',reason);
  let timer;const controller=new AbortController();
  const work=async()=>{
   const env=environment();if(env.kind!=='preview'||env.url!==preview)return inconclusive('not_available');
   if(!isCurrent())return inconclusive('identity_changed');
   if(typeof historicalJson!=='string')return inconclusive('historical_payload_required');
   let document,request;
   try{document=parseHistoricalJson(historicalJson);request=historicalJsonValue(document);if(!validateHistoricalReconciliation(request,{numberText:historicalNumberText}).ok)return inconclusive('invalid_request');}catch{return inconclusive('invalid_request');}
   const actor=await getIdentity();if(!actor||actor.userId!==userId||typeof actor.token!=='string'||!actor.token||actor.token.length>8192||/\s/.test(actor.token))return inconclusive('authentication_required');
   const row=await readRecord(key),initial=snapshot(row,key,scope,request);
   if(!initial||request.org_id!==orgId)return inconclusive('historical_identity_or_payload_mismatch');
   const ready=await getIdentity();
   if(!ready||ready.userId!==userId||ready.token!==actor.token||!isCurrent()||controller.signal.aborted)return inconclusive('identity_changed');
   const response=await fetchImpl('/api/operations-reconciliation',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+actor.token},body:historicalJson,cache:'no-store',credentials:'omit',redirect:'error',signal:controller.signal});
   if(response.status!==200){void response.body?.cancel().catch(()=>{});return inconclusive(({401:'authentication_required',403:'forbidden',404:'not_available',503:'unavailable'})[response.status]||'request_failed');}
   let raw,evidence;
   try{raw=await readText(response,controller.signal);evidence=parseHistoricalJson(raw);validateReconciliationResponse(evidence,document,{orgId,userId});}catch{return inconclusive('invalid_response');}
   const nextActor=await getIdentity(),next=await readRecord(key);
   if(!nextActor||nextActor.userId!==userId||!isCurrent()||controller.signal.aborted)return inconclusive('identity_changed');
   if(!snapshot(next,key,scope,request)||next.revision!==row.revision||next.state!==row.state||next.type!==row.type)return inconclusive('record_changed');
   const value=historicalJsonValue(evidence);
   return result(states[value.request.status],value.request.reason,{operationId:request.operation_id,serverStatus:value.request.status,evidence:raw,...(own(row,'revision')?{revision:row.revision}:{})});
  };
  const deadline=new Promise(resolve=>{timer=setTimeout(()=>{controller.abort();resolve(inconclusive('unavailable'));},timeoutMs);});
  try{return await Promise.race([work(),deadline]);}catch{return inconclusive('unavailable');}finally{clearTimeout(timer);controller.abort();}
 };
}
