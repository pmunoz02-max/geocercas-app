import OperationsUpdateNotice from './OperationsUpdateNotice';
import {incidentNativePresent} from '../lib/incidentResponseTransport';
import React,{useEffect,useRef,useState} from 'react';
import {incidentResponseClient} from '../lib/incidentResponseClient';
import {listIncidentCaptures} from '../lib/incidentResponseOffline';
import {incidentOfflineIdentity,INCIDENT_OFFLINE_IDENTITY} from '../lib/incidentResponseOfflineShell';
import {incidentOfflineWords} from '../lib/incidentResponseOfflineWords';
import {formsWords} from '../lib/formsWords';
import {formLabel} from '../../lib/dynamic-forms';
import DynamicFormRenderer from './DynamicFormRenderer';

const returnPath=()=>incidentNativePresent()?'/tracker-gps':'/incidencias';
const same=(a,b)=>a?.org===b?.org&&a?.user===b?.user;
const button='rounded-xl border border-emerald-300 bg-white p-3 text-left disabled:opacity-50';
export default function IncidentResponsesOffline(){
 const [identity,setIdentity]=useState(incidentOfflineIdentity),[rows,setRows]=useState([]),[capture,setCapture]=useState(null),[loaded,setLoaded]=useState(false),[busy,setBusy]=useState(false),[dirty,setDirty]=useState(false),[message,setMessage]=useState('');
 const lang=identity?.language||'es',w=incidentOfflineWords[lang],fw=formsWords[lang],live=useRef(false),current=useRef(identity),generation=useRef(0),saving=useRef(false);current.current=identity;
 async function reload(){
  const target=current.current,gen=++generation.current;if(!target)return;
  if(!same(target,incidentOfflineIdentity())){setIdentity(null);setCapture(null);setRows([]);setDirty(false);return;}
  setLoaded(false);try{const cached=await listIncidentCaptures(target.org,target.user),items=[];
   for(const row of cached){const incident=JSON.parse(row.scope)[2],api=incidentResponseClient(target.org,target.user,incident);items.push({...row,incident,pending:await api.pending(),archives:await api.archives()});}
   if(live.current&&gen===generation.current&&same(current.current,target)){setRows(items);setLoaded(true);}
  }catch{if(live.current&&gen===generation.current)setMessage(w.error);}
 }
 async function open(row){if(dirty&&!confirm(w.discard))return;if(!same(identity,incidentOfflineIdentity())){setIdentity(null);setRows([]);setCapture(null);setDirty(false);return;}setBusy(true);setMessage('');const target=identity;
  try{const api=incidentResponseClient(target.org,target.user,row.incident),prepared=await api.preparedOffline();if(!prepared||prepared.id!==row.id)throw Error('offline_capture_required');if(await api.pending())throw Error('pending_command');if(live.current&&same(target,current.current)){setCapture({...prepared,incident:row.incident});setDirty(false);}}
  catch{if(live.current&&same(target,current.current))setMessage(w.expired);}finally{if(live.current&&same(target,current.current))setBusy(false);}
 }
 async function save(answers,photos=[]){if(saving.current||!capture)return;if(!same(identity,incidentOfflineIdentity())){setIdentity(null);setCapture(null);setDirty(false);return;}saving.current=true;setBusy(true);setMessage('');const target=identity;
  try{await incidentResponseClient(target.org,target.user,capture.incident).queueOffline(capture.id,answers,photos);if(live.current&&same(target,current.current)){setCapture(null);setDirty(false);setMessage(w.saved);await reload();}}
  catch(e){if(live.current&&same(target,current.current)){if(e.message==='pending_command'){setCapture(null);setDirty(false);}setMessage(['offline_capture_expired','offline_capture_required'].includes(e.message)?w.expired:e.message==='pending_command'?w.retryHelp:w.storage);await reload();}}
  finally{saving.current=false;if(live.current&&same(target,current.current))setBusy(false);}
 }
 function exportRecord(entry){const url=URL.createObjectURL(new Blob([JSON.stringify(entry,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='incident-response-'+entry.body.operation_id+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
 useEffect(()=>{live.current=true;void reload();const refresh=()=>{if(!saving.current&&document.visibilityState!=='hidden')void reload();},changed=e=>{if(e.key!==undefined&&e.key!==null&&e.key!==INCIDENT_OFFLINE_IDENTITY)return;const next=incidentOfflineIdentity();if(same(next,current.current))return;current.current=next;generation.current++;setIdentity(next);setRows([]);setCapture(null);setLoaded(false);setDirty(false);setBusy(false);setMessage('');};window.addEventListener('storage',changed);window.addEventListener('pageshow',refresh);document.addEventListener('visibilitychange',refresh);return()=>{live.current=false;generation.current++;window.removeEventListener('storage',changed);window.removeEventListener('pageshow',refresh);document.removeEventListener('visibilitychange',refresh);};},[identity?.org,identity?.user]);
 useEffect(()=>{const leave=e=>{if(dirty){e.preventDefault();e.returnValue='';}};window.addEventListener('beforeunload',leave);return()=>window.removeEventListener('beforeunload',leave);},[dirty]);
 if(!identity)return <main className="mx-auto max-w-3xl space-y-4 p-5"><OperationsUpdateNotice language={lang}/><h1 className="text-2xl font-bold">{w.title}</h1><p>{w.unavailable}</p><a href={returnPath()} className="underline">{w.returnOnline}</a></main>;
 return <main className="mx-auto max-w-3xl space-y-5 p-5 text-slate-900"><OperationsUpdateNotice language={lang}/><h1 className="text-2xl font-bold">{w.title}</h1><p>{w.intro}</p><p className="break-all">{w.identity}: {identity.user} · {identity.org}</p><p>{w.privacy}</p><p>{w.days}</p><a className="block underline" href={returnPath()}>{w.returnOnline}</a><button className={button} disabled={busy} onClick={()=>void reload()}>{w.refresh}</button>
  {message&&<p role={message===w.saved?'status':'alert'} className={message===w.saved?'text-emerald-800':'text-red-700'}>{message}</p>}
  {!loaded&&<p role="status">{w.loading}</p>}{loaded&&<><p className="font-bold">{w.pending}: {rows.filter(r=>r.pending).length}</p>{!rows.length&&<p>{w.empty}</p>}<ul className="space-y-3">{rows.map(row=><li key={row.scope} className="rounded-xl border p-4 space-y-3"><p className="font-bold">{formLabel(row.context.version.definition.title,lang)} · {w.version} {row.context.version.version_number}</p><p className="break-all">{w.incident}: {row.incident}</p><button className={button} disabled={busy||!!row.pending||!!capture} onClick={()=>void open(row)}>{w.choose}</button>
   {row.pending&&<div className="space-y-2 rounded-xl border border-amber-400 p-3"><h3 className="font-bold">{w.pending}</h3><p className="break-all">{row.pending.body.operation_id}</p><p>{w.retryHelp}</p><button className="underline" disabled={busy} onClick={()=>exportRecord(row.pending)}>{w.export}</button></div>}
   {row.archives.length>0&&<details><summary>{w.archives} ({row.archives.length})</summary>{row.archives.map(a=><p key={a.body.operation_id}><button className="underline break-all" onClick={()=>exportRecord(a)}>{w.export} · {a.body.operation_id}</button></p>)}</details>}
  </li>)}</ul></>}
  {capture&&<section className="rounded-xl border border-emerald-300 p-4 space-y-4"><DynamicFormRenderer key={capture.id} definition={capture.context.version.definition} language={lang} w={{...fw,submit:w.save,photoUnavailable:w.photoUnavailable}} photoSupport={capture.context.photos_supported===true} disabled={busy} onDirty={()=>setDirty(true)} onSubmit={save}/><button className="underline" disabled={busy} onClick={()=>{if(dirty&&!confirm(w.discard))return;setCapture(null);setDirty(false);setMessage('');}}>{w.cancel}</button></section>}
 </main>;
}
