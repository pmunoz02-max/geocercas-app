import OperationsUpdateNotice from './OperationsUpdateNotice';
import React,{useEffect,useRef,useState} from 'react';
import {deviceFormsIdentity,rememberFormsIdentity,FORMS_OFFLINE_IDENTITY} from '../lib/formsOfflineShell';
import {formsScope,formsOfflineRecords,formsOfflineScopes,queueFormsResponse} from '../lib/formsOffline';
import {formsWords} from '../lib/formsWords';
import {formsEvidenceWords} from '../lib/formsEvidenceWords';
import {formLabel} from '../../lib/dynamic-forms';
import DynamicFormRenderer from './DynamicFormRenderer';
export default function FormsOfflineCapture(){
 const returnPath=(window.AndroidBridge||window.Android)?'/tracker-gps':'/formularios';
 const [identity,setIdentity]=useState(deviceFormsIdentity);
 const language=identity?.language||'es',w=formsWords[language]||formsWords.es,ew=formsEvidenceWords[language]||formsEvidenceWords.es;
 const scope=identity?formsScope(identity.org,identity.user):null;
 const [snapshot,setSnapshot]=useState({scope:null,rows:[],scopes:[],loaded:false});
 const [capture,setCapture]=useState(null),[message,setMessage]=useState(''),[busy,setBusy]=useState(false),[dirty,setDirty]=useState(false);
 const saving=useRef(false),live=useRef(true),selected=useRef(identity),generation=useRef(0);selected.current=identity;
 const same=(a,b)=>a?.org===b?.org&&a?.user===b?.user;
 async function reload(){
  const target=selected.current;if(!target)return;if(!same(deviceFormsIdentity(),target)){selected.current=null;setIdentity(null);setCapture(null);setDirty(false);setSnapshot({scope:null,rows:[],scopes:[],loaded:false});return;}const key=formsScope(target.org,target.user),gen=++generation.current;
  setSnapshot(old=>({...old,loaded:false}));
  try{const [rows,scopes]=await Promise.all([formsOfflineRecords(key),formsOfflineScopes(target.user)]);if(live.current&&gen===generation.current&&same(target,selected.current))setSnapshot({scope:key,rows,scopes:(window.AndroidBridge||window.Android)?scopes.filter(s=>s.org===target.org):scopes,loaded:true});}
  catch{if(live.current&&gen===generation.current&&same(target,selected.current))setMessage(ew.storage);}
 }
 useEffect(()=>{live.current=true;void reload();const refresh=()=>{if(document.visibilityState!=='hidden'&&!saving.current)void reload();};window.addEventListener('pageshow',refresh);document.addEventListener('visibilitychange',refresh);return()=>{live.current=false;generation.current++;window.removeEventListener('pageshow',refresh);document.removeEventListener('visibilitychange',refresh);};},[scope]);
 useEffect(()=>{const update=event=>{
  if(event.key!==undefined&&event.key!==null&&event.key!==FORMS_OFFLINE_IDENTITY)return;
  const next=deviceFormsIdentity();if(same(next,selected.current))return;
  selected.current=next;generation.current++;setIdentity(next);setCapture(null);setDirty(false);setSnapshot({scope:null,rows:[],scopes:[],loaded:false});setMessage('');
 };window.addEventListener('storage',update);return()=>window.removeEventListener('storage',update);},[]);
 async function save(answers,photos=[]){
  if(saving.current)return;if(!same(deviceFormsIdentity(),identity)){setMessage(ew.offlineUnavailable);return;}
  saving.current=true;setBusy(true);const target=identity;
  try{await queueFormsResponse(scope,capture,answers,photos);if(live.current&&same(target,selected.current)){setCapture(null);setDirty(false);setMessage(ew.local);await reload();}}
  catch{if(live.current&&same(target,selected.current))setMessage(ew.storage);}
  finally{saving.current=false;if(live.current&&same(target,selected.current))setBusy(false);}
 }
 function chooseOrg(org){
  const item=snapshot.scopes.find(s=>s.org===org);if(!item||!identity||dirty&&!confirm(ew.discard))return;
  rememberFormsIdentity(org,identity.user,language,{userLabel:identity.userLabel,orgLabel:item.orgLabel});
  const next=deviceFormsIdentity();selected.current=next;generation.current++;setIdentity(next);setCapture(null);setDirty(false);setMessage('');
 }
 useEffect(()=>{const warn=e=>{if(dirty){e.preventDefault();e.returnValue='';}};window.addEventListener('beforeunload',warn);return()=>window.removeEventListener('beforeunload',warn);},[dirty]);
 if(!identity)return <main className="m-6"><OperationsUpdateNotice language={language}/><p>{ew.offlineUnavailable}</p><a href={returnPath}>{ew.returnOnline}</a></main>;
 const loaded=snapshot.loaded&&snapshot.scope===scope,rows=loaded?snapshot.rows:[],otherPending=loaded?snapshot.scopes.filter(s=>s.org!==identity.org).reduce((n,s)=>n+s.pending,0):0;
 const scopes=loaded?snapshot.scopes:[];
 return <main className="mx-auto max-w-3xl space-y-5 p-5"><OperationsUpdateNotice language={language}/>
  <h1 className="text-2xl font-bold">{w.title}</h1><p>{ew.identity}: {identity.userLabel||identity.user} · {identity.orgLabel||identity.org}</p><p>{ew.localOnly}</p>
  <a className="underline" href={returnPath}>{ew.returnOnline}</a> <button className="underline" disabled={busy} onClick={()=>void reload()}>{ew.refreshLocal}</button>
  {message&&<p role="status">{message}</p>}
  {!loaded&&<p role="status">{ew.readingLocal}</p>}
  {loaded&&<><label className="block">{ew.downloadedOrgs}<select className="w-full rounded-xl border p-3" value={identity.org} disabled={busy} onChange={e=>chooseOrg(e.target.value)}>
   {!scopes.some(s=>s.org===identity.org)&&<option value={identity.org}>{identity.orgLabel||identity.org} · {ew.queue}: 0</option>}
   {scopes.map(s=><option key={s.org} value={s.org}>{s.orgLabel||s.org.slice(0,8)}{s.title?' · '+s.title:''} · {ew.queue}: {s.pending}</option>)}
  </select></label>{otherPending>0&&<p className="rounded-xl border border-amber-300 p-3">{ew.otherOrgsPending} {otherPending}</p>}
  <h2>{ew.cached}</h2>{rows.filter(r=>r.type==='capture').map(r=><button key={r.key} className="m-2 rounded-xl border p-3" disabled={busy} onClick={()=>{if(dirty&&!confirm(ew.discard))return;if(Date.now()-Date.parse(r.cached_at)>30*86400000){setMessage(ew.versionExpired);return;}setCapture(r.value);setDirty(false);setMessage('');}}>{formLabel(r.value.version.definition.title,language)} · {w.version} {r.value.version.version_number}</button>)}
  <p>{ew.queue}: {rows.filter(r=>r.type==='operation').length}</p></>}
  {capture&&<DynamicFormRenderer key={capture.assignment.id} definition={capture.version.definition} language={language} w={{...w,submit:ew.saveLocal}} disabled={busy} onDirty={()=>setDirty(true)} onSubmit={save}/>}
 </main>;
}
