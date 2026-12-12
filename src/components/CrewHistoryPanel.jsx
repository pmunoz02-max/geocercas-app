import {crewHistoryCsv,downloadCrewHistory,crewExportWords} from '../lib/crewHistoryExport';
import React,{useEffect,useRef,useState} from 'react';
import {crewHistoryQuery,validateCrewMembershipHistory,validateUserObservedCrews,validateGpsCrewContext} from '../../lib/crew-observed-context';
import {crewPanelQuery} from '../lib/crewHistoryClient';
import {crewHistoryWords} from '../lib/crewHistoryWords';
import {coverageErrorKey,localCoverageInput} from '../lib/coverageClient';
import {localReportTime,localTimeZone} from '../lib/reportTime';
const input='w-full min-w-0 rounded-xl border border-slate-300 bg-white p-3 text-slate-900';
const button='rounded-xl bg-emerald-700 px-4 py-3 text-white disabled:opacity-50';
export default function CrewHistoryPanel({api,orgId,userId,people=[],language='es'}){
 const ew=crewExportWords[language]||crewExportWords.es;
 const [exportError,setExportError]=useState(false);
 const w=crewHistoryWords[language]||crewHistoryWords.es,initial=()=>({mode:'crew_context',at:localCoverageInput(Date.now()),person:'',manualUser:'',membership:'',position:'',accuracy:'50'});
 const [open,setOpen]=useState(false),[filters,setFilters]=useState(initial),[catalog,setCatalog]=useState(null),[result,setResult]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState(null);
 const generation=useRef(0),controller=useRef(null),inFlight=useRef(false),identity=orgId+'|'+userId,form=JSON.stringify(filters);
 function cancel(){generation.current++;controller.current?.abort();inFlight.current=false;}
 useEffect(()=>{cancel();setOpen(false);setFilters(initial());setCatalog(null);setResult(null);setError(null);setBusy(false);return cancel;},[api,identity]);
 const usable=v=>v?.api===api&&v.identity===identity;
 const list=usable(catalog)?catalog.value:null,shown=usable(result)&&result.form===form?result:null;
 function reset(){setExportError(false);cancel();setResult(null);setError(null);setBusy(false);}
 function change(patch){reset();setFilters(f=>({...f,...patch}));}
 function toggle(){reset();setOpen(v=>!v);}
 async function read(e,load=false){
  e.preventDefault();if(inFlight.current)return;let params;
  try{params=load?{mode:'crew_history_setup'}:crewPanelQuery(filters,orgId);if(!load&&shown&&params.mode==='position_crew_context')params.position_hash=shown.value.gps.position_sha256;}catch{reset();setError('invalid');return;}
  reset();if(load){setCatalog(null);setFilters(f=>({...f,membership:''}));}
  const gen=generation.current,abort=new AbortController();controller.current=abort;inFlight.current=true;setBusy(true);
  try{const value=await api(params,abort.signal);if(gen!==generation.current)return;
   const q=crewHistoryQuery({...params,org_id:orgId});
   if(params.mode==='crew_context')validateUserObservedCrews(value,q);else if(params.mode==='position_crew_context')validateGpsCrewContext(value,q);else validateCrewMembershipHistory(value,q);
   if(load)setCatalog({api,identity,value});else setResult({api,identity,form,value,params});
  }catch(e){if(gen!==generation.current||e.name==='AbortError')return;setError(e.status===404?'notFound':coverageErrorKey(e));}
  finally{if(gen===generation.current){inFlight.current=false;setBusy(false);}}
 }
 function exportResult(){try{setExportError(false);downloadCrewHistory(crewHistoryCsv(shown.value,{orgId,query:shown.params,language}));}catch{setExportError(true);}}
 const v=shown?.value,context=v?.kind==='user_observed_crews'?v:v?.crews,detail=v?.kind==='crew_membership_observation_history'?v:null,gps=v?.gps;
 const rows=context?.memberships||[],groups=new Map();for(const m of rows){if(!groups.has(m.crew_id))groups.set(m.crew_id,[]);groups.get(m.crew_id).push(m);}
 const time=t=>t?localReportTime(t,language):w.unknownValue;
 function membership(m){return <li key={m.membership_id} className="min-w-0 space-y-2 rounded-lg border bg-white p-3">
  <p className="font-medium">{w[m.eligibility]} · {w.version} {m.version}</p>
  <dl className="grid gap-2 text-sm sm:grid-cols-2">{[[w.observed,m.observed_at],[w.next,m.next_observed_at],[w.join,m.joined_at],[w.left,m.left_at]].map(([label,date])=><div key={label}><dt>{label}</dt><dd>{date?time(date):label===w.left?w.unknownEnd:w.unknownValue}</dd></div>)}</dl>
  <details className="min-w-0 text-sm"><summary>{w.sources}</summary><p className="break-all">{m.observed_at} · {m.next_observed_at||w.unknownValue}</p><p className="break-all">{m.membership_id} · {m.version_id}</p><p className="break-all">{w.hash}: {m.content_sha256}</p><p>{w.sourceVersion}: {m.crew_source_version??w.unknownValue}</p><p className="break-all">{m.personal_id} · {m.personal_user_id||w.unknown_user}</p></details>
 </li>;}
 return <section className="space-y-3 rounded-xl border border-emerald-200 p-3">
  <button type="button" aria-expanded={open} className="rounded-xl border border-emerald-700 px-4 py-3 text-emerald-900" onClick={toggle}>{open?w.close:w.open}</button>
  {open&&<><h2 className="text-lg font-semibold">{w.title}</h2><p className="text-sm text-slate-600">{w.help}</p><p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-950">{w.scope}</p><p className="text-sm">{w.zone}: {localTimeZone()}</p>
   <form onSubmit={read} noValidate className="space-y-3">
    <label className="block">{w.mode}<select className={input} value={filters.mode} onChange={e=>change({mode:e.target.value})}>{['crew_context','crew_history','position_crew_context'].map(k=><option key={k} value={k}>{w[k]}</option>)}</select></label>
    <div className="grid gap-3 sm:grid-cols-2">
     {filters.mode==='crew_context'&&<><label className="min-w-0">{w.person}<select className={input} value={filters.person} onChange={e=>change({person:e.target.value})}><option value="">{w.choose}</option>{people.map(p=><option key={p.id} value={p.id}>{p.label||p.id}</option>)}<option value="manual">{w.manual}</option></select></label>{filters.person==='manual'&&<div><label>{w.user}<input className={input} value={filters.manualUser} onChange={e=>change({manualUser:e.target.value})}/></label><p className="text-sm text-slate-600">{w.manualHelp}</p></div>}</>}
     {filters.mode==='crew_history'&&<div className="min-w-0 space-y-2"><button type="button" disabled={busy} className="rounded-xl border px-4 py-3" onClick={e=>read(e,true)}>{busy?w.loading:w.load}</button><label className="block">{w.membership}<select className={input} disabled={!list||busy} value={filters.membership} onChange={e=>change({membership:e.target.value})}><option value="">{w.choose}</option>{list?.catalog.map(m=><option key={m.id} value={m.id}>{m.crew_name||w.unnamed} · {m.id} · {m.last_event==='deleted'?w.deleted:w.version+' '+m.latest_version}</option>)}</select></label><p className="text-sm text-slate-600">{w.catalogHelp} {w.latestOnly}</p></div>}
     {filters.mode!=='position_crew_context'?<label>{w.at}<input className={input} type="datetime-local" value={filters.at} onChange={e=>change({at:e.target.value})}/></label>:<><label className="min-w-0">{w.position}<input className={input} value={filters.position} onChange={e=>change({position:e.target.value})}/></label><label>{w.accuracy}<input className={input} type="number" min="1" max="1000" step="1" value={filters.accuracy} onChange={e=>change({accuracy:e.target.value})}/></label></>}
    </div><button className={button} disabled={busy}>{busy?w.loading:shown?w.refresh:w.query}</button>
   </form>
   {error&&<p role="alert" className="rounded-lg bg-red-50 p-3 text-red-700">{w[error]||w.error}</p>}
   {v&&<section aria-label={w.summary} className="min-w-0 space-y-3 rounded-xl border bg-slate-50 p-3"><h3 className="text-lg font-semibold">{w.summary}</h3><p className="text-sm text-slate-600">{ew.help}</p><button type="button" className={button} onClick={exportResult}>{ew.button}</button>{exportError&&<p role="alert" className="text-red-700">{ew.error}</p>}<p role="status" className="font-semibold">{w[v.state]}</p>{(v.reason||v.unknown_reason)&&<p>{w[v.reason||v.unknown_reason]||w.unknown}</p>}
    <dl className="grid gap-2 text-sm sm:grid-cols-2"><div><dt>{w.snapshot}</dt><dd>{time(v.snapshot_at)}</dd></div><div><dt>{w.requested}</dt><dd>{time(v.requested_at||gps?.position.recorded_at)}</dd></div>{(context||detail)&&<><div><dt>{w.activation}</dt><dd>{time((context||detail).activation.activated_at)}</dd></div>{(context||detail).activation.stopped_at&&<div><dt>{w.stopped}</dt><dd>{time((context||detail).activation.stopped_at)}</dd></div>}</>}</dl>
    {context&&<><h4 className="font-semibold">{w.crew}: {w[context.state]}</h4>{gps&&context.reason&&<p>{w[context.reason]||w.unknown}</p>}<dl className="grid gap-2 text-sm sm:grid-cols-3">{[['scanned','scanned_memberships'],['unknownCount','unknown_memberships'],['conflicts','conflicting_crews']].map(([label,k])=><div key={k}><dt>{w[label]}</dt><dd>{context[k]}</dd></div>)}</dl><p>{w.memberships}: {rows.length}</p>{!rows.length&&<p>{context.state==='unknown'?w.unknown:w.empty}</p>}{[...groups].map(([crew,members])=><article key={crew} className="min-w-0 space-y-2 rounded-lg border p-3"><h4 className="font-semibold">{w.crew}: {[...new Set(members.map(m=>m.crew_name||w.unnamed))].join(' / ')}</h4><p className="break-all text-sm">{crew}</p><ul className="space-y-2">{members.map(membership)}</ul></article>)}</>}
    {detail&&<p className="text-sm">{w.observed}: {time(detail.first_observed_at)}</p>}
    {detail?.version&&<><h4 className="font-semibold">{w.crew}: {detail.version.data.crew_name||w.unnamed}</h4><ul>{membership({...detail.version.data,membership_id:detail.membership_id,version_id:detail.version.id,version:detail.version.number,observed_at:detail.version.observed_at,next_observed_at:detail.version.next_observed_at,content_sha256:detail.version.content_sha256,eligibility:detail.state})}</ul></>}
    {gps&&<article className="min-w-0 space-y-2 rounded-lg border border-slate-300 p-3"><h4 className="font-semibold">{w.gps}: {w[gps.state]}</h4><p>{w.recorded}: {time(gps.position.recorded_at)}</p><p>{w.received}: {time(gps.position.received_at)}</p><p>{w.matches}: {gps.matches.length}</p><details className="min-w-0 text-sm"><summary>{w.sources}</summary><p className="break-all">{gps.position.id}</p><p className="break-all">{w.hash}: {gps.position_sha256}</p>{gps.matches.map(m=><p className="break-all" key={m.assignment_id+'|'+m.geofence_id}>{m.assignment_id} · {w.version} {m.assignment_version} · {m.geofence_id} · {w.version} {m.geometry_version}</p>)}</details></article>}
   </section>}
  </>}
 </section>;
}
