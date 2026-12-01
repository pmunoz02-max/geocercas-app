import {authFetch} from './authFetch';import {uuid} from '../../lib/automation-primitives.js';
import {occurrenceReadQuery,occurrenceHistoryResponse,encodeOccurrenceCursor} from '../../lib/automation-occurrence-history.js';
export function automationOccurrenceHistoryClient(org,user,request=authFetch){
 async function call(query,signal){
  if(window.AndroidBridge||window.Android)throw Error('forbidden');if(navigator.onLine===false)throw Error('offline');if(!uuid(user))throw Error('invalid_request');
  const q=occurrenceReadQuery({org_id:org,...query});if(!['history','detail'].includes(q.mode))throw Error('invalid_request');
  const params={org_id:q.org,mode:q.mode,...(q.id?{id:q.id}:{limit:String(q.limit),...(q.rule?{recurrence_id:q.rule}:{}),...(q.cursor?{cursor:encodeOccurrenceCursor(q.cursor)}:{})})};
  const c=new AbortController(),stop=()=>c.abort();if(signal?.aborted)throw Object.assign(Error('aborted'),{name:'AbortError'});signal?.addEventListener('abort',stop,{once:true});let timer,onAbort;
  try{return await Promise.race([(async()=>{const r=await request('/api/automation-occurrences?'+new URLSearchParams(params),{method:'GET',cache:'no-store',signal:c.signal,headers:{'x-automation-user':user}});if(c.signal.aborted)throw Object.assign(Error('aborted'),{name:'AbortError'});const v=await r.json();if(!r.ok){const e=Error(v.error||'request_failed');e.status=r.status;throw e;}if(JSON.stringify(v).length>200000)throw Error('invalid_source');return occurrenceHistoryResponse(v,q,user);})(),new Promise((_,reject)=>{timer=setTimeout(()=>{reject(Error('read_timeout'));c.abort();},30000);}),new Promise((_,reject)=>{onAbort=()=>reject(Object.assign(Error('aborted'),{name:'AbortError'}));c.signal.addEventListener('abort',onAbort,{once:true});})]);}finally{clearTimeout(timer);signal?.removeEventListener('abort',stop);if(onAbort)c.signal.removeEventListener('abort',onAbort);}
 }
 return {list:(options={},signal)=>call({mode:'history',...(options.rule?{recurrence_id:options.rule}:{}),...(options.cursor?{cursor:encodeOccurrenceCursor(options.cursor)}:{})},signal),detail:(id,signal)=>call({mode:'detail',id},signal)};
}
