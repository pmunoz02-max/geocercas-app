import {authFetch} from './authFetch';
import {templateScope} from './productivityTemplates';
import {csvImportBody,csvImportQuery,csvImportReceipt,csvImportRead} from '../../lib/operations-external-import';
import {createCommandJournal} from './commandJournal';
export const CSV_IMPORT_DB='geofield-external-csv-imports-v1';
const journal=createCommandJournal(CSV_IMPORT_DB);
function canonical(body,org,user){const q=csvImportBody(body);if(q.org_id!==org)throw Error('invalid_request');return q;}
export function csvImportCommands(org,user){const scope=templateScope(org,user),checked=row=>{if(!row)return null;if(row.scope!==scope)throw Error('storage_failed');return {...row,body:canonical(row.body,org,user)};};return {
 pending:async()=>checked(await journal.pending(scope)),
 reserve:async body=>{const r=await journal.reserve(scope,canonical(body,org,user));return {existing:r.existing,row:checked(r.command)};},
 confirm:async(body,receipt)=>{const value=canonical(body,org,user),row=checked(await journal.pending(scope));if(!row||JSON.stringify(row.body)!==JSON.stringify(value))throw Error('storage_failed');csvImportReceipt(receipt,{org,user,operation:value.operation_id,plan:value.plan});await journal.archive(scope,value.operation_id);},
 archive:operation=>journal.archive(scope,operation),archives:async()=> (await journal.archives(scope)).map(checked).sort((a,b)=>String(b.archived_at).localeCompare(String(a.archived_at)))
};}
export const retainCsvImportsOnLogout=()=>journal.hasRecords();
export function externalCsvImportClient(org,user,request=authFetch,deadlineMs=30000){templateScope(org,user);
 async function call(query,signal,body){
  if(window.AndroidBridge||window.Android)throw Error('forbidden');if(navigator.onLine===false)throw Error('offline');
  const q=body?csvImportBody(body):csvImportQuery({org_id:org,...query});if(q.org_id!==org)throw Error('invalid_request');
  const c=new AbortController(),abort=()=>c.abort();if(signal?.aborted)throw Object.assign(Error('aborted'),{name:'AbortError'});signal?.addEventListener('abort',abort,{once:true});let timer,onAbort;
  try{return await Promise.race([(async()=>{const params=body?'':'?'+new URLSearchParams(Object.fromEntries(Object.entries(query||{}).filter(([,v])=>v!==null&&v!==undefined).concat([['org_id',org]])));const r=await request('/api/csv-imports'+params,{method:body?'POST':'GET',cache:'no-store',signal:c.signal,headers:{'x-operations-user':user,...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify({org_id:org,operation_id:q.operation_id,plan:q.plan})}:{})});const raw=await r.text();if(raw.length>1500000)throw Error('invalid_response');const v=JSON.parse(raw);if(!r.ok){const e=Error(v.error||'request_failed');e.status=r.status;e.retry_same_operation=v.retry_same_operation===true;throw e;}if(c.signal.aborted)throw Object.assign(Error('aborted'),{name:'AbortError'});return body?csvImportReceipt(v,{org,user,operation:q.operation_id,plan:q.plan}):csvImportRead(v,q,user);})(),new Promise((_,reject)=>{timer=setTimeout(()=>{reject(Error(body?'uncertain_result':'read_timeout'));c.abort();},deadlineMs);}),new Promise((_,reject)=>{onAbort=()=>reject(Object.assign(Error('aborted'),{name:'AbortError'}));c.signal.addEventListener('abort',onAbort,{once:true});})]);}finally{clearTimeout(timer);signal?.removeEventListener('abort',abort);c.signal.removeEventListener('abort',onAbort);}
 }
 return {read:(query,signal)=>call(query,signal),operation:(operation,signal)=>call({mode:'operation',id:operation},signal),write:(body,signal)=>call(null,signal,body)};
}
