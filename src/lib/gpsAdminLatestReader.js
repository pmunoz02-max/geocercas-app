import {trackingPage} from '../../lib/tracking-latest.js';
export function createGpsAdminLatestReader({request,getContext,maxPages=20}){
 if(!Number.isInteger(maxPages)||maxPages<1||maxPages>20)throw Error('invalid_gps_read_capacity');
 const pending=new Map();
 return async function read(org){
 const context=getContext(),actor=context?.userId,key=JSON.stringify([org,actor,context?.token,context?.role]);
 const check=()=>{const c=getContext();if(!actor||c?.userId!==actor||c?.token!==context.token||c?.orgId!==org||c?.role!==context.role)throw Error('gps_read_context_changed');};check();
 if(pending.has(key)){const rows=await pending.get(key);check();return rows.map(r=>({...r}));}
 if(pending.size>=16)throw Error('gps_read_capacity');
 const task=(async()=>{let after=null;const rows=[];const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),25000);
 try{for(let page=0;page<maxPages;page++){
 check();const res=await request('/api/auth?'+new URLSearchParams({route:'tracking-latest',org_id:org,...(after?{after_user:after}:{})}),{method:'GET',cache:'no-store',headers:{Authorization:'Bearer '+context.token,'x-gps-user':actor},signal:controller.signal});check();
 if(!res.ok)throw Object.assign(Error('gps_read_failed'),{status:res.status});
 const text=await res.text();if(text.length>1000000)throw Error('invalid_gps_snapshot');
 const v=trackingPage(JSON.parse(text),org,actor,after);check();rows.push(...v.items);
 if(!v.has_more)return rows;after=v.next_user;
 }throw Error('gps_page_limit');}finally{clearTimeout(timer);}})();
 pending.set(key,task);
 try{const rows=await task;check();return rows.map(r=>({...r}));}finally{if(pending.get(key)===task)pending.delete(key);}
 };
}
