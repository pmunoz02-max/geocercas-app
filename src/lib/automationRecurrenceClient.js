import {authFetch} from './authFetch';
import {uuid} from '../../lib/automation-primitives.js';
import {recurrenceQuery,recurrenceResponse} from '../../lib/automation-recurrences.js';
export function automationRecurrenceClient(org,user,request=authFetch){
 async function call(query,signal){
  if(window.AndroidBridge||window.Android)throw Error('forbidden');if(navigator.onLine===false)throw Error('offline');if(!uuid(user))throw Error('invalid_request');
  const q=recurrenceQuery({org_id:org,...query}),c=new AbortController(),stop=()=>c.abort();if(signal?.aborted)throw Object.assign(Error('aborted'),{name:'AbortError'});signal?.addEventListener('abort',stop,{once:true});let timer,onAbort;
  const params={org_id:q.org,mode:q.mode,...(q.id?{id:q.id}:{}),...(q.after?{after:q.after}:{}),...(q.limit?{limit:String(q.limit)}:{}),...(q.from?{from:q.from,days:String(q.days)}:{})};
  try{return await Promise.race([(async()=>{const r=await request('/api/automation-recurrences?'+new URLSearchParams(params),{method:'GET',cache:'no-store',signal:c.signal,headers:{'x-automation-user':user}});if(c.signal.aborted)throw Object.assign(Error('aborted'),{name:'AbortError'});const v=await r.json();if(!r.ok){const e=Error(v.error||'request_failed');e.status=r.status;throw e;}if(JSON.stringify(v).length>250000)throw Error('invalid_response');return recurrenceResponse(v,q,user);})(),new Promise((_,reject)=>{timer=setTimeout(()=>{reject(Error('read_timeout'));c.abort();},30000);}),new Promise((_,reject)=>{onAbort=()=>reject(Object.assign(Error('aborted'),{name:'AbortError'}));c.signal.addEventListener('abort',onAbort,{once:true});})]);}finally{clearTimeout(timer);signal?.removeEventListener('abort',stop);if(onAbort)c.signal.removeEventListener('abort',onAbort);}
 }
 return {list:(after,signal)=>call({mode:'list',...(after?{after}:{}),limit:'25'},signal),detail:(id,signal)=>call({mode:'detail',id},signal),project:(id,from,days,limit,signal)=>call({mode:'projection',id,from,days:String(days),limit:String(limit)},signal)};
}
