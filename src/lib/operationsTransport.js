import {createOperationsReconciliationClient} from './operationsReconciliation';
import {authFetch} from './authFetch';
export function operationsTransport({orgId,userId,runtime,isCurrent=()=>true}){
 const transport=async(body=null,query={})=>{
  let response;const native=globalThis.window?.AndroidBridge||globalThis.window?.Android;
  if(runtime&&native?.operationsRequest){
   response=await new Promise((resolve,reject)=>{const id=crypto.randomUUID();const finish=event=>{if(event.detail?.id!==id)return;clearTimeout(timer);window.removeEventListener('geofield-operations-response',finish);try{resolve({status:event.detail.status,ok:event.detail.status>=200&&event.detail.status<300,json:async()=>JSON.parse(event.detail.body)});}catch{reject(Error('invalid_response'));}};const timer=setTimeout(()=>{window.removeEventListener('geofield-operations-response',finish);reject(Error('timeout'));},45000);window.addEventListener('geofield-operations-response',finish);native.operationsRequest(id,JSON.stringify({org_id:orgId,user_id:userId,body,query}));});
  }else{
   if(runtime&&native)throw Error('android_update_required');
   const address='/api/operations'+(!body?'?'+new URLSearchParams({org_id:orgId,...query}):'');
   const options={...(body?{method:'POST',body:JSON.stringify(body)}:{}),headers:{'Content-Type':'application/json','x-operations-user':userId}};
   if(runtime){if(runtime.orgId!==orgId||runtime.trackerUserId!==userId)throw Error('identity_changed');response=await fetch(address,{...options,headers:{...options.headers,Authorization:'Bearer '+runtime.runtimeToken,'x-tracker-runtime':'1'}});}
   else response=await authFetch(address,options);
  }
  const value=await response.json();if(!response.ok){const error=Error(value.error);error.code=value.error;error.status=response.status;throw error;}return value;
 };
 // Explicit and separate read capability: never connected to flush/acknowledgment.
 const reconcile=createOperationsReconciliationClient({orgId,userId,isCurrent});
 transport.reconcileHistorical=(key,historicalJson)=>runtime?Promise.resolve(Object.freeze({status:'inconclusive',reason:'web_session_required',readOnly:true,canDispatch:false,localStateChanged:false})):reconcile(key,historicalJson);
 return transport;
}
