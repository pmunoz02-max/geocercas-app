import {authFetch} from './authFetch';
import {automationRequest,validateDocument} from '../../lib/automation-request.js';
import {uuid} from '../../lib/automation-primitives.js';
export function automationRequestClient(org,user,request=authFetch){
 return async(operation,payload,signal)=>{
  if(window.AndroidBridge||window.Android)throw Error('forbidden');
  if(navigator.onLine===false)throw Error('offline');
  if(!uuid(org)||!uuid(user)||!uuid(operation))throw Error('invalid_request');
  const canonical=automationRequest(payload),controller=new AbortController(),stop=()=>controller.abort();
  if(signal?.aborted)throw Error('aborted');signal?.addEventListener('abort',stop,{once:true});let timer;
  try{return await Promise.race([(async()=>{
   const response=await request('/api/automation',{method:'POST',cache:'no-store',signal:controller.signal,headers:{'Content-Type':'application/json','x-automation-user':user},body:JSON.stringify({org_id:org,operation_id:operation,request:canonical})});
   const value=await response.json();if(!response.ok){const e=Error(value.error||'request_failed');e.status=response.status;throw e;}
   return validateDocument(value,org,user,{operation,request:canonical,write:true});
  })(),new Promise((_,reject)=>{timer=setTimeout(()=>{controller.abort();reject(Error('request_timeout'));},30000);})]);}
  finally{clearTimeout(timer);signal?.removeEventListener('abort',stop);}
 };
}
