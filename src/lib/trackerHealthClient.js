import {trackerHealthQuery,trackerHealthResponse} from '../../lib/tracker-health.js';
export function trackerHealthClient({getContext,request=fetch}) {
 return async(subject,signal)=>{
  const c=getContext(),q=trackerHealthQuery({org_id:c?.orgId,tracker_user_id:subject});
  const check=()=>{const n=getContext();if(!c?.userId||!c?.token||n?.userId!==c.userId||n?.orgId!==q.org||n?.token!==c.token||n?.role!==c.role||n?.runtime!==c.runtime||
    c.runtime&&c.userId!==subject)throw Error('health_context_changed');};check();
  const controller=new AbortController(),stop=()=>controller.abort();signal?.addEventListener('abort',stop,{once:true});const timer=setTimeout(stop,15000);
  try {
   if(signal?.aborted)throw Error('health_aborted');
   const result=await request('/api/auth?'+new URLSearchParams({route:'tracking-health',org_id:q.org,tracker_user_id:subject}),
    {method:'GET',cache:'no-store',signal:controller.signal,headers:{Authorization:'Bearer '+c.token,'x-health-user':c.userId,...(c.runtime?{'x-tracker-runtime':'1'}:{})}});
   check();if(!result.ok)throw Object.assign(Error('tracker_health_unavailable'),{status:result.status});
   const text=await result.text();if(controller.signal.aborted||text.length>8192)throw Error('invalid_tracker_health');
   const value=trackerHealthResponse(JSON.parse(text),q.org,c.userId,subject);check();return value;
  } finally{clearTimeout(timer);signal?.removeEventListener('abort',stop);controller.abort();}
 };
}
