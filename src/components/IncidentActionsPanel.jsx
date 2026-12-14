import IncidentActionIndicators from './IncidentActionIndicators';
import React,{useEffect,useRef,useState} from 'react';
import {actionScope,pendingAction,reserveAction,settleAction,archivedActions,validatePendingAction,actionRequest,blankAction,editAction,actionFormCommand} from '../lib/incidentActionsClient';
import {incidentActionsWords} from '../lib/incidentActionsWords';
import {localTimeZone,localReportTime} from '../lib/reportTime';
import {shiftTimeOptions} from '../lib/shiftTime';
export default function IncidentActionsPanel(props){return <ActionsPanel key={JSON.stringify([props.org,props.user,props.incident.id,props.manager])} {...props}/>;}
function ActionsPanel({org,user,incident,request,manager=false,enabled=false,language='es',disabled=false,onRefresh}){
 const w=incidentActionsWords[language?.slice(0,2)]||incidentActionsWords.es,zone=localTimeZone(),scope=actionScope(org,user,incident.id);
 const [rows,setRows]=useState([]),[cursor,setCursor]=useState(null),[people,setPeople]=useState([]),[peopleCursor,setPeopleCursor]=useState(null);
 const [selected,setSelected]=useState(null),[form,setForm]=useState(null),[events,setEvents]=useState([]),[historyCursor,setHistoryCursor]=useState(null);
 const [pending,setPending]=useState(null),[archives,setArchives]=useState([]),[ready,setReady]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[good,setGood]=useState(false);
 const alive=useRef(true),lock=useRef(false),controllers=useRef(new Set()),refresh=useRef(onRefresh);refresh.current=onRefresh;
 const person=p=>p?[p.nombre,p.apellido].filter(Boolean).join(' ')||w.none:w.none;
 const time=t=>t?localReportTime(t,language):w.noDue;
 function error(e){if(!alive.current||e.message==='cancelled')return;setGood(false);setMessage(e.message==='storage_failed'?w.storage:['invalid_due_time','ambiguous_due_time'].includes(e.message)?w.time:e.message==='resolution_required'?w.resolutionRequired:['invalid_request','reason_required'].includes(e.message)?w.invalid:e.status===409||e.message==='responsible_unavailable'?w.conflict:[401,403].includes(e.status)?w.denied:e.message==='incident_closed'?w.closed:e.message==='action_terminal'?w.terminal:w.error);}
 async function api(query,body){
  const c=new AbortController();controllers.current.add(c);let timer,abortListener;
  const stopped=new Promise((_,reject)=>{abortListener=()=>reject(Error(alive.current?'request_timeout':'cancelled'));c.signal.addEventListener('abort',abortListener,{once:true});timer=setTimeout(()=>c.abort(),30000);});
  try{const v=await Promise.race([actionRequest(request,org,user,query,body,c.signal),stopped]);if(!alive.current||c.signal.aborted)throw Error('cancelled');return v;}
  finally{clearTimeout(timer);c.signal.removeEventListener('abort',abortListener);controllers.current.delete(c);}
 }
 async function run(fn){if(lock.current||!alive.current)return;lock.current=true;setBusy(true);try{await fn();}catch(e){error(e);}finally{lock.current=false;if(alive.current)setBusy(false);}}
 async function list(after=null){const v=await api({incident_id:incident.id,...(after?{after}:{})});setRows(old=>after?[...old,...v.items.filter(r=>!old.some(x=>x.id===r.id))]:v.items);setCursor(v.has_more?v.next_id:null);}
 async function persons(after=null){const v=await api({mode:'responsibles',...(after?{after}:{})});setPeople(old=>after?[...old,...v.items.filter(r=>!old.some(x=>x.id===r.id))]:v.items);setPeopleCursor(v.has_more?v.next_id:null);}
 async function detail(id,before=null){const v=await api({mode:'detail',incident_id:incident.id,id,...(before?{before_version:String(before)}:{})});setSelected(v.state);setEvents(old=>before?[...old,...v.events.filter(e=>!old.some(x=>x.version===e.version))]:v.events);setHistoryCursor(v.has_more?v.next_version:null);if(!before)setForm(editAction(v.state,zone));}
 useEffect(()=>{alive.current=true;let active=true;queueMicrotask(()=>{if(active&&manager)run(async()=>{
  try{const entry=await pendingAction(scope);if(!alive.current)return;if(entry)validatePendingAction(entry,org,user,incident.id);setPending(entry);const saved=await archivedActions(scope);if(!alive.current)return;setArchives(saved);setReady(true);}catch(e){error(e);}
  if(!alive.current)return;await list();await persons();
 });});return()=>{active=false;alive.current=false;for(const c of controllers.current)c.abort();};},[]);
 async function deliver(entry){validatePendingAction(entry,org,user,incident.id);await api(null,entry.body);await settleAction(scope,entry.body.operation_id);if(!alive.current)return;setPending(await pendingAction(scope));await list();await detail(entry.body.data.id);await refresh.current?.();setGood(true);setMessage(w.saved);}
 async function save(){
  const data=actionFormCommand(form,{id:selected?.id||crypto.randomUUID(),incident:incident.id,incidentVersion:incident.version,version:selected?.version||0});
  if(selected&&['title','description','status','responsible_id','due_at','due_timezone','resolution_note'].every(k=>data[k]===selected[k]))throw Error('invalid_request');
  const body={org_id:org,operation_id:crypto.randomUUID(),action:'save',data};let result;try{result=await reserveAction(scope,body);}catch{throw Error('storage_failed');}
  if(!alive.current)return;setPending(result.entry);setMessage('');if(!result.existing)await deliver(result.entry);
 }
 function exportEntry(entry){const url=URL.createObjectURL(new Blob([JSON.stringify(entry,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='incident-action-'+entry.body.operation_id+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
 const unavailable=busy||disabled,canEdit=manager&&enabled&&incident.status!=='closed',terminal=selected&&['completed','cancelled'].includes(selected.status);
 let options=[];if(form?.due)try{options=shiftTimeOptions(form.due,form.zone);}catch{}
 const input='w-full min-w-0 rounded-lg border border-emerald-200 bg-white p-3 text-slate-900',button='rounded-lg bg-emerald-700 px-4 py-2 text-white disabled:opacity-50';
 const change=(key,value)=>setForm(f=>({...f,[key]:value,...(['due','zone'].includes(key)?{choice:''}:{}),...(key==='status'&&['pending','in_progress'].includes(value)?{resolution_note:''}:{})}));
 if(!manager)return null;
 return <section aria-label={w.title} className="min-w-0 space-y-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
  <h3 className="text-xl font-semibold">{w.title}</h3><p className="text-sm text-slate-600">{w.scope}</p>
  {message&&<p role={good?'status':'alert'} className={good?'text-emerald-800':'text-red-700'}>{message}</p>}
  <div className="flex flex-wrap gap-3"><button className={button} type="button" disabled={unavailable} onClick={()=>run(async()=>{setMessage('');await list();await persons();if(selected)await detail(selected.id);await refresh.current?.();})}>{busy?w.loading:w.refresh}</button>
  {canEdit&&<button className={button} type="button" disabled={unavailable||!!pending||!ready} onClick={()=>{setSelected(null);setEvents([]);setHistoryCursor(null);setForm(blankAction(zone));setMessage('');}}>{w.new}</button>}</div>
  {!enabled&&<p>{w.off}</p>}{incident.status==='closed'&&<p>{w.closed}</p>}
  {pending&&<div role="status" className="space-y-2 rounded-lg border border-amber-400 bg-amber-50 p-3"><h4 className="font-semibold">{w.pending}</h4><p>{w.keep}</p><p>{pending.body.data.title} · {w.states[pending.body.data.status]}</p><p className="break-all text-xs">{pending.body.operation_id} · {w.version}: {pending.body.data.expected_version} · {pending.body.data.expected_incident_version}</p><div className="flex flex-wrap gap-3"><button type="button" className={button} disabled={unavailable} onClick={()=>run(()=>deliver(pending))}>{w.retry}</button><button type="button" className="underline" onClick={()=>exportEntry(pending)}>{w.export}</button><button type="button" className="underline" disabled={unavailable} onClick={()=>run(async()=>{await settleAction(scope,pending.body.operation_id,true);setPending(await pendingAction(scope));setArchives(await archivedActions(scope));setMessage('');await list();})}>{w.archive}</button></div></div>}
  <IncidentActionIndicators key={JSON.stringify([incident.version,rows.map(r=>[r.id,r.version])])} request={request} org={org} user={user} incident={incident.id} language={language} disabled={unavailable}/>
  <h4 className="font-semibold">{w.list}</h4><p className="text-xs">{w.showing}: {rows.length}{cursor?' +':''}</p>
  {!busy&&rows.length===0&&<p>{w.empty}</p>}
  <ul className="space-y-2">{rows.map(r=><li key={r.id} className="min-w-0 rounded-lg border bg-white p-3"><button type="button" className="break-words text-left font-semibold underline" disabled={unavailable} onClick={()=>run(()=>detail(r.id))}>{r.title}</button><p>{w.states[r.status]} · {person(r.responsible_snapshot)} · {w.version}: {r.version}</p><p className="break-words text-sm">{w.due}: {time(r.due_at)}{r.due_at&&r.due_timezone!==zone?' · '+r.due_timezone:''}</p></li>)}</ul>
  {cursor&&<button type="button" className={button} disabled={unavailable} onClick={()=>run(()=>list(cursor))}>{w.more}</button>}
  {form&&<div className="min-w-0 space-y-3 rounded-lg border bg-white p-3"><h4 className="font-semibold">{selected?w.detail:w.new}</h4>{selected&&<p>{w.version}: {selected.version} · {time(selected.updated_at)}</p>}{terminal&&<p>{w.terminal}</p>}
   <form noValidate onSubmit={e=>{e.preventDefault();run(save);}}><fieldset disabled={unavailable||!canEdit||!!terminal||!!pending||!ready} className="min-w-0 space-y-3">
    <label className="block">{w.name}<input aria-label={w.name} className={input} value={form.title} onChange={e=>change('title',e.target.value)} required/></label>
    <label className="block">{w.description}<textarea aria-label={w.description} className={input} value={form.description} onChange={e=>change('description',e.target.value)}/></label>
    <div className="grid min-w-0 gap-3 sm:grid-cols-2"><label>{w.person}<select aria-label={w.person} className={input} value={form.responsible_id} onChange={e=>change('responsible_id',e.target.value)}><option value="">{w.none}</option>{selected?.responsible_id&&!people.some(p=>p.id===selected.responsible_id)&&<option value={selected.responsible_id}>{person(selected.responsible_snapshot)} · {w.current}</option>}{people.map(p=><option key={p.id} value={p.id}>{person(p)}</option>)}</select></label>
    <label>{w.status}<select aria-label={w.status} className={input} value={form.status} onChange={e=>change('status',e.target.value)}>{Object.entries(w.states).filter(([id])=>!selected?id==='pending':selected.status==='in_progress'?id!=='pending':true).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label></div>
    {peopleCursor&&<button type="button" className="underline" onClick={()=>run(()=>persons(peopleCursor))}>{w.people}</button>}
    <div className="grid min-w-0 gap-3 sm:grid-cols-2"><label>{w.due}<input type="datetime-local" step="0.001" aria-label={w.due} className={input} value={form.due} onInputCapture={e=>change('due',e.currentTarget.value)} onChange={e=>change('due',e.target.value)}/></label><label>{w.zone}<input aria-label={w.zone} className={input} value={form.zone} onChange={e=>change('zone',e.target.value)}/></label></div>
    {options.length>1&&<label className="block">{w.offset}<select className={input} aria-label={w.offset} value={form.choice} onChange={e=>change('choice',e.target.value)}><option value="">—</option>{options.map(o=><option value={o.instant} key={o.instant}>{o.label} · {o.instant}</option>)}</select></label>}
    {['completed','cancelled'].includes(form.status)&&<label className="block">{w.resolution}<textarea aria-label={w.resolution} className={input} value={form.resolution_note} onChange={e=>change('resolution_note',e.target.value)} required/></label>}
    <label className="block">{w.reason}<textarea aria-label={w.reason} className={input} value={form.reason} onChange={e=>change('reason',e.target.value)} required/></label>
    <button className={button}>{w.save}</button>
   </fieldset></form>
   <button type="button" className="underline" disabled={unavailable} onClick={()=>{setSelected(null);setForm(null);setEvents([]);setMessage('');}}>{w.cancel}</button>
   {selected&&<><h4 className="font-semibold">{w.history}</h4><ol className="divide-y">{events.map(e=><li key={e.version} className="min-w-0 space-y-1 py-2"><p>{time(e.received_at)} · {w.version}: {e.version}</p><p className="whitespace-pre-wrap break-words">{e.reason}</p><details><summary>{w.detail}</summary>{[e.before_state,e.after_state].map((s,i)=><div className="my-2 rounded border p-2" key={i}><p>{i?'→':'←'} {s.title||'—'} · {w.states[s.status]||'—'}</p><p>{person(s.responsible_snapshot)} · {time(s.due_at)}</p><p className="whitespace-pre-wrap break-words">{s.description}</p><p className="whitespace-pre-wrap break-words">{s.resolution_note}</p></div>)}</details></li>)}</ol>{historyCursor&&<button type="button" className={button} disabled={unavailable} onClick={()=>run(()=>detail(selected.id,historyCursor))}>{w.older}</button>}</>}
  </div>}
  {archives.length>0&&<details><summary>{w.archives} ({archives.length})</summary>{archives.map(e=><p className="break-all text-sm" key={e.key}>{e.body.data.title} · {e.body.operation_id} · <button type="button" className="underline" onClick={()=>exportEntry(e)}>{w.export}</button></p>)}</details>}
 </section>;
}
