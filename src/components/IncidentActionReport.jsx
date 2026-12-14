import React,{useEffect,useMemo,useRef,useState} from 'react';
import {collectActionReport} from '../lib/incidentActionReportClient';
import {actionReportFilters,reportSummaryKeys} from '../../lib/incident-action-report';
import {downloadActionReport,sortActionReportItems} from '../lib/incidentActionReportExport';
import {actionReportWords} from '../lib/incidentActionReportWords';
import {localReportTime} from '../lib/reportTime';
const blank=()=>actionReportFilters();
export default function IncidentActionReport(props){return <Report key={JSON.stringify([props.org,props.user])} {...props}/>;}
function Report({org,user,request,language='es',disabled=false,openingDisabled=false,onOpen,download=downloadActionReport}){
 const w=actionReportWords[language.slice(0,2)]||actionReportWords.es;
 const [filters,setFilters]=useState(blank),[value,setValue]=useState(null),[options,setOptions]=useState({incidents:{},people:{}}),[page,setPage]=useState(0),[busy,setBusy]=useState(false),[error,setError]=useState(''),[offline,setOffline]=useState(navigator.onLine===false);
 const task=useRef(null),alive=useRef(true);
 function invalidate(){task.current?.abort();task.current=null;setBusy(false);setValue(null);setPage(0);setError('');}
 useEffect(()=>{alive.current=true;const off=()=>{setOffline(true);invalidate();},on=()=>setOffline(false);window.addEventListener('offline',off);window.addEventListener('online',on);return()=>{alive.current=false;task.current?.abort();window.removeEventListener('offline',off);window.removeEventListener('online',on);};},[]);
 useEffect(()=>{invalidate();},[request,disabled]);
 const person=r=>r.responsible_snapshot?[r.responsible_snapshot.nombre,r.responsible_snapshot.apellido].filter(Boolean).join(' ')||r.responsible_id:w.unassignedName;
 function change(k,v){invalidate();setFilters(old=>({...old,[k]:v,...(k==='unassigned_only'&&v?{responsible_id:null}:{})}));}
 async function load(e){e.preventDefault();if(task.current||disabled||offline)return;let f;try{f=actionReportFilters(filters);}catch{setError(w.invalid);return;}
  const c=new AbortController();task.current=c;setBusy(true);setValue(null);setError('');setPage(0);
  try{const v=await collectActionReport(request,org,user,f,c.signal);if(!alive.current||task.current!==c||c.signal.aborted)return;
   setValue(v);setOptions(old=>{const next={incidents:{...old.incidents},people:{...old.people}};for(const r of v.items){next.incidents[r.incident_id]=r.incident_title;if(r.responsible_id)next.people[r.responsible_id]=person(r);}return next;});
  }catch(e){if(alive.current&&task.current===c&&!c.signal.aborted)setError([401,403].includes(e.status)?w.denied:w[e.message]||w.error);}
  finally{if(alive.current&&task.current===c){task.current=null;setBusy(false);}c.abort();}
 }
 const sorted=useMemo(()=>sortActionReportItems(value?.items||[]),[value]);
 const input='w-full min-w-0 rounded-lg border border-emerald-200 bg-white p-2 text-slate-900',button='rounded-lg bg-emerald-700 px-4 py-2 text-white disabled:opacity-50';
 const optionsFor=(key,selected)=>Object.entries(options[key]).sort((a,b)=>a[1].localeCompare(b[1])).concat(selected&&!options[key][selected]?[[selected,selected]]:[]);
 return <section aria-label={w.title} className="space-y-4 rounded-xl border border-emerald-300 bg-white p-5">
  <h2 className="text-2xl font-semibold text-emerald-900">{w.title}</h2><p className="text-sm">{w.scope}</p><p className="text-sm text-slate-600">{w.choices}</p>
  <form onSubmit={load} className="space-y-3"><div className="grid gap-3 sm:grid-cols-2">
   <label>{w.incident}<select className={input} value={filters.incident_id||''} onChange={e=>change('incident_id',e.target.value||null)}><option value="">{w.all}</option>{optionsFor('incidents',filters.incident_id).map(([id,name])=><option key={id} value={id}>{name} · {id.slice(0,8)}</option>)}</select></label>
   <label>{w.state}<select className={input} value={filters.status||''} onChange={e=>change('status',e.target.value||null)}><option value="">{w.all}</option>{['pending','in_progress','completed','cancelled'].map(k=><option key={k} value={k}>{w[k]}</option>)}</select></label>
   <label>{w.responsible}<select className={input} value={filters.responsible_id||''} disabled={filters.unassigned_only} onChange={e=>change('responsible_id',e.target.value||null)}><option value="">{w.all}</option>{optionsFor('people',filters.responsible_id).map(([id,name])=><option key={id} value={id}>{name} · {id.slice(0,8)}</option>)}</select></label>
   <label>{w.due}<select className={input} value={filters.due_scope} onChange={e=>change('due_scope',e.target.value)}><option value="all">{w.allDue}</option>{['open_overdue','open_without_due','completed_late'].map(k=><option key={k} value={k}>{w[k]}</option>)}</select></label>
  </div><label className="flex items-center gap-2"><input type="checkbox" checked={filters.unassigned_only} onChange={e=>change('unassigned_only',e.target.checked)}/>{w.unassigned}</label>
  <div className="flex flex-wrap gap-3"><button className={button} disabled={busy||disabled||offline}>{w.load}</button><button type="button" className="rounded-lg border px-4 py-2" onClick={()=>{invalidate();setFilters(blank());}}>{w.clear}</button>{busy&&<button type="button" onClick={invalidate}>{w.cancel}</button>}</div></form>
  {offline&&<p role="status">{w.offline}</p>}{busy&&<p role="status">{w.loading}</p>}{error&&<p role="alert" className="text-red-700">{error}</p>}
  {value&&<><p>{w.clock}</p><p>{w.start}: <time dateTime={value.first_as_of}>{localReportTime(value.first_as_of,language)}</time></p><p>{w.end}: <time dateTime={value.last_as_of}>{localReportTime(value.last_as_of,language)}</time></p>
   <p className="font-semibold">{w.results}: {value.items.length}</p><button type="button" className={button} disabled={busy||disabled||offline} onClick={()=>{try{download(value,{org,user,language});}catch{setError(w.exportError);}}}>{w.exportCsv}</button><p className="text-sm">{w.exportScope}</p><dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{reportSummaryKeys.map(k=><div key={k}><dt>{w[k]}</dt><dd className="font-semibold">{value.summary[k]===null?w.none:value.summary[k]}</dd></div>)}</dl>
   <p className="text-sm">{w.order}</p>{sorted.length===0?<p>{w.empty}</p>:<><div className="overflow-x-auto"><table className="w-full text-sm"><caption className="sr-only">{w.title}</caption><thead><tr>{[w.action,w.incident,w.state,w.responsible,w.deadline,w.updated].map((label,i)=><th className="p-2 text-left" key={i} scope="col">{label}</th>)}</tr></thead><tbody>{sorted.slice(page*25,page*25+25).map(r=><tr key={r.id} className="border-t"><td className="p-2">{r.action_title}</td><td className="p-2">{r.incident_title}{onOpen&&<button type="button" className="block text-emerald-800 underline" disabled={disabled||openingDisabled} onClick={()=>onOpen(r.incident_id)}>{w.openIncident}</button>}</td><td className="p-2">{w[r.status]}</td><td className="p-2">{person(r)}</td><td className="p-2">{r.due_at?localReportTime(r.due_at,language):'—'}</td><td className="p-2">{localReportTime(r.updated_at,language)}</td></tr>)}</tbody></table></div>
   <nav aria-label={w.title} className="flex flex-wrap items-center gap-3"><button type="button" disabled={page===0} onClick={()=>setPage(p=>p-1)}>{w.previous}</button><span>{w.page} {page+1} {w.of} {Math.ceil(sorted.length/25)}</span><button type="button" disabled={(page+1)*25>=sorted.length} onClick={()=>setPage(p=>p+1)}>{w.next}</button></nav></>}
  </>}
 </section>;
}
