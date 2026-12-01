import {authFetch} from './authFetch';
import {uuid} from '../../lib/automation-primitives.js';
import {dispatchBody,dispatchCandidates,dispatchBatchResult} from '../../lib/automation-dispatch.js';
import {scheduleReceipt} from '../../lib/automation-schedules.js';
const fail=()=>{throw Error('invalid_response');};
export const batchStorageKey=(org,user)=>'geofield-dispatch-batch-v1:'+JSON.stringify([org,user]);
export function batchPlan(value,org,user){
 if(!value||Object.keys(value).sort().join(',')!=='items,org_id,schema_version,user_id'||value.schema_version!==1||value.org_id!==org||value.user_id!==user)throw Error('storage');
 try{const parsed=dispatchBody({org_id:org,action:'dispatch_batch',items:value.items});return {schema_version:1,org_id:org,user_id:user,items:parsed.items};}catch{throw Error('storage');}
}
export function readBatchPlan(org,user){const raw=localStorage.getItem(batchStorageKey(org,user));return raw===null?null:batchPlan(JSON.parse(raw),org,user);}
async function changePlan(plan,remove){
 const key=batchStorageKey(plan.org_id,plan.user_id);if(!navigator.locks?.request)throw Error('storage');
 return navigator.locks.request(key,async()=>{const existing=readBatchPlan(plan.org_id,plan.user_id);
  if(existing&&JSON.stringify(existing)!==JSON.stringify(plan)||remove&&!existing)throw Error('storage_conflict');
  if(remove){localStorage.removeItem(key);if(localStorage.getItem(key)!==null)throw Error('storage');}
  else {localStorage.setItem(key,JSON.stringify(plan));if(localStorage.getItem(key)!==JSON.stringify(plan))throw Error('storage');}
 });
}
export const saveBatchPlan=plan=>changePlan(batchPlan(plan,plan.org_id,plan.user_id),false);
export const clearBatchPlan=plan=>changePlan(batchPlan(plan,plan.org_id,plan.user_id),true);
export function automationDispatchClient(org,user,request=authFetch){
 async function call(path,query,body,signal,ms=35000){
  if(window.AndroidBridge||window.Android)throw Error('forbidden');if(navigator.onLine===false)throw Error('offline');if(!uuid(org)||!uuid(user))throw Error('invalid_request');
  const c=new AbortController(),stop=()=>c.abort();if(signal?.aborted)throw Object.assign(Error('aborted'),{name:'AbortError'});signal?.addEventListener('abort',stop,{once:true});let timer,onAbort;
  try{return await Promise.race([(async()=>{const r=await request(path+(body?'':'?'+new URLSearchParams({org_id:org,...query})),{method:body?'POST':'GET',cache:'no-store',signal:c.signal,headers:{'x-automation-user':user,...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});const v=await r.json();if(!r.ok){const e=Error(v.error||'request_failed');e.status=r.status;throw e;}if(JSON.stringify(v).length>150000)fail();return v;})(),new Promise((_,reject)=>{timer=setTimeout(()=>{reject(Error(body?'uncertain_result':'read_timeout'));c.abort();},ms);}),new Promise((_,reject)=>{onAbort=()=>reject(Object.assign(Error('aborted'),{name:'AbortError'}));c.signal.addEventListener('abort',onAbort,{once:true});})]);}finally{clearTimeout(timer);signal?.removeEventListener('abort',stop);if(onAbort)c.signal.removeEventListener('abort',onAbort);}
 }
 return {
  candidates:async signal=>{try{return dispatchCandidates(await call('/api/automation-dispatch',{},null,signal),org,user,5);}catch(e){if(e.message==='invalid_source')fail();throw e;}},
  dispatch:async(plan,signal)=>{const p=batchPlan(plan,org,user);try{return dispatchBatchResult(await call('/api/automation-dispatch',null,{org_id:org,action:'dispatch_batch',items:p.items},signal,55000),org,user,p.items);}catch(e){if(e.message==='invalid_source')fail();throw e;}},
  recover:async(plan,signal)=>{const p=batchPlan(plan,org,user),c=new AbortController(),stop=()=>c.abort(),results=[];signal?.addEventListener('abort',stop,{once:true});if(signal?.aborted)stop();const timer=setTimeout(stop,55000);
   try{for(const item of p.items){if(c.signal.aborted)throw Object.assign(Error('read_timeout'),{name:'AbortError'});try{
    const v=await call('/api/automation-schedules',{mode:'operation',id:item.operation_id},null,c.signal);
    const receipt=scheduleReceipt(v,org,user,{operation:item.operation_id,command:{action:'dispatch',schedule_id:item.schedule_id,expected_version:item.expected_version}});results.push({item,receipt});
   }catch(e){if(e.status!==404)throw e;results.push({item,receipt:null});}}return results;
   }catch(e){if(c.signal.aborted&&!signal?.aborted)throw Error('read_timeout');throw e;}finally{clearTimeout(timer);signal?.removeEventListener('abort',stop);}
  }
 };
}
