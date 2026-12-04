import React,{useEffect,useMemo,useRef,useState} from 'react';
import {automationTriggerClient} from '../lib/automationTriggerClient';
import {triggerWords} from '../lib/automationTriggerWords';
import {uuid,instant} from '../../lib/automation-primitives.js';
import {localReportTime} from '../lib/reportTime';
import {healthWords} from '../lib/automationHealthWords';
const button='rounded-xl border border-emerald-700 px-4 py-2 text-emerald-900 disabled:opacity-50';
export default function AutomationTrigger(props){return <Trigger key={JSON.stringify([props.orgId,props.userId])} {...props}/>;}
function Trigger({orgId,userId,language='es',transport}){
 const w=triggerWords[language]||triggerWords.es,api=useMemo(()=>transport||automationTriggerClient(orgId,userId),[transport,orgId,userId]);
 const [status,setStatus]=useState(null),[page,setPage]=useState(null),[rows,setRows]=useState([]),[detail,setDetail]=useState(null),[lookup,setLookup]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(null),[denied,setDenied]=useState(false),[online,setOnline]=useState(navigator.onLine!==false);
 const [health,setHealth]=useState(null),hw=healthWords[language]||healthWords.es;
 const active=useRef(false),lock=useRef(false),controller=useRef(null),seen=useRef(new Set());
 const clear=()=>{setHealth(null);setStatus(null);setPage(null);setRows([]);setDetail(null);seen.current.clear();};
 useEffect(()=>{active.current=true;const off=()=>{controller.current?.abort();setOnline(false);clear();setError('offline');},on=()=>setOnline(true);window.addEventListener('offline',off);window.addEventListener('online',on);return()=>{active.current=false;controller.current?.abort();window.removeEventListener('offline',off);window.removeEventListener('online',on);};},[]);
 const live=signal=>active.current&&!signal.aborted;
 async function perform(fn){if(lock.current||!online||denied)return;lock.current=true;setBusy(true);setError(null);const c=new AbortController();controller.current=c;
  try{await fn(c.signal);}catch(e){if(active.current&&e.name!=='AbortError'){clear();if([401,403].includes(e.status)){setDenied(true);setError('forbidden');}else setError(e.message==='offline'?'offline':e.message==='invalid_request'?'invalid':e.message==='trigger_not_ready'?'notReady':e.status===404?'notFound':'error');}}
  finally{lock.current=false;if(active.current)setBusy(false);}
 }
 function loadStatus(){perform(async signal=>{setStatus(null);const v=await api.status(signal);if(live(signal))setStatus(v);});}
 function loadHealth(){perform(async signal=>{setHealth(null);const v=await api.health(signal);if(live(signal)){setHealth(v);setStatus({queried_at:v.queried_at,state:v.state});}});}
 function history(more=false){perform(async signal=>{
  if(!more){setRows([]);setPage(null);setDetail(null);seen.current.clear();}
  const cursor=more?{before:page.next_before,cutoff:page.history_cutoff}:null,key=JSON.stringify(cursor),prior=more?rows:[];
  if(more&&(!page?.has_more||rows.length>=200||seen.current.has(key)))throw Error('invalid_source');
  const v=await api.history(cursor,signal);if(!live(signal))return;
  if(more&&instant(v.history_cutoff).micro!==instant(page.history_cutoff).micro||prior.length+v.items.length>200)throw Error('invalid_source');
  const ids=new Set(prior.map(t=>t.id)),slots=new Set(prior.map(t=>instant(t.slot_at).text));
  if(v.items.some(t=>ids.has(t.id)||slots.has(instant(t.slot_at).text)))throw Error('invalid_source');
  if(more)seen.current.add(key);setRows([...prior,...v.items]);setPage(v);
 });}
 function recover(id=lookup){if(!uuid(id)){setDetail(null);setError('invalid');return;}perform(async signal=>{setDetail(null);const v=await api.detail(id,signal);if(live(signal)){setLookup(id);setDetail(v);}});}
 const disabled=busy||denied||!online,time=t=>localReportTime(t,language),s=status?.state;
 function tick(t){return <><p className="break-all font-semibold">{t.id}</p><p>{w.state}: {w[t.status]||w.unknown}</p><p>{w.codes[t.result_code]||w.unknown}</p><p>{w.slot}: {time(t.slot_at)}</p><p>{w.recorded}: {time(t.finished_at)}</p><p>{w.effects}: {t.materializations}</p>{t.cycle_id&&<p className="break-all">{w.cycle}: {t.cycle_id}</p>}</>;}
 return <section aria-label={w.title} className="space-y-3 rounded-xl border border-emerald-200 p-4">
  <h3 className="font-semibold">{w.title}</h3><p>{w.intro}</p><p className="text-sm text-slate-600">{w.notice}</p>
  {busy&&<p role="status">{w.busy}</p>}{error&&<p role="alert" className="text-red-700">{w[error]||w.error}</p>}
  {!denied&&<><div className="flex flex-wrap gap-2"><button className={button} disabled={disabled} onClick={loadHealth}>{hw.load}</button><button className={button} disabled={disabled} onClick={loadStatus}>{w.load}</button><button className={button} disabled={disabled} onClick={()=>history()}>{w.history}</button></div>
  {health&&<article aria-label={hw.title} className="space-y-3 rounded-xl border p-3"><h4 className="font-semibold">{hw.title}</h4><p>{hw.notice}</p><p>{w.queried}: {time(health.queried_at)}</p><p>{hw.window}: {time(health.window_start)}</p>{health.signals.length===0?<p className="text-emerald-800">{hw.clear}</p>:<ul className="list-inside list-disc text-amber-900">{health.signals.map(k=><li key={k}>{hw.signals[k]}</li>)}</ul>}<p>{hw.scope}: {health.ticks_inspected} · {hw.receipts}: {health.receipt_discrepancies}</p><h5 className="font-semibold">{hw.runs}</h5>{health.runs_truncated&&<p>{hw.truncated}</p>}{health.runs.length===0&&<p>{hw.empty}</p>}<ol className="space-y-2">{health.runs.map(r=><li key={r.run_id} className="rounded-xl bg-slate-50 p-3"><p>{hw.statuses[r.status]} · {time(r.started_at)}</p>{r.finished_at&&<p>{w.recorded}: {time(r.finished_at)}</p>}</li>)}</ol></article>}
  {s&&<article className="space-y-3 rounded-xl border p-3"><p>{w.queried}: {time(status.queried_at)}</p>{!s.scheduler_installed&&<p className="rounded-xl bg-amber-50 p-3">{w.notInstalled}</p>}
   <dl className="grid gap-3 sm:grid-cols-2">{Object.keys(w.labels).map(k=><div key={k} className="min-w-0 rounded-xl bg-slate-50 p-3"><dt>{w.labels[k]}</dt><dd className="font-semibold">{s[k]?w.yes:w.no}</dd></div>)}</dl>
   <p className="text-sm">{w.preliminary}</p>{[['global_expires_at',w.globalExpiry],['admission_expires_at',w.admissionExpiry],['delegation_expires_at',w.delegationExpiry],['next_cycle_not_before',w.next]].map(([k,label])=>s[k]&&<p key={k}>{label}: {time(s[k])}</p>)}
   {s.running_cycle_id&&<p className="break-all text-amber-800">{w.pending}: {s.running_cycle_id}</p>}
   {s.last_tick&&<div className="space-y-2 rounded-xl border p-3"><h4 className="font-semibold">{w.last}</h4>{tick(s.last_tick)}<button className={button} disabled={disabled} onClick={()=>recover(s.last_tick.id)}>{w.recover}</button></div>}
  </article>}
  <div className="space-y-2"><label className="block">{w.lookup}<input className="w-full rounded-xl border border-slate-300 bg-white p-3" disabled={disabled} value={lookup} onChange={e=>{setLookup(e.target.value);setDetail(null);setError(null);}}/></label><button className={button} disabled={disabled} onClick={()=>recover()}>{w.recover}</button></div>
  {page&&<><p>{w.cutoff}: {time(page.history_cutoff)}</p>{rows.length===0&&<p>{w.empty}</p>}<div className="grid gap-3 md:grid-cols-2">{rows.map(t=><article className="min-w-0 space-y-2 rounded-xl border p-3" key={t.id}>{tick(t)}<button className={button} disabled={disabled} onClick={()=>recover(t.id)}>{w.recover}</button></article>)}</div>{page.has_more&&(rows.length>=200?<p>{w.cap}</p>:<button className={button} disabled={disabled} onClick={()=>history(true)}>{w.more}</button>)}</>}
  {detail&&<article aria-label={w.detail} className="min-w-0 space-y-2 rounded-xl border border-emerald-400 p-3"><h4 className="font-semibold">{w.detail}</h4>{tick(detail.tick)}<p>{w.queried}: {time(detail.queried_at)}</p></article>}
  </>}
 </section>;
}
