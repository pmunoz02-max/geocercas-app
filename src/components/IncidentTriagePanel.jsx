import React,{useEffect,useRef,useState} from 'react';
import {triageCommand} from '../../lib/incident-triage';
import {incidentTriageWords} from '../lib/incidentTriageWords';
import {pendingTriage,preserveTriage,settleTriage,archivedTriage,validatePendingTriage,triageRequest} from '../lib/incidentTriageClient';

export default function IncidentTriagePanel(props){return <TriagePanel key={JSON.stringify([props.org,props.user,props.incident.id,props.manager])} {...props}/>;}
function TriagePanel({org,user,incident,request,manager=false,enabled=false,language='es',disabled=false,onRefresh}){
 const w=incidentTriageWords[language?.slice(0,2)]||incidentTriageWords.es;
 const scope=JSON.stringify([org,user,incident.id]);
 const [state,setState]=useState(null),[events,setEvents]=useState([]),[cursor,setCursor]=useState(null),[people,setPeople]=useState([]),[peopleCursor,setPeopleCursor]=useState(null);
 const [priority,setPriority]=useState('unassigned'),[responsible,setResponsible]=useState(''),[reason,setReason]=useState('');
 const [pending,setPending]=useState(null),[archives,setArchives]=useState([]),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[good,setGood]=useState(false),[storageReady,setStorageReady]=useState(false);
 const alive=useRef(true),lock=useRef(false),controllers=useRef(new Set()),pendingRef=useRef(null),refresh=useRef(onRefresh);refresh.current=onRefresh;
 const stamp=value=>value?new Date(value).toLocaleString(language):'—';
 const person=value=>value?[value.nombre,value.apellido].filter(Boolean).join(' '):w.none;
 function remember(value){pendingRef.current=value;if(alive.current)setPending(value);}
 function showError(error){if(!alive.current)return;setGood(false);setMessage(error.message==='storage_failed'?w.storage:error.status===409||error.message==='responsible_unavailable'?w.conflict:[401,403].includes(error.status)?w.denied:error.message==='incident_closed'?w.closed:w.error);}
 async function api(query,command){const controller=new AbortController();controllers.current.add(controller);const timer=setTimeout(()=>controller.abort(),30000);try{const value=await triageRequest(request,org,user,query,command,controller.signal);if(!alive.current||controller.signal.aborted)throw Error('cancelled');return value;}finally{clearTimeout(timer);controllers.current.delete(controller);}}
 async function run(fn){if(lock.current||!alive.current)return;lock.current=true;setBusy(true);try{await fn();}catch(error){showError(error);}finally{lock.current=false;if(alive.current)setBusy(false);}}
 async function load(before=null){
  const value=await api({id:incident.id,...(before?{before_version:String(before)}:{})});
  if(!alive.current)return;
  setState(value.state);setEvents(old=>before?[...old,...value.events.filter(row=>!old.some(item=>item.version===row.version))]:value.events);setCursor(value.has_more?value.next_version:null);
  if(!pendingRef.current){setPriority(value.state.priority);setResponsible(value.state.responsible_id||'');setReason('');}
 }
 async function loadPeople(after=null){const value=await api({mode:'responsibles',...(after?{after}:{})});if(!alive.current)return;setPeople(old=>after?[...old,...value.items.filter(row=>!old.some(item=>item.id===row.id))]:value.items);setPeopleCursor(value.has_more?value.next_id:null);}
 useEffect(()=>{
  alive.current=true;
  run(async()=>{
   try{const entry=await pendingTriage(scope);if(!alive.current)return;if(entry)validatePendingTriage(entry,org,user,incident.id);remember(entry);const saved=await archivedTriage(scope);if(!alive.current)return;setArchives(saved);setStorageReady(true);}catch(error){showError(error);}
   if(!alive.current)return;await load();if(manager)await loadPeople();
  });
  return()=>{alive.current=false;for(const controller of controllers.current)controller.abort();};
 },[]);
 async function deliver(entry){
  validatePendingTriage(entry,org,user,incident.id);
  const value=await api(null,entry.command);
  await settleTriage(scope,entry.command.operation_id);
  if(!alive.current)return;
  remember(await pendingTriage(scope));setGood(true);setMessage(w.saved);setReason('');
  setState({org_id:org,incident_id:incident.id,...value});
  await load();await refresh.current?.();
 }
 async function save(){
  let command;try{command={org_id:org,operation_id:crypto.randomUUID(),action:'set',data:triageCommand({id:incident.id,expected_version:state.version,expected_incident_version:incident.version,priority,responsible_id:responsible||null,reason})};}
  catch{setGood(false);setMessage(w.invalid);return;}
  const entry=await preserveTriage(scope,command);if(!alive.current)return;remember(entry);setGood(false);setMessage('');
  if(entry.command.operation_id!==command.operation_id)return;
  await deliver(entry);
 }
 function exportCommand(entry){const url=URL.createObjectURL(new Blob([JSON.stringify(entry,null,2)],{type:'application/json'}));const link=document.createElement('a');link.href=url;link.download='incident-management-'+entry.command.operation_id+'.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
 const unavailable=busy||disabled,canEdit=manager&&enabled&&incident.status!=='closed';
 const input='w-full min-w-0 rounded-lg border border-emerald-200 bg-white p-3 text-slate-900';
 const button='rounded-lg bg-emerald-700 px-4 py-2 text-white disabled:opacity-50';
 return <section aria-label={w.title} className="min-w-0 space-y-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
  <h3 className="text-xl font-semibold">{w.title}</h3><p className="text-sm text-slate-600">{w.scope}</p>
  {message&&<p role={good?'status':'alert'} className={good?'text-emerald-800':'text-red-700'}>{message}</p>}
  <button type="button" className={button} disabled={unavailable} onClick={()=>run(async()=>{setMessage('');await load();if(manager)await loadPeople();await refresh.current?.();})}>{busy?w.loading:w.refresh}</button>
  {pending&&<div className="space-y-2 rounded-lg border border-amber-400 bg-amber-50 p-3" role="status"><h4 className="font-semibold">{w.pending}</h4><p>{w.keep}</p><p className="break-all text-xs">{pending.command.operation_id} · {w.version}: {pending.command.data.expected_version} · {w.incidentVersion}: {pending.command.data.expected_incident_version}</p><p>{w.priorities[pending.command.data.priority]} · {pending.command.data.reason}</p><p>{w.person}: {pending.command.data.responsible_id?(person(people.find(row=>row.id===pending.command.data.responsible_id))===w.none?pending.command.data.responsible_id:person(people.find(row=>row.id===pending.command.data.responsible_id))):w.none}</p>
   <div className="flex flex-wrap gap-3"><button type="button" className={button} disabled={unavailable||!manager} onClick={()=>run(()=>deliver(pending))}>{w.retry}</button><button type="button" className="underline" onClick={()=>exportCommand(pending)}>{w.export}</button><button type="button" className="underline" disabled={unavailable} onClick={()=>run(async()=>{await settleTriage(scope,pending.command.operation_id,true);remember(await pendingTriage(scope));setArchives(await archivedTriage(scope));await load();await refresh.current?.();setMessage('');})}>{w.archive}</button></div>
  </div>}
  {state&&<><p>{w.priority}: <strong>{w.priorities[state.priority]}</strong> · {w.person}: <strong>{person(state.responsible_snapshot)}</strong></p><p className="text-xs text-slate-600">{w.version}: {state.version} · {w.incidentVersion}: {incident.version} · {stamp(state.updated_at)}</p></>}
  {!enabled&&<p>{w.off}</p>}{incident.status==='closed'&&<p>{w.closed}</p>}
  {state&&canEdit&&<form noValidate onSubmit={event=>{event.preventDefault();run(save);}}><fieldset disabled={unavailable||!!pending||!storageReady} className="min-w-0 space-y-3">
   <div className="grid gap-3 sm:grid-cols-2"><label>{w.priority}<select aria-label={w.priority} className={input} value={priority} onChange={e=>setPriority(e.target.value)}>{Object.entries(w.priorities).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
   <label>{w.person}<select aria-label={w.person} className={input} value={responsible} onChange={e=>setResponsible(e.target.value)}><option value="">{w.none}</option>{state.responsible_id&&!people.some(row=>row.id===state.responsible_id)&&<option value={state.responsible_id}>{person(state.responsible_snapshot)} · {w.current}</option>}{people.map(row=><option key={row.id} value={row.id}>{person(row)}</option>)}</select></label></div>
   {peopleCursor&&<button type="button" className="underline" onClick={()=>run(()=>loadPeople(peopleCursor))}>{w.morePeople}</button>}
   <label className="block">{w.reason}<textarea aria-label={w.reason} className={input} value={reason} onChange={e=>setReason(e.target.value)} maxLength={4000} required/></label>
   <button className={button} disabled={priority===state.priority&&(responsible||null)===state.responsible_id}>{w.save}</button>
  </fieldset></form>}
  <h4 className="font-semibold">{w.history}</h4>{state&&events.length===0&&<p>{w.empty}</p>}
  <ol className="divide-y divide-emerald-200">{events.map(event=><li key={event.version} className="space-y-1 py-2"><p>{stamp(event.received_at)} · {w.version}: {event.version}</p><p>{w.priorities[event.before_state.priority]} → {w.priorities[event.after_state.priority]}</p><p>{person(event.before_state.responsible_snapshot)} → {person(event.after_state.responsible_snapshot)}</p><p className="whitespace-pre-wrap">{event.reason}</p></li>)}</ol>
  {cursor&&<button type="button" className={button} disabled={unavailable} onClick={()=>run(()=>load(cursor))}>{w.more}</button>}
  {archives.length>0&&<details><summary>{w.archives} ({archives.length})</summary>{archives.map(row=><p key={row.key} className="break-all text-sm">{row.command.operation_id} · <button type="button" className="underline" onClick={()=>exportCommand(row)}>{w.export}</button></p>)}</details>}
 </section>;
}
