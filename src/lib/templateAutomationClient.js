import {authFetch} from './authFetch';
import {templateScope,productivityTemplatesClient} from './productivityTemplates';
import {productivityClient} from './productivityClient';
import {templateAutomationBody,templateAutomationQuery} from '../../lib/automation-template-http';
import {templateAutomationReceipt} from '../../lib/automation-template-request';
import {sharedTemplateExportPlan} from '../../lib/automation-template-plan';
import {createCommandJournal} from './commandJournal';
export const TEMPLATE_REQUEST_DB='geofield-template-report-requests-v1';
const journal=createCommandJournal(TEMPLATE_REQUEST_DB);
function canonical(body,org,user){const q=templateAutomationBody(body);if(q.org!==org||q.plan.actor_id!==user)throw Error('invalid_request');return {org_id:org,operation_id:q.operation,plan:q.plan};}
export function templateRequestCommands(org,user){const scope=templateScope(org,user),checked=row=>{if(!row)return null;if(row.scope!==scope)throw Error('storage_failed');return {...row,body:canonical(row.body,org,user)};};return {
 pending:async()=>checked(await journal.pending(scope)),
 reserve:async body=>{const r=await journal.reserve(scope,canonical(body,org,user));return {existing:r.existing,row:checked(r.command)};},
 confirm:async(body,receipt)=>{const value=canonical(body,org,user),row=checked(await journal.pending(scope));if(!row||JSON.stringify(row.body)!==JSON.stringify(value))throw Error('storage_failed');templateAutomationReceipt(receipt,{org,user,operation:value.operation_id,plan:value.plan});await journal.archive(scope,value.operation_id);},
 archive:operation=>journal.archive(scope,operation),archives:async()=> (await journal.archives(scope)).map(checked).sort((a,b)=>String(b.archived_at).localeCompare(String(a.archived_at)))
};}
export const retainTemplateRequestsOnLogout=()=>journal.hasRecords();
export async function prepareTemplateRequest(org,user,item,signal,templates=productivityTemplatesClient(org,user),reports=productivityClient(org,user)){
 const detail=await templates.detail(item.version.template_id,null,signal),fresh=detail.items[0];
 if(fresh?.version.id!==item.version.id)throw Error('template_version_conflict');
 if(!fresh.usable||!fresh.orders_available)throw Error('template_unavailable');
 if(fresh.version.definition.kind!=='summary'||!['csv','xlsx'].includes(fresh.version.definition.output.format))throw Error('template_export_unsupported');
 const q=fresh.version.definition.query;
 // Existing read-only productivity API supplies exact string versions; discard metrics, never make an artifact here.
 const snapshot=await reports.report({order_ids:q.order_ids.join(','),group_by:q.group_by},signal);
 return sharedTemplateExportPlan(fresh,snapshot.source_versions.map(x=>({id:x.order_id,version:x.version})),{org,user});
}
export function templateAutomationClient(org,user,request=authFetch,deadlineMs=30000){templateScope(org,user);
 async function call(query,signal,body){
  if(window.AndroidBridge||window.Android)throw Error('forbidden');if(navigator.onLine===false)throw Error('offline');
  const q=body?templateAutomationBody(body):templateAutomationQuery({org_id:org,...query});if(q.org!==org||body&&q.plan.actor_id!==user)throw Error('invalid_request');
  const c=new AbortController(),abort=()=>c.abort();if(signal?.aborted)throw Object.assign(Error('aborted'),{name:'AbortError'});signal?.addEventListener('abort',abort,{once:true});let timer,onAbort;
  try{return await Promise.race([(async()=>{const params=body?'':'?'+new URLSearchParams({org_id:org,operation_id:q.operation});const r=await request('/api/automation-templates'+params,{method:body?'POST':'GET',cache:'no-store',signal:c.signal,headers:{'x-automation-user':user,...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify({org_id:org,operation_id:q.operation,plan:q.plan})}:{})});const raw=await r.text();if(raw.length>600000)throw Error('invalid_response');const v=JSON.parse(raw);if(!r.ok){const e=Error(v.error||'request_failed');e.status=r.status;e.retry_same_operation=v.retry_same_operation===true;throw e;}if(c.signal.aborted)throw Object.assign(Error('aborted'),{name:'AbortError'});return templateAutomationReceipt(v,{org,user,operation:q.operation,plan:body?q.plan:null});})(),new Promise((_,reject)=>{timer=setTimeout(()=>{reject(Error(body?'uncertain_result':'read_timeout'));c.abort();},deadlineMs);}),new Promise((_,reject)=>{onAbort=()=>reject(Object.assign(Error('aborted'),{name:'AbortError'}));c.signal.addEventListener('abort',onAbort,{once:true});})]);}finally{clearTimeout(timer);signal?.removeEventListener('abort',abort);c.signal.removeEventListener('abort',onAbort);}
 }
 return {operation:(operation,signal)=>call({operation_id:operation},signal),write:(body,signal)=>call(null,signal,body)};
}
