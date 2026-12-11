import {validateAssignmentObservedContext} from '../../lib/assignment-observed-context';
import AssignmentContextDetails from './AssignmentContextDetails';
import {assignmentContextWords} from '../lib/assignmentContextWords';
import React,{useEffect,useRef,useState} from 'react';
import {validateAssignmentHistory} from '../../lib/assignment-history';
import {localCoverageInput} from '../lib/coverageClient';
import {localReportTime} from '../lib/reportTime';
import {assignmentHistoryWords} from '../lib/assignmentHistoryWords';
import {assignmentHistoryFields} from '../../lib/assignment-history';
const input='w-full min-w-0 rounded-xl border border-slate-300 bg-white p-3 text-slate-900';
export default function AssignmentHistoryPanel({api,orgId,userId,language}){
 const identity=orgId+'|'+userId;
 const w=assignmentHistoryWords[language]||assignmentHistoryWords.es;
 const [open,setOpen]=useState(false),[catalog,setCatalog]=useState(null),[result,setResult]=useState(null),[fence,setFence]=useState(''),[at,setAt]=useState(localCoverageInput(Date.now())),[busy,setBusy]=useState(false),[error,setError]=useState(null),[reload,setReload]=useState(0);
 const generation=useRef(0),controller=useRef(null);
 const cancel=()=>{generation.current++;controller.current?.abort();};
 const errorKey=e=>e.message==='invalid_request'?'invalid':e.message==='forbidden'||e.message==='web_manager_required'?'forbidden':e.message==='coverage_not_ready'?'notReady':e.message==='coverage_window_too_large'?'limit':'error';
 useEffect(()=>{cancel();setCatalog(null);setResult(null);setFence('');setAt(localCoverageInput(Date.now()));setError(null);setBusy(false);if(!open)return;
  const gen=generation.current,abort=new AbortController();controller.current=abort;setBusy(true);
  api({mode:'assignment_history_setup'},abort.signal).then(x=>{validateAssignmentHistory(x,{org:orgId});if(gen===generation.current)setCatalog({value:x,api,identity});}).catch(e=>{if(gen===generation.current&&e.name!=='AbortError')setError(errorKey(e));}).finally(()=>{if(gen===generation.current)setBusy(false);});
  return cancel;
 },[open,api,orgId,userId,reload]);
 function change(fn,value){cancel();fn(value);setResult(null);setError(null);setBusy(false);}
 async function query(e,compose=false){e.preventDefault();if(busy)return;setResult(null);setError(null);const date=new Date(at);if(!fence||!Number.isFinite(date.getTime())||localCoverageInput(date)!==at||date.getTime()>Date.now()){setError('invalid');return;}
  cancel();const gen=generation.current,abort=new AbortController();controller.current=abort;setBusy(true);const instant=date.toISOString();
  try{const x=await api({mode:compose?'assignment_context':'assignment_history',assignment:fence,at:instant},abort.signal);if(compose)validateAssignmentObservedContext(x,{org:orgId,assignment:fence,at:instant});else validateAssignmentHistory(x,{org:orgId,assignment:fence,at:instant});if(gen===generation.current)setResult({value:compose?x.assignment:x,context:compose?x:null,api,identity});}
  catch(e){if(gen===generation.current&&e.name!=='AbortError')setError(errorKey(e));}finally{if(gen===generation.current)setBusy(false);}
 }
 const setup=catalog?.api===api&&catalog.identity===identity&&catalog.value.org_id===orgId?catalog.value:null,value=result?.api===api&&result.identity===identity&&result.value.org_id===orgId?result.value:null,v=value?.version;
 return <section className="space-y-3 rounded-xl border border-blue-200 p-3">
  <button type="button" aria-expanded={open} className="rounded-xl border border-blue-300 px-4 py-3 font-medium text-blue-900" onClick={()=>setOpen(!open)}>{open?w.close:w.open}</button>
  {open&&<><h2 className="text-lg font-semibold">{w.title}</h2><p className="text-sm text-slate-600">{w.intro}</p><p className="text-sm text-slate-600">{w.scope}</p>
   {setup&&<p className="text-sm">{w.activation}: {localReportTime(setup.activation.activated_at,language)}</p>}
   {setup?.catalog.length===0?<p role="status">{w.empty}</p>:<form onSubmit={query} noValidate className="space-y-3">
    <div className="grid gap-3 sm:grid-cols-2"><label>{w.fence}<select className={input} disabled={!setup} value={fence} onChange={e=>change(setFence,e.target.value)}><option value="">{w.choose}</option>{setup?.catalog.map(g=><option key={g.id} value={g.id}>{g.activity_name||w.unknownValue} · {g.id}{g.last_event==='deleted'?' · '+w.removed:''}</option>)}</select></label>
    <label>{w.at}<input className={input} type="datetime-local" disabled={!setup} value={at} onChange={e=>change(setAt,e.target.value)}/></label></div>
    <div className="flex flex-wrap gap-3"><button disabled={busy||!setup} className="rounded-xl bg-blue-800 px-4 py-3 text-white disabled:opacity-50">{busy?w.loading:w.query}</button>
    <button type="button" disabled={busy||!setup} onClick={e=>query(e,true)} className="rounded-xl border border-blue-800 px-4 py-3 text-blue-900 disabled:opacity-50">{(assignmentContextWords[language]||assignmentContextWords.es).query}</button></div>
   </form>}
   {error&&<p role="alert" className="rounded-lg bg-red-50 p-3 text-red-700">{w[error]} {!setup&&<button type="button" className="underline" onClick={()=>setReload(n=>n+1)}>{w.retry}</button>}</p>}
   {value&&result.context&&<AssignmentContextDetails context={result.context} language={language}/>}
   {value&&<div className="space-y-3">
    {!result.context&&<p role="status" className={value.state==='known'?'text-blue-900':'rounded-lg bg-amber-50 p-3'}>{value.state==='unknown'?(value.unknown_reason==='capture_stopped'?w.stopped:w.unknown):value.state==='deleted'?w.deleted:w.known}</p>}
    <p className="break-words text-sm">{w.assignmentId}: {value.assignment_id}</p>
    <p className="text-sm">{w.first}: {localReportTime(value.first_observed_at,language)}</p>
    {v&&<p className="text-sm">{v.data.activity_name||w.unknownValue} · {w.version} {v.number} · {w.observed}: {localReportTime(v.observed_at,language)}</p>}
    {v&&<dl className="grid gap-3 sm:grid-cols-2">{assignmentHistoryFields.map(k=><div key={k} className="min-w-0 rounded-lg border p-3"><dt className="text-sm text-slate-600">{w.fields[k]}</dt><dd className="break-words font-medium">{v.data[k]===null?w.unknownValue:typeof v.data[k]==='boolean'?(v.data[k]?w.yes:w.no):['start_time','end_time','deleted_at'].includes(k)?localReportTime(v.data[k],language):v.data[k]}</dd></div>)}</dl>}

   </div>}
  </>}
 </section>;
}
