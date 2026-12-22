import {readOperationsResponse,operationsTransportError} from './operationsErrors';
import {createOperationsReconciliationClient} from './operationsReconciliation';
import {authFetch} from './authFetch';
export function operationsTransport({orgId,userId,runtime,isCurrent=()=>true}){
 const transport=async(body=null,query={})=>{
  let response;const native=globalThis.window?.AndroidBridge||globalThis.window?.Android;
  if(runtime&&native?.operationsRequest){
   response=await new Promise((resolve,reject)=>{const id=crypto.randomUUID();const cleanup=()=>{clearTimeout(timer);window.removeEventListener('geofield-operations-response',finish);};const finish=event=>{if(event.detail?.id!==id)return;cleanup();resolve({status:event.detail.status,ok:event.detail.status>=200&&event.detail.status<300,json:async()=>JSON.parse(event.detail.body)});};const timer=setTimeout(()=>{cleanup();reject(operationsTransportError('timeout'));},45000);window.addEventListener('geofield-operations-response',finish);try{native.operationsRequest(id,JSON.stringify({org_id:orgId,user_id:userId,body,query}));}catch{cleanup();reject(operationsTransportError('network_error'));}});
  }else{
   if(runtime&&native)throw Error('android_update_required');
   const address='/api/operations'+(!body?'?'+new URLSearchParams({org_id:orgId,...query}):'');
   const options={...(body?{method:'POST',body:JSON.stringify(body)}:{}),headers:{'Content-Type':'application/json','x-operations-user':userId}};
   if(runtime){if(runtime.orgId!==orgId||runtime.trackerUserId!==userId)throw Error('identity_changed');try{response=await fetch(address,{...options,headers:{...options.headers,Authorization:'Bearer '+runtime.runtimeToken,'x-tracker-runtime':'1'}});}catch{throw operationsTransportError('network_error');}}
   else{try{response=await authFetch(address,options);}catch{throw operationsTransportError('network_error');}}
  }
  return readOperationsResponse(response);
 };
 // Explicit and separate read capability: never connected to flush/acknowledgment.
 const reconcile=createOperationsReconciliationClient({orgId,userId,isCurrent});
 transport.reconcileHistorical=(key,historicalJson)=>runtime?Promise.resolve(Object.freeze({status:'inconclusive',reason:'web_session_required',readOnly:true,canDispatch:false,localStateChanged:false})):reconcile(key,historicalJson);
 return transport;
}
