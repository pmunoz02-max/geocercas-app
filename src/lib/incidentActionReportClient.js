import {actionReportFilters,actionReportContext,reportId,reportSummaryKeys,validateActionReport} from '../../lib/incident-action-report.js';
import {reportReceipt} from '../../lib/incident-management-report.js';
const canonical=v=>JSON.stringify(v,(_k,x)=>x&&typeof x==='object'&&!Array.isArray(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,x[k]])):x);
const invalid=()=>{throw Error('invalid_report_response');};
export function summarizeActionReport(items,asOf){
 const cut=reportReceipt(asOf),s=Object.fromEntries(reportSummaryKeys.map(k=>[k,0]));
 for(const r of items){s.total++;s[r.status]++;if(r.responsible_id===null)s.without_responsible++;
  if(['pending','in_progress'].includes(r.status)){s.open++;s[r.due_at===null?'open_without_due':reportReceipt(r.due_at)<cut?'open_overdue':'open_not_overdue']++;}
  if(r.status==='completed')s[r.due_at===null?'completed_without_due':reportReceipt(r.finished_at)<=reportReceipt(r.due_at)?'completed_on_time':'completed_late']++;
 }
 s.completion_denominator=s.total-s.cancelled;s.completion_percent=s.completion_denominator?Math.round(10000*s.completed/s.completion_denominator)/100:null;return s;
}
async function readPage(request,org,user,filters,cursor,signal){
 if(signal.aborted)throw Error('cancelled');
 let timer,onAbort;const call=new AbortController(),relay=()=>call.abort();signal.addEventListener('abort',relay,{once:true});
 const stopped=new Promise((_,reject)=>{onAbort=()=>reject(Error(signal.aborted?'cancelled':'report_timeout'));call.signal.addEventListener('abort',onAbort,{once:true});timer=setTimeout(()=>call.abort(),30000);});
 try{return await Promise.race([(async()=>{
  const q=new URLSearchParams({org_id:org,filters:JSON.stringify(filters),...(cursor?{cursor}:{})});
  const response=await request('/api/incident-action-report?'+q,{signal:call.signal,headers:{'x-incident-actions-user':user},cache:'no-store'});
  let v;try{v=await response.json();}catch{invalid();}if(signal.aborted||call.signal.aborted)throw Error('cancelled');
  if(!response.ok)throw Object.assign(Error(['source_changed','report_limit','report_not_ready','retry_later','forbidden','authentication_required'].includes(v?.error)?v.error:'request_failed'),{status:response.status});
  if(!v||typeof v!=='object'||Array.isArray(v)||Object.keys(v).length!==14||!Object.hasOwn(v,'context_hash')||!Object.hasOwn(v,'next_cursor')||typeof v.context_hash!=='string'||!/^[a-f0-9]{64}$/.test(v.context_hash))invalid();
  const {context_hash,next_cursor,...native}=v,after=cursor?JSON.parse(cursor).after:null;
  validateActionReport(native,{org,user,filters,after});
  if(v.has_more){let c;try{c=JSON.parse(next_cursor);}catch{invalid();}if(canonical(c)!==canonical({schema_version:1,org_id:org,user_id:user,after:v.next_id,context_hash}))invalid();}else if(next_cursor!==null)invalid();
  return v;
 })(),stopped]);}finally{clearTimeout(timer);call.signal.removeEventListener('abort',onAbort);signal.removeEventListener('abort',relay);call.abort();}
}
export async function collectActionReport(request,org,user,input,signal){
 if(window.AndroidBridge||window.Android||window.GeoFieldIncidents)throw Error('web_manager_required');
 if(!reportId(org)||!reportId(user))throw Error('invalid_request');const filters=actionReportFilters(input),task=new AbortController();let timedOut=false;
 const relay=()=>task.abort();signal?.addEventListener('abort',relay,{once:true});if(signal?.aborted)task.abort();const timer=setTimeout(()=>{timedOut=true;task.abort();},120000);
 async function collect(){let cursor=null,first=null,last=null,items=[],context=null;do{
  const p=await readPage(request,org,user,filters,cursor,task.signal);if(task.signal.aborted)throw Error('cancelled');
  if(first&&(p.context_hash!==first.context_hash||actionReportContext(org,user,filters,p.summary)!==context||reportReceipt(p.as_of)<reportReceipt(last.as_of)))throw Error('source_changed');
  if(!first){first=p;context=actionReportContext(org,user,filters,p.summary);}
  items.push(...p.items);if(items.length>10000||items.length===10000&&p.has_more)throw Error('report_limit');last=p;cursor=p.next_cursor;
 }while(cursor);
 if(items.length!==first.summary.total)invalid();
 if(canonical(summarizeActionReport(items,first.as_of))!==canonical(first.summary))throw Error('source_changed');
 return {items,summary:first.summary,first_as_of:first.as_of,last_as_of:last.as_of};}
 try{const a=await collect(),b=await collect();if(task.signal.aborted)throw Error('cancelled');
  if(reportReceipt(b.first_as_of)<reportReceipt(a.last_as_of)||canonical(a.items)!==canonical(b.items)||canonical(a.summary)!==canonical(b.summary))throw Error('source_changed');
  return {org_id:org,user_id:user,filters,items:b.items,summary:b.summary,first_as_of:a.first_as_of,last_as_of:b.last_as_of,time_basis:'server_statement_time'};
 }catch(e){if(timedOut)throw Error('report_timeout');if(signal?.aborted)throw Error('cancelled');throw e;}finally{clearTimeout(timer);signal?.removeEventListener('abort',relay);task.abort();}
}
