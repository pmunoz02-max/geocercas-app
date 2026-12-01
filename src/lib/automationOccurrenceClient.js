import {authFetch} from './authFetch';
import {uuid} from '../../lib/automation-primitives.js';
import {occurrenceQuery,occurrenceBody,occurrenceReceipt} from '../../lib/automation-occurrences.js';
export function automationOccurrenceClient(org,user,request=authFetch){
 async function call(query,signal,plan=null){
  if(window.AndroidBridge||window.Android)throw Error('forbidden');if(navigator.onLine===false)throw Error('offline');if(!uuid(user))throw Error('invalid_request');
  const q=plan?occurrenceBody({org_id:org,operation_id:plan.operation,command:plan.command}):occurrenceQuery({org_id:org,...query}),c=new AbortController(),stop=()=>c.abort();if(signal?.aborted)throw Object.assign(Error('aborted'),{name:'AbortError'});signal?.addEventListener('abort',stop,{once:true});let timer,onAbort;
  const params={org_id:q.org,mode:'operation',id:q.operation};
  try{return await Promise.race([(async()=>{const r=await request('/api/automation-occurrences'+(plan?'':'?'+new URLSearchParams(params)),{method:plan?'POST':'GET',cache:'no-store',signal:c.signal,headers:{'x-automation-user':user,...(plan?{'Content-Type':'application/json'}:{})},...(plan?{body:JSON.stringify({org_id:q.org,operation_id:q.operation,command:q.command})}:{})});if(c.signal.aborted)throw Object.assign(Error('aborted'),{name:'AbortError'});const v=await r.json();if(!r.ok){const e=Error(v.error||'request_failed');e.status=r.status;throw e;}if(JSON.stringify(v).length>65536)throw Error('invalid_response');return occurrenceReceipt(v,q.org,user,{operation:q.operation,command:plan?q.command:null});})(),new Promise((_,reject)=>{timer=setTimeout(()=>{reject(Error(plan?'uncertain_result':'read_timeout'));c.abort();},30000);}),new Promise((_,reject)=>{onAbort=()=>reject(Object.assign(Error('aborted'),{name:'AbortError'}));c.signal.addEventListener('abort',onAbort,{once:true});})]);}finally{clearTimeout(timer);signal?.removeEventListener('abort',stop);if(onAbort)c.signal.removeEventListener('abort',onAbort);}
 }
 return {operation:(id,signal)=>call({mode:'operation',id},signal),write:(operation,command,signal)=>call(null,signal,{operation,command})};
}
