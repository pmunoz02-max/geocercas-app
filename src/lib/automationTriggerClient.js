import {authFetch} from './authFetch';
import {uuid} from '../../lib/automation-primitives.js';
import {triggerQuery,triggerResponse} from '../../lib/automation-trigger.js';
export function automationTriggerClient(org,user,request=authFetch){
 async function call(query,signal){
  if(window.AndroidBridge||window.Android)throw Error('forbidden');if(navigator.onLine===false)throw Error('offline');if(!uuid(user))throw Error('invalid_request');
  const q=triggerQuery({org_id:org,...query}),params={org_id:q.org,mode:q.mode,...(q.id?{id:q.id}:{}),...(q.mode==='history'?{limit:String(q.limit),...(q.before?{before:q.before,cutoff:q.cutoff}:{})}:{})};
  const c=new AbortController(),stop=()=>c.abort();if(signal?.aborted)throw Object.assign(Error('aborted'),{name:'AbortError'});signal?.addEventListener('abort',stop,{once:true});let timer,onAbort;
  try{return await Promise.race([(async()=>{const r=await request('/api/automation-trigger?'+new URLSearchParams(params),{method:'GET',cache:'no-store',signal:c.signal,headers:{'x-automation-user':user}});if(c.signal.aborted)throw Object.assign(Error('aborted'),{name:'AbortError'});const v=await r.json();if(!r.ok){const e=Error(v.error||'request_failed');e.status=r.status;throw e;}if(JSON.stringify(v).length>131072)throw Error('invalid_source');return triggerResponse(v,q,user);})(),new Promise((_,reject)=>{timer=setTimeout(()=>{reject(Error('read_timeout'));c.abort();},30000);}),new Promise((_,reject)=>{onAbort=()=>reject(Object.assign(Error('aborted'),{name:'AbortError'}));c.signal.addEventListener('abort',onAbort,{once:true});})]);}
  finally{clearTimeout(timer);signal?.removeEventListener('abort',stop);if(onAbort)c.signal.removeEventListener('abort',onAbort);}
 }
 return {health:signal=>call({mode:'health'},signal),status:signal=>call({mode:'status'},signal),history:(cursor=null,signal)=>call({mode:'history',...(cursor||{})},signal),detail:(id,signal)=>call({mode:'detail',id},signal)};
}
