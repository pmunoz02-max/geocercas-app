import React,{useEffect,useRef,useState} from 'react';
import {gpsAttributionPageQuery,validateGpsAttributionHttpPage,attributionStates} from '../../lib/gps-attribution-page';
import {attributionPeriodQuery} from '../lib/gpsAttributionPeriodClient';
import {coveragePeriod,coverageErrorKey} from '../lib/coverageClient';
import {localReportTime,localTimeZone} from '../lib/reportTime';
import {gpsAttributionPeriodWords} from '../lib/gpsAttributionPeriodWords';
import {gpsInspectionWords} from '../lib/gpsInspectionWords';
const input='w-full min-w-0 rounded-xl border border-slate-300 bg-white p-3 text-slate-900';
const button='rounded-xl bg-emerald-700 px-4 py-3 text-white disabled:opacity-50';
export default function GpsAttributionPeriodPanel({api,orgId,userId,people=[],latestAt=null,language='es'}){
 const w=gpsAttributionPeriodWords[language]||gpsAttributionPeriodWords.es,iw=gpsInspectionWords[language]||gpsInspectionWords.es;
 const initial=()=>({...coveragePeriod(latestAt),person:'',manualUser:'',accuracy:'50',limit:'10'});
 const [open,setOpen]=useState(false),[filters,setFilters]=useState(initial),[result,setResult]=useState(null),[retry,setRetry]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState(null);
 const generation=useRef(0),controller=useRef(null),inFlight=useRef(false),seen=useRef(new Set());
 const identity=orgId+'|'+userId,form=JSON.stringify(filters),manualHelpId=React.useId();
 const cancel=()=>{generation.current++;controller.current?.abort();inFlight.current=false;};
 useEffect(()=>{cancel();seen.current=new Set();setOpen(false);setFilters(initial());setResult(null);setRetry(null);setError(null);setBusy(false);return cancel;},[api,identity,latestAt]);
 const usable=x=>x?.api===api&&x.identity===identity&&x.form===form&&x.latestAt===latestAt;
 const shown=usable(result)?result:null,again=usable(retry)?retry:null;
 function reset(){cancel();seen.current=new Set();setResult(null);setRetry(null);setError(null);setBusy(false);}
 function change(values){reset();setFilters(x=>({...x,...values}));}
 function close(){reset();setOpen(false);}
 async function read(e,mode='fresh'){
  e.preventDefault();if(inFlight.current)return;
  const current=shown;let params,cursor=null,page=1;
  try{
   if(mode==='retry'){if(!again)return;({params,cursor,page}=again);}
   else if(mode==='next'){
    if(!current?.value.has_more)return;
    params={...current.params,cursor:current.value.next_cursor};page=current.page+1;
    cursor={cutoff:current.value.received_before,...current.value.next};
   }else{params=attributionPeriodQuery(filters,orgId);seen.current=new Set();}
  }catch{reset();setError('invalid');return;}
  cancel();const gen=generation.current,abort=new AbortController();controller.current=abort;inFlight.current=true;setBusy(true);setResult(null);setRetry(null);setError(null);
  const stamp={api,identity,form,latestAt},attempt={...stamp,params,cursor,page};
  try{
   const value=await api(params,abort.signal);
   if(gen!==generation.current)return;
   const q=gpsAttributionPageQuery({...params,org_id:orgId});validateGpsAttributionHttpPage(value,q,cursor);
   if(value.items.some(x=>seen.current.has(x.position.id)))throw Error('coverage_context_changed');
   for(const x of value.items)seen.current.add(x.position.id);
   setResult({...attempt,value});
  }catch(e){if(gen!==generation.current||e.name==='AbortError')return;
   const key=e.status===400&&params.cursor?'cursor':coverageErrorKey(e);
   setError(key==='limit'?'limitError':key);
   if(!['cursor','forbidden','changed','invalid'].includes(key))setRetry(attempt);
  }finally{if(gen===generation.current){inFlight.current=false;setBusy(false);}}
 }
 const value=shown?.value,personLabel=people.find(p=>p.id.toLowerCase()===value?.user_id)?.label;
 return <section className="space-y-3 rounded-xl border border-emerald-200 p-3">
  <button type="button" aria-expanded={open} className="rounded-xl border border-emerald-700 px-4 py-3 text-emerald-900" onClick={()=>open?close():setOpen(true)}>{open?w.close:w.open}</button>
  {open&&<><h2 className="text-lg font-semibold">{w.title}</h2><p className="text-sm text-slate-600">{w.help}</p><p className="text-sm text-slate-600">{w.scope}</p>
   <p className="text-sm text-slate-600">{w.zone}: {localTimeZone()}</p>
   <form onSubmit={read} noValidate className="space-y-3">
    <div className="flex flex-wrap gap-2"><button type="button" className="rounded-lg border px-3 py-2" onClick={()=>change(coveragePeriod(latestAt))}>{w.latest}</button><button type="button" className="rounded-lg border px-3 py-2" onClick={()=>change(coveragePeriod())}>{w.now}</button></div>
    <div className="grid gap-3 sm:grid-cols-2">
     <label className="min-w-0">{w.person}<select className={input} value={filters.person} onChange={e=>change({person:e.target.value})}><option value="">{w.choose}</option>{people.map((p,i)=><option key={p.id} value={p.id}>{p.label||w.choose+' '+(i+1)}</option>)}<option value="manual">{w.manual}</option></select></label>
     {filters.person==='manual'&&<div className="min-w-0"><label>{w.userId}<input className={input} type="text" aria-describedby={manualHelpId} value={filters.manualUser} onChange={e=>change({manualUser:e.target.value})}/></label><p id={manualHelpId} className="text-sm text-slate-600">{w.manualHelp}</p></div>}
     {['from','to'].map(k=><label className="min-w-0" key={k}>{w[k]}<input className={input} type="datetime-local" value={filters[k]} onChange={e=>change({[k]:e.target.value})}/></label>)}
     <label className="min-w-0">{w.accuracy}<input className={input} type="number" min="1" max="1000" step="1" value={filters.accuracy} onChange={e=>change({accuracy:e.target.value})}/></label>
     <label className="min-w-0">{w.limit}<select className={input} value={filters.limit} onChange={e=>change({limit:e.target.value})}>{[1,2,5,10].map(n=><option key={n} value={n}>{n}</option>)}</select></label>
    </div>
    <p className="text-sm text-slate-600">{w.rangeHelp}</p>
    <button className={button} disabled={busy}>{busy?w.loading:shown||again||error?w.fresh:w.query}</button>
   </form>
   {error&&<p role="alert" className="rounded-lg bg-red-50 p-3 text-red-700">{w[error]||w.error}</p>}
   {again&&<button type="button" className="rounded-xl border border-emerald-700 px-4 py-3" disabled={busy} onClick={e=>read(e,'retry')}>{w.retry}</button>}
   {value&&<section aria-label={w.summary} className="space-y-3">
    <h3 className="font-semibold">{w.summary}</h3><p role="status">{w.page} {shown.page} · {w.count}: {value.items.length}</p>
    <p className="min-w-0 break-words text-sm">{w.person}: {personLabel||value.user_id}</p>
    <dl className="grid gap-3 text-sm sm:grid-cols-2"><div><dt>{w.period}</dt><dd>{localReportTime(value.from_at,language)} — {localReportTime(value.to_at,language)}</dd></div><div><dt>{w.precision}</dt><dd>{value.max_accuracy_m} m</dd></div><div><dt>{w.cutoff}</dt><dd>{localReportTime(value.received_before,language)}</dd></div><div><dt>{w.snapshot}</dt><dd>{localReportTime(value.snapshot_at,language)}</dd></div></dl>
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">{attributionStates.map(k=><div key={k} className="rounded-lg border bg-slate-50 p-3"><dt className="text-sm">{w[k]}</dt><dd className="text-xl font-semibold">{value.page_counts[k]}</dd></div>)}</dl>
    <p className="text-sm text-slate-600">{w.countsHelp}</p><p className="rounded-lg bg-amber-50 p-3 text-sm">{w.consistency}</p>
    {!value.items.length&&<p>{w.empty}</p>}
    <ol className="space-y-3">{value.items.map((d,i)=><li key={d.position.id} className="min-w-0 space-y-2 rounded-lg border p-3">
     <h4 className="font-semibold">{w.observation} {i+1} · {w[d.state]}</h4>
     <p className="text-sm">{iw.recorded}: {localReportTime(d.position.recorded_at,language)}</p><p className="text-sm">{iw.received}: {localReportTime(d.position.received_at,language)}</p>
     <p className="text-sm">{iw.reportedAccuracy}: {d.position.accuracy_m===null?iw.notDeclared:d.position.accuracy_m+' m'}</p>
     <p className="text-sm">{iw[d.state]}</p>{d.reason&&<p className="text-sm">{iw[d.reason]}</p>}
     {d.position.mock_state_unknown&&<p className="text-sm text-amber-900">{iw.unknownMock}</p>}
     <details className="min-w-0 text-sm"><summary className="cursor-pointer font-medium">{w.detail}</summary>
      <dl className="mt-2 grid grid-cols-2 gap-2">{[['scanned','scanned_assignments'],['unknownAssignments','unknown_assignments'],['eligible','eligible_assignments'],['unknownContexts','unknown_contexts'],['geometries','inspected_geometries']].map(([label,k])=><div key={k}><dt>{iw[label]}</dt><dd>{d[k]}</dd></div>)}<div><dt>{iw.matches}</dt><dd>{d.matches.length}</dd></div></dl>
      <p className="mt-2 break-all">{iw.positionId}: {d.position.id}</p><p className="break-all">{iw.positionHash}: {d.position_sha256}</p><p className="break-all">{iw.declaredAssignment}: {d.position.declared_assignment_id||iw.notDeclared}</p>
      {d.matches.map(m=><div className="mt-3 min-w-0 space-y-1 break-words rounded-lg border p-2" key={m.assignment_id+'|'+m.geofence_id}><p>{iw.activity}: {m.activity_name||iw.unnamed}</p><p>{[m.via_direct?iw.direct:null,m.via_source?iw.source:null].filter(Boolean).join(' · ')}</p><p className="break-all">{iw.assignment}: {m.assignment_id} · {iw.version} {m.assignment_version} · {m.assignment_version_id}</p><p className="break-all">{iw.geometry}: {m.geofence_id} · {iw.version} {m.geometry_version} · {m.geometry_version_id}</p><p className="break-all">{iw.reference}: {m.reference_version_id||iw.notDeclared}</p>{m.geometry_active!==true&&<p className="text-amber-900">{iw.inactive}</p>}</div>)}
     </details>
    </li>)}</ol>
    {value.has_more?<button type="button" className={button} disabled={busy} onClick={e=>read(e,'next')}>{w.next}</button>:<p className="text-sm">{w.last}</p>}
    <p className="text-sm text-slate-600">{w.navigationHelp}</p>
   </section>}
  </>}
 </section>;
}
