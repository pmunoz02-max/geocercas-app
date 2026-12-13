import {authFetch} from './authFetch';
import {productivityTemplateBody,productivityTemplateQuery,productivityTemplateResponse} from '../../lib/productivity-template-api';
import {sharedProductivityDefinition} from '../../lib/productivity-shared-template';
import {instant} from '../../lib/automation-primitives';
import {createCommandJournal} from './commandJournal';
export const TEMPLATE_COMMAND_DB='geofield-productivity-template-commands-v1';
const uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[1-5][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(v);
export function templateScope(org,user){if(!uuid(org)||!uuid(user))throw Error('invalid_request');return JSON.stringify([org,user]);}
const journal=createCommandJournal(TEMPLATE_COMMAND_DB);
function canonical(body,org){const q=productivityTemplateBody(body);if(q.org!==org)throw Error('invalid_request');return {org_id:q.org,operation_id:q.operation,command:q.command};}
export function templateCommands(org,user){const scope=templateScope(org,user);const checked=row=>{if(!row)return null;if(row.scope!==scope)throw Error('storage_failed');return {...row,body:canonical(row.body,org)};};return {
 pending:async()=>checked(await journal.pending(scope)),
 reserve:async body=>{const value=canonical(body,org),r=await journal.reserve(scope,value);return {existing:r.existing,row:checked(r.command)};},
 confirm:async(body,receipt)=>{const value=canonical(body,org),row=checked(await journal.pending(scope));if(!row||JSON.stringify(row.body)!==JSON.stringify(value))throw Error('storage_failed');productivityTemplateResponse(receipt,productivityTemplateBody(row.body),user,true);await journal.confirm(scope,value.operation_id);},
 archive:operation=>journal.archive(scope,operation),
 archives:async()=> (await journal.archives(scope)).map(checked).sort((a,b)=>String(b.archived_at).localeCompare(String(a.archived_at)))
};}
export const retainTemplateCommandsOnLogout=()=>journal.hasRecords();
export function templateLocalInstant(value){const t=instant(value);if(t.micro%1000000n!==0n)throw Error('template_precision');const d=new Date(t.text),pad=n=>String(n).padStart(2,'0'),s=`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;if(new Date(s).getTime()!==d.getTime())throw Error('template_precision');return s;}
export function applySharedTemplate(item,{org,orders}){
 if(!item?.usable||!item.orders_available||item.version?.status!=='active'||item.version.org_id!==org||!Array.isArray(orders)||orders.some(o=>o.org_id!==org))throw Error('template_unavailable');
 const d=sharedProductivityDefinition(item.version.definition,org),q=d.query,allowed=new Set(orders.map(o=>o.id));if(q.order_ids.some(id=>!allowed.has(id)))throw Error('template_unavailable');
 const dates=d.kind==='comparison'?Object.fromEntries(['a','b'].flatMap(p=>['from','to'].map(k=>[p+'_'+k,templateLocalInstant(q[p][k])]))):null;
 return {selected:q.order_ids,group:q.group_by,period:d.kind==='summary'&&q.period!==null,from:d.kind==='summary'&&q.period?templateLocalInstant(q.period.from):'',to:d.kind==='summary'&&q.period?templateLocalInstant(q.period.to):'',kind:d.kind,dates};
}
export function productivityTemplatesClient(org,user,request=authFetch,deadlineMs=30000){templateScope(org,user);
 async function call(query,signal,body){
  if(window.AndroidBridge||window.Android)throw Error('forbidden');if(navigator.onLine===false)throw Error('offline');
  const q=body?productivityTemplateBody(body):productivityTemplateQuery({org_id:org,...query});if(q.org!==org)throw Error('invalid_request');
  const c=new AbortController(),abort=()=>c.abort();if(signal?.aborted)throw Object.assign(Error('aborted'),{name:'AbortError'});signal?.addEventListener('abort',abort,{once:true});let timer,onAbort;
  try{return await Promise.race([(async()=>{const params=body?'':'?'+new URLSearchParams({org_id:org,mode:q.mode,...(q.id?{id:q.id}:{}),...(q.after?{after:q.after}:{}),...(q.before?{before_version:q.before}:{})});const r=await request('/api/productivity-templates'+params,{method:body?'POST':'GET',cache:'no-store',signal:c.signal,headers:{'x-productivity-user':user,...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify({org_id:org,operation_id:q.operation,command:q.command})}:{})});const raw=await r.text();if(raw.length>600000)throw Error('invalid_response');const v=JSON.parse(raw);if(!r.ok){const e=Error(v.error||'request_failed');e.status=r.status;e.retry_same_operation=v.retry_same_operation===true;throw e;}if(c.signal.aborted)throw Object.assign(Error('aborted'),{name:'AbortError'});return productivityTemplateResponse(v,q,user,!!body);})(),new Promise((_,reject)=>{timer=setTimeout(()=>{reject(Error(body?'uncertain_result':'read_timeout'));c.abort();},deadlineMs);}),new Promise((_,reject)=>{onAbort=()=>reject(Object.assign(Error('aborted'),{name:'AbortError'}));c.signal.addEventListener('abort',onAbort,{once:true});})]);}finally{clearTimeout(timer);signal?.removeEventListener('abort',abort);c.signal.removeEventListener('abort',onAbort);}
 }
 return {list:(after,signal)=>call({mode:'list',...(after?{after}:{})},signal),detail:(id,before,signal)=>call({mode:'detail',id,...(before?{before_version:before}:{})},signal),operation:(id,signal)=>call({mode:'operation',id},signal),write:(body,signal)=>call(null,signal,body)};
}
