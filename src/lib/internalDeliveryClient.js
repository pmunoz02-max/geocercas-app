import {authFetch} from './authFetch';
import {templateScope} from './productivityTemplates';
import {deliveryBody,deliveryQuery,deliveryRead} from '../../lib/automation-internal-delivery-http';
import {internalReportReceipt} from '../../lib/automation-internal-delivery-receipt';
import {createCommandJournal} from './commandJournal';
export const DELIVERY_COMMAND_DB='geofield-internal-report-deliveries-v1';
const journal=createCommandJournal(DELIVERY_COMMAND_DB);
function canonical(body,org,user){const q=deliveryBody(body);if(q.org!==org||(q.kind==='delivery'?q.plan.sender_id:q.plan.recipient_id)!==user)throw Error('invalid_request');return {org_id:org,operation_id:q.operation,kind:q.kind,plan:q.plan};}
export function deliveryCommands(org,user){const scope=templateScope(org,user),checked=row=>{if(!row)return null;if(row.scope!==scope)throw Error('storage_failed');return {...row,body:canonical(row.body,org,user)};};return {
 pending:async()=>checked(await journal.pending(scope)),
 reserve:async body=>{const r=await journal.reserve(scope,canonical(body,org,user));return {existing:r.existing,row:checked(r.command)};},
 confirm:async(body,receipt)=>{const value=canonical(body,org,user),row=checked(await journal.pending(scope));if(!row||JSON.stringify(row.body)!==JSON.stringify(value))throw Error('storage_failed');internalReportReceipt(receipt,{org,user,kind:value.kind,operation:value.operation_id,plan:value.plan});await journal.archive(scope,value.operation_id);},
 archive:operation=>journal.archive(scope,operation),archives:async()=> (await journal.archives(scope)).map(checked).sort((a,b)=>String(b.archived_at).localeCompare(String(a.archived_at)))
};}
export const retainDeliveryCommandsOnLogout=()=>journal.hasRecords();
export function internalDeliveryClient(org,user,request=authFetch,deadlineMs=30000){templateScope(org,user);
 async function call(query,signal,body){
  if(window.AndroidBridge||window.Android)throw Error('forbidden');if(navigator.onLine===false)throw Error('offline');
  const q=body?deliveryBody(body):deliveryQuery({org_id:org,...query});if(q.org!==org||body&&(q.kind==='delivery'?q.plan.sender_id:q.plan.recipient_id)!==user)throw Error('invalid_request');
  const c=new AbortController(),abort=()=>c.abort();if(signal?.aborted)throw Object.assign(Error('aborted'),{name:'AbortError'});signal?.addEventListener('abort',abort,{once:true});let timer,onAbort;
  try{return await Promise.race([(async()=>{const params=body?'':'?'+new URLSearchParams(Object.fromEntries(Object.entries(query||{}).filter(([,v])=>v!==null&&v!==undefined).concat([['org_id',org]])));const r=await request('/api/report-deliveries'+params,{method:body?'POST':'GET',cache:'no-store',signal:c.signal,headers:{'x-automation-user':user,...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify({org_id:org,operation_id:q.operation,kind:q.kind,plan:q.plan})}:{})});const raw=await r.text();if(raw.length>600000)throw Error('invalid_response');const v=JSON.parse(raw);if(!r.ok){const e=Error(v.error||'request_failed');e.status=r.status;e.retry_same_operation=v.retry_same_operation===true;throw e;}if(c.signal.aborted)throw Object.assign(Error('aborted'),{name:'AbortError'});return body?internalReportReceipt(v,{org,user,kind:q.kind,operation:q.operation,plan:q.plan}):deliveryRead(v,{org,user,query:q});})(),new Promise((_,reject)=>{timer=setTimeout(()=>{reject(Error(body?'uncertain_result':'read_timeout'));c.abort();},deadlineMs);}),new Promise((_,reject)=>{onAbort=()=>reject(Object.assign(Error('aborted'),{name:'AbortError'}));c.signal.addEventListener('abort',onAbort,{once:true});})]);}finally{clearTimeout(timer);signal?.removeEventListener('abort',abort);c.signal.removeEventListener('abort',onAbort);}
 }
 return {read:(query,signal)=>call(query,signal),operation:(body,signal)=>call({mode:'operation',kind:body.kind,operation_id:body.operation_id},signal),write:(body,signal)=>call(null,signal,body)};
}
