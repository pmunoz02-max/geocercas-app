import {productivityComparisonQuery,validateProductivityComparison} from '../../lib/productivity-comparison';
import {validateProductivity} from '../../lib/productivity-result.js';
export {validateProductivity,exactQuantity} from '../../lib/productivity-result.js';
import {authFetch} from './authFetch';
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);
export function productivityFilters({selected,group,period,from,to}){
 if(!Array.isArray(selected)||!selected.length||selected.length>50||selected.some(id=>!uuid(id))||new Set(selected).size!==selected.length||!['order','person','crew','activity','geofence'].includes(group))throw Error('invalid_request');
 const query={order_ids:[...selected].sort().join(','),group_by:group};
 if(period){const dates=[from,to].map(v=>{if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?$/.test(v))throw Error('invalid_request');const d=new Date(v);if(!Number.isFinite(d.getTime()))throw Error('invalid_request');const pad=n=>String(n).padStart(2,'0'),local=`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}${v.length===19?':'+pad(d.getSeconds()):''}`;if(local!==v)throw Error('invalid_request');return d;});if(dates[0]>=dates[1])throw Error('invalid_request');query.from=dates[0].toISOString();query.to=dates[1].toISOString();}
 return query;
}
export function productivityClient(org,user){
 async function read(path,query,signal){
  if(window.AndroidBridge||window.Android)throw Error('forbidden');if(navigator.onLine===false)throw Error('offline');
  const controller=new AbortController(),stop=()=>controller.abort();signal?.addEventListener('abort',stop,{once:true});if(signal?.aborted)stop();let timer;
  try{return await Promise.race([(async()=>{const response=await authFetch(path+'?'+new URLSearchParams({...query,org_id:org}),{cache:'no-store',signal:controller.signal,headers:{[path==='/api/productivity'?'x-productivity-user':'x-operations-user']:user}});const value=await response.json();if(!response.ok){const error=Error(value.error||'request_failed');error.status=response.status;throw error;}return value;})(),new Promise((_,reject)=>{timer=setTimeout(()=>{controller.abort();reject(Error('read_timeout'));},30000);})]);}finally{clearTimeout(timer);signal?.removeEventListener('abort',stop);}
 }
 async function collect(query,signal,orders=false){const items=[],ids=new Set(),cursors=new Set();let cursor;for(let n=0;n<40;n++){const page=await read('/api/operations',{...query,...(cursor?{cursor}:{})},signal);if(orders&&page.manager!==true)throw Error('forbidden');if(!Array.isArray(page.items)||page.items.length>100||items.length+page.items.length>2000)throw Error('incomplete_list');for(const item of page.items){if(!uuid(item.id)||ids.has(item.id)||orders&&item.org_id!==org)throw Error('incomplete_list');ids.add(item.id);items.push(item);}if(!page.next_cursor){if(page.has_more===true)throw Error('incomplete_list');return items;}if(!page.items.length||!uuid(page.next_cursor)||cursors.has(page.next_cursor))throw Error('incomplete_list');cursors.add(page.next_cursor);cursor=page.next_cursor;}throw Error('incomplete_list');}
 return {compare:async(query,signal)=>validateProductivityComparison(await read('/api/productivity',query,signal),productivityComparisonQuery({...query,org_id:org}),user),setup:async signal=>{const [orders,people,activities]=await Promise.all([collect({mode:'orders'},signal,true),collect({mode:'setup',kind:'people'},signal),collect({mode:'setup',kind:'activities'},signal)]);return {orders,people,activities};},report:async(query,signal)=>validateProductivity(await read('/api/productivity',query,signal),org,user,query)};
}
