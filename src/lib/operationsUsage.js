import {authFetch} from './authFetch';
import {uuid} from '../../lib/automation-primitives.js';
import {usageQuery,usageResponse} from '../../lib/operations-usage.js';
export function usageClient(org,user,request=authFetch){return async(days,signal)=>{
 if(window.AndroidBridge||window.Android||!uuid(user))throw Error('forbidden');if(navigator.onLine===false)throw Error('offline');
 const q=usageQuery({org_id:org,days}),c=new AbortController();let timer,abort;
 const stop=()=>c.abort();signal?.addEventListener('abort',stop,{once:true});
 try{
  if(signal?.aborted)throw Object.assign(Error('aborted'),{name:'AbortError'});
  return await Promise.race([
   new Promise((_,reject)=>{timer=setTimeout(()=>{reject(Error('read_timeout'));c.abort();},30000);}),
   new Promise((_,reject)=>{abort=()=>reject(Object.assign(Error('aborted'),{name:'AbortError'}));c.signal.addEventListener('abort',abort,{once:true});}),
   (async()=>{const r=await request('/api/operations-usage?'+new URLSearchParams({org_id:q.org,days:String(q.days)}),{method:'GET',cache:'no-store',headers:{'x-usage-user':user},signal:c.signal});const v=await r.json();if(!r.ok){const e=Error(v.error||'read_failed');e.status=r.status;throw e;}if(c.signal.aborted)throw Object.assign(Error('aborted'),{name:'AbortError'});if(JSON.stringify(v).length>16384)throw Error('invalid_source');return usageResponse(v,q,user);})()
  ]);
 }finally{clearTimeout(timer);signal?.removeEventListener('abort',stop);if(abort)c.signal.removeEventListener('abort',abort);c.abort();}
};}
