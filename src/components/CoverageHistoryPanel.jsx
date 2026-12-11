import React,{useEffect,useRef,useState} from 'react';
import {validateGeofenceHistory} from '../../lib/geofence-history';
import {localCoverageInput} from '../lib/coverageClient';
import {localReportTime} from '../lib/reportTime';
import {coverageHistoryWords} from '../lib/coverageHistoryWords';
import CoverageMap from './CoverageMap';
const input='w-full min-w-0 rounded-xl border border-slate-300 bg-white p-3 text-slate-900';
export default function CoverageHistoryPanel({api,orgId,language}){
 const w=coverageHistoryWords[language]||coverageHistoryWords.es;
 const [open,setOpen]=useState(false),[catalog,setCatalog]=useState(null),[result,setResult]=useState(null),[fence,setFence]=useState(''),[at,setAt]=useState(localCoverageInput(Date.now())),[busy,setBusy]=useState(false),[error,setError]=useState(null),[reload,setReload]=useState(0);
 const generation=useRef(0),controller=useRef(null);
 const cancel=()=>{generation.current++;controller.current?.abort();};
 const errorKey=e=>e.message==='invalid_request'?'invalid':e.message==='forbidden'||e.message==='web_manager_required'?'forbidden':e.message==='coverage_not_ready'?'notReady':e.message==='coverage_window_too_large'?'limit':'error';
 useEffect(()=>{cancel();setCatalog(null);setResult(null);setFence('');setAt(localCoverageInput(Date.now()));setError(null);setBusy(false);if(!open)return;
  const gen=generation.current,abort=new AbortController();controller.current=abort;setBusy(true);
  api({mode:'history_setup'},abort.signal).then(x=>{validateGeofenceHistory(x,{org:orgId});if(gen===generation.current)setCatalog({value:x,api});}).catch(e=>{if(gen===generation.current&&e.name!=='AbortError')setError(errorKey(e));}).finally(()=>{if(gen===generation.current)setBusy(false);});
  return cancel;
 },[open,api,orgId,reload]);
 function change(fn,value){cancel();fn(value);setResult(null);setError(null);setBusy(false);}
 async function query(e){e.preventDefault();if(busy)return;setResult(null);setError(null);const date=new Date(at);if(!fence||!Number.isFinite(date.getTime())||localCoverageInput(date)!==at||date.getTime()>Date.now()){setError('invalid');return;}
  cancel();const gen=generation.current,abort=new AbortController();controller.current=abort;setBusy(true);const instant=date.toISOString();
  try{const x=await api({mode:'history',geofence:fence,at:instant},abort.signal);validateGeofenceHistory(x,{org:orgId,geofence:fence,at:instant});if(gen===generation.current)setResult({value:x,api});}
  catch(e){if(gen===generation.current&&e.name!=='AbortError')setError(errorKey(e));}finally{if(gen===generation.current)setBusy(false);}
 }
 const setup=catalog?.api===api&&catalog.value.org_id===orgId?catalog.value:null,value=result?.api===api&&result.value.org_id===orgId?result.value:null,v=value?.version;
 return <section className="space-y-3 rounded-xl border border-blue-200 p-3">
  <button type="button" aria-expanded={open} className="rounded-xl border border-blue-300 px-4 py-3 font-medium text-blue-900" onClick={()=>setOpen(!open)}>{open?w.close:w.open}</button>
  {open&&<><h2 className="text-lg font-semibold">{w.title}</h2><p className="text-sm text-slate-600">{w.intro}</p><p className="text-sm text-slate-600">{w.scope}</p>
   {setup&&<p className="text-sm">{w.activation}: {localReportTime(setup.activation.activated_at,language)}</p>}
   {setup?.catalog.length===0?<p role="status">{w.empty}</p>:<form onSubmit={query} noValidate className="space-y-3">
    <div className="grid gap-3 sm:grid-cols-2"><label>{w.fence}<select className={input} disabled={!setup} value={fence} onChange={e=>change(setFence,e.target.value)}><option value="">{w.choose}</option>{setup?.catalog.map(g=><option key={g.id} value={g.id}>{g.name}{g.last_event==='deleted'?' · '+w.removed:''}</option>)}</select></label>
    <label>{w.at}<input className={input} type="datetime-local" disabled={!setup} value={at} onChange={e=>change(setAt,e.target.value)}/></label></div>
    <button disabled={busy||!setup} className="rounded-xl bg-blue-800 px-4 py-3 text-white disabled:opacity-50">{busy?w.loading:w.query}</button>
   </form>}
   {error&&<p role="alert" className="rounded-lg bg-red-50 p-3 text-red-700">{w[error]} {!setup&&<button type="button" className="underline" onClick={()=>setReload(n=>n+1)}>{w.retry}</button>}</p>}
   {value&&<div className="space-y-3">
    <p role="status" className={value.state==='known'?'text-blue-900':'rounded-lg bg-amber-50 p-3'}>{value.state==='unknown'?(value.unknown_reason==='capture_stopped'?w.stopped:w.unknown):value.state==='deleted'?w.deleted:w.known}</p>
    <p className="text-sm">{w.first}: {localReportTime(value.first_observed_at,language)}</p>
    {v&&<p className="text-sm">{v.name} · {w.version} {v.number} · {w.observed}: {localReportTime(v.observed_at,language)}</p>}
    {value.state==='known'&&<>{v.active!==true&&<p className="rounded-lg bg-amber-50 p-3">{v.active===false?w.inactive:w.unspecified}</p>}<CoverageMap key={v.id} result={{points:[],segments:[],geofences:[{id:value.geofence_id,name:v.name,geojson:v.geojson}]}} people={new Map()} w={{title:w.title,legendFence:w.current}} language={language}/></>}
   </div>}
  </>}
 </section>;
}
