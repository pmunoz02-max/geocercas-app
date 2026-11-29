import React,{useEffect,useRef,useState} from 'react';
import {formsOfflineIdentity} from '../lib/formsOfflineShell';
import {formsScope,formsOfflineRecords,queueFormsResponse} from '../lib/formsOffline';
import {formsWords} from '../lib/formsWords';
import {formsEvidenceWords} from '../lib/formsEvidenceWords';
import {formLabel} from '../../lib/dynamic-forms';
import DynamicFormRenderer from './DynamicFormRenderer';
export default function FormsOfflineCapture(){
 const [identity,setIdentity]=useState(formsOfflineIdentity);
 const language=identity?.language||'es',w=formsWords[language]||formsWords.es,ew=formsEvidenceWords[language]||formsEvidenceWords.es;
 const [rows,setRows]=useState([]),[capture,setCapture]=useState(null),[message,setMessage]=useState(''),[busy,setBusy]=useState(false),[dirty,setDirty]=useState(false);
 const saving=useRef(false),live=useRef(true),scope=identity?formsScope(identity.org,identity.user):null;
 const selectedScope=useRef(scope);selectedScope.current=scope;
 useEffect(()=>{const update=()=>{setIdentity(formsOfflineIdentity());setCapture(null);setRows([]);setDirty(false);};window.addEventListener('storage',update);return()=>window.removeEventListener('storage',update);},[]);
 useEffect(()=>{let current=true;live.current=true;if(scope)formsOfflineRecords(scope).then(r=>{if(current)setRows(r);}).catch(()=>{if(current)setMessage(ew.storage);});return()=>{current=false;live.current=false;};},[scope]);
 async function save(answers,photos=[]){if(saving.current)return;if(formsOfflineIdentity()?.org!==identity.org||formsOfflineIdentity()?.user!==identity.user){setMessage(ew.offlineUnavailable);return;}saving.current=true;setBusy(true);try{await queueFormsResponse(scope,capture,answers,photos);if(live.current&&selectedScope.current===scope){setCapture(null);setDirty(false);setMessage(ew.local);setRows(await formsOfflineRecords(scope));}}catch{if(live.current&&selectedScope.current===scope)setMessage(ew.storage);}finally{saving.current=false;if(live.current&&selectedScope.current===scope)setBusy(false);}}
 useEffect(()=>{const warn=e=>{if(dirty){e.preventDefault();e.returnValue='';}};window.addEventListener('beforeunload',warn);return()=>window.removeEventListener('beforeunload',warn);},[dirty]);
 if(!identity)return <main className="m-6"><p>{ew.offlineUnavailable}</p><a href="/formularios">{ew.returnOnline}</a></main>;
 return <main className="mx-auto max-w-3xl space-y-5 p-5"><h1 className="text-2xl font-bold">{w.title}</h1><p>{ew.identity}: {identity.userLabel||identity.user} · {identity.orgLabel||identity.org}</p><p>{ew.localOnly}</p><a className="underline" href="/formularios">{ew.returnOnline}</a>{message&&<p role="status">{message}</p>}<h2>{ew.cached}</h2>{rows.filter(r=>r.type==='capture').map(r=><button key={r.key} className="m-2 rounded-xl border p-3" disabled={busy} onClick={()=>{if(dirty&&!confirm(ew.discard))return;if(Date.now()-Date.parse(r.cached_at)>30*86400000){setMessage(ew.versionExpired);return;}setCapture(r.value);setDirty(false);setMessage('');}}>{formLabel(r.value.version.definition.title,language)} · {w.version} {r.value.version.version_number}</button>)}
 {capture&&<DynamicFormRenderer key={capture.assignment.id} definition={capture.version.definition} language={language} w={{...w,submit:ew.saveLocal}} disabled={busy} onDirty={()=>setDirty(true)} onSubmit={save}/>}
 <p>{ew.queue}: {rows.filter(r=>r.type==='operation').length}</p></main>;
}
