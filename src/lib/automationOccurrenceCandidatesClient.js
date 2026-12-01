import {authFetch} from './authFetch';
import {candidateQuery,candidateCursor,candidateResponse,encodeCandidateCursor} from '../../lib/automation-occurrence-candidates.js';
import {uuid} from '../../lib/automation-primitives.js';
export function automationOccurrenceCandidatesClient(org,user,request=authFetch){return {list:async(cursor=null,signal)=>{
 if(window.AndroidBridge||window.Android)throw Error('forbidden');if(navigator.onLine===false)throw Error('offline');if(!uuid(user))throw Error('invalid_request');
 const q=candidateQuery({org_id:org,...(cursor?{cursor:encodeCandidateCursor(cursor)}:{})});if(q.cursor)candidateCursor(q.cursor,q.org,q.limit,user);
 const params={org_id:q.org,limit:String(q.limit),...(cursor?{cursor:encodeCandidateCursor(cursor)}:{})};
 const c=new AbortController(),stop=()=>c.abort();if(signal?.aborted)throw Object.assign(Error('aborted'),{name:'AbortError'});signal?.addEventListener('abort',stop,{once:true});let timer,onAbort;
 try{return await Promise.race([(async()=>{const r=await request('/api/automation-occurrence-candidates?'+new URLSearchParams(params),{method:'GET',cache:'no-store',signal:c.signal,headers:{'x-automation-user':user}});if(c.signal.aborted)throw Object.assign(Error('aborted'),{name:'AbortError'});const v=await r.json();if(!r.ok){const e=Error(v.error||'request_failed');e.status=r.status;throw e;}if(JSON.stringify(v).length>100000)throw Error('invalid_source');return candidateResponse(v,q,user);})(),new Promise((_,reject)=>{timer=setTimeout(()=>{reject(Error('read_timeout'));c.abort();},30000);}),new Promise((_,reject)=>{onAbort=()=>reject(Object.assign(Error('aborted'),{name:'AbortError'}));c.signal.addEventListener('abort',onAbort,{once:true});})]);}finally{clearTimeout(timer);signal?.removeEventListener('abort',stop);if(onAbort)c.signal.removeEventListener('abort',onAbort);}
 }};}
