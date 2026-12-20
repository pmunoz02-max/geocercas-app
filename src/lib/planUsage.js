import {authFetch} from './authFetch';
import {planUsageQuery,planUsageResponse} from '../../lib/plan-usage.js';
import {uuid} from '../../lib/automation-primitives.js';
export function planUsageClient(org,user,request=authFetch){return async(signal)=>{
 if(window.AndroidBridge||window.Android||!uuid(user))throw Error('forbidden');
 if(navigator.onLine===false)throw Error('offline');
 const q=planUsageQuery({org_id:org,include:'trackers,reports,storage'}),controller=new AbortController(),stop=()=>controller.abort();
 signal?.addEventListener('abort',stop,{once:true});const timer=setTimeout(stop,25000);
 try{
  if(signal?.aborted)throw Object.assign(Error('aborted'),{name:'AbortError'});
  const res=await request('/api/auth?'+new URLSearchParams({route:'plan-usage',org_id:q.org,include:'trackers,reports,storage'}),{method:'GET',cache:'no-store',headers:{'x-usage-user':user},signal:controller.signal});
  const value=await res.json();if(!res.ok){const e=Error(value.error||'read_failed');e.status=res.status;throw e;}
  if(controller.signal.aborted)throw Object.assign(Error('aborted'),{name:'AbortError'});
  if(JSON.stringify(value).length>16384)throw Error('invalid_source');return planUsageResponse(value,q,user);
 }finally{clearTimeout(timer);signal?.removeEventListener('abort',stop);controller.abort();}
};}
