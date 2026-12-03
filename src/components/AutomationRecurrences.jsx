import AutomationRecurrenceEditor from './AutomationRecurrenceEditor';
import AutomationOccurrenceMaterializer from './AutomationOccurrenceMaterializer';
import AutomationOccurrenceHistory from './AutomationOccurrenceHistory';
import AutomationOccurrenceBatch from './AutomationOccurrenceBatch';
import AutomationCycles from './AutomationCycles';
import AutomationPolicy from './AutomationPolicy';
import AutomationTrigger from './AutomationTrigger';
import React,{useEffect,useMemo,useRef,useState} from 'react';
import {automationRecurrenceClient} from '../lib/automationRecurrenceClient';
import {recurrenceWords} from '../lib/automationRecurrenceWords';
import {recurrenceQuery} from '../../lib/automation-recurrences.js';
import {localReportTime,localTimeZone} from '../lib/reportTime';
const button='rounded-xl border border-emerald-600 px-4 py-2 text-emerald-900 disabled:opacity-50',input='w-full rounded-xl border border-slate-300 bg-white p-3';
export default function AutomationRecurrences(props){return <Recurrences key={JSON.stringify([props.orgId,props.userId])} {...props}/>;}
function Recurrences({orgId,userId,language='es',transport}){
 const w=recurrenceWords[language]||recurrenceWords.es,api=useMemo(()=>transport||automationRecurrenceClient(orgId,userId),[transport,orgId,userId]);
 const active=useRef(false),lock=useRef(false),controller=useRef(null),seen=useRef(new Set());
 const [items,setItems]=useState([]),[page,setPage]=useState(null),[detail,setDetail]=useState(null),[projection,setProjection]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState(null),[denied,setDenied]=useState(false),[online,setOnline]=useState(navigator.onLine!==false),[from,setFrom]=useState(()=>new Date().toISOString()),[days,setDays]=useState('7'),[limit,setLimit]=useState('10');
 useEffect(()=>{active.current=true;const offline=()=>{controller.current?.abort();setOnline(false);setItems([]);setPage(null);setDetail(null);setProjection(null);setError('offline');},connected=()=>setOnline(true);window.addEventListener('offline',offline);window.addEventListener('online',connected);return()=>{active.current=false;controller.current?.abort();window.removeEventListener('offline',offline);window.removeEventListener('online',connected);};},[]);
 const live=signal=>active.current&&!signal.aborted;
 async function perform(fn){if(lock.current)return;lock.current=true;setBusy(true);setError(null);const c=new AbortController();controller.current=c;
  try{await fn(c.signal);}catch(e){if(active.current&&e.name!=='AbortError'){if(e.status===401||e.status===403||['forbidden','authentication_required','manager_required'].includes(e.message)){setDenied(true);setItems([]);setPage(null);setDetail(null);setProjection(null);setError('forbidden');}else setError(e.message==='offline'?'offline':e.message==='recurrences_not_ready'?'notReady':'error');}}
  finally{lock.current=false;if(active.current)setBusy(false);}
 }
 function load(more=false){perform(async signal=>{const prior=more?items:[];if(!more){setItems([]);setPage(null);setDetail(null);setProjection(null);seen.current.clear();}else if(!page?.has_more||!page.next_after||seen.current.has(page.next_after)||items.length>=250)throw Error();
  const v=await api.list(more?page.next_after:null,signal);if(!live(signal))return;const ids=new Set(prior.map(r=>r.id));if(prior.length+v.items.length>250||v.items.some(r=>ids.has(r.id)))throw Error();if(more)seen.current.add(page.next_after);setItems([...prior,...v.items]);setPage(v);
 });}
 function show(id){perform(async signal=>{setDetail(null);setProjection(null);const v=await api.detail(id,signal);if(live(signal))setDetail(v);});}
 function project(e){e.preventDefault();setProjection(null);try{recurrenceQuery({org_id:orgId,mode:'projection',id:detail.item.id,from,days,limit});}catch{setError('invalid');return;}perform(async signal=>{const v=await api.project(detail.item.id,from,days,limit,signal);if(live(signal))setProjection(v);});}
 const disabled=busy||denied||!online,time=v=>localReportTime(v,language),r=detail?.item;
 return <section aria-label={w.title} className="mx-auto my-6 max-w-7xl space-y-4 rounded-2xl border border-emerald-100 bg-white p-4 text-slate-900 sm:p-6">
  <header><h2 className="text-xl font-bold">{w.title}</h2><p>{w.intro}</p></header><p className="text-sm">{w.viewerZone}: {localTimeZone()}</p>
  {busy&&<p role="status">{w.busy}</p>}{error&&<p role="alert" className="text-red-700">{w[error]||w.error}</p>}
  {!denied&&<><button className={button} disabled={disabled} onClick={()=>load()}>{page?w.refresh:w.load}</button>{page&&<><p>{w.snapshot}: {time(page.snapshot_at)}</p>{items.length===0&&<p>{w.empty}</p>}<div className="grid gap-3 md:grid-cols-2">{items.map(item=><article key={item.id} className="min-w-0 space-y-2 rounded-xl border p-3"><p className="break-all font-semibold">{item.id}</p><p>{w[item.status]} · {w[item.cadence]} · {w.version}: {item.version}</p><p>{item.local_time} · {item.time_zone}</p>{!item.creator_active&&<p className="text-red-700">{w.creatorBlocked}</p>}{!item.source_versions_current&&<p className="text-red-700">{w.sourceBlocked}</p>}<button className={button} disabled={disabled} onClick={()=>show(item.id)}>{w.view}</button></article>)}</div>{page.has_more&&(items.length>=250?<p>{w.cap}</p>:<button className={button} disabled={disabled} onClick={()=>load(true)}>{w.more}</button>)}</>}
  {!denied&&<AutomationRecurrenceEditor orgId={orgId} userId={userId} language={language} rule={r} onChanged={()=>{setItems([]);setPage(null);setDetail(null);setProjection(null);}} onView={show} onDenied={()=>{setDenied(true);setItems([]);setPage(null);setDetail(null);setProjection(null);setError('forbidden');}}/>}
  {r&&<article aria-label={w.view} className="min-w-0 space-y-3 rounded-xl border p-4"><h3 className="break-all font-semibold">{r.id}</h3><p>{w[r.status]} · {w.version}: {r.version} · {w[r.cadence]}</p><p>{w.zone}: {r.time_zone} · {r.local_time}</p>{r.iso_weekday&&<p>{w.weekday}: {r.iso_weekday}</p>}<p>{w.dates}: {r.starts_on} – {r.ends_on}</p><p>{w.window}: {r.window_minutes}</p><p className="break-all">{w.template}: {r.template_job_id}</p><p>{w.policy}</p>{r.status!=='active'&&<p className="text-amber-800">{w.pausedHint}</p>}{!r.creator_active&&<p className="text-red-700">{w.creatorBlocked}</p>}{!r.source_versions_current&&<p className="text-red-700">{w.sourceBlocked}</p>}
   <form className="space-y-3" onSubmit={project} noValidate><label className="block">{w.from}<input className={input} disabled={disabled} value={from} onChange={e=>{setFrom(e.target.value);setProjection(null);}}/></label><p className="text-sm">{w.fromHint}</p><button type="button" className={button} disabled={disabled} onClick={()=>{setFrom(new Date().toISOString());setProjection(null);}}>{w.now}</button><div className="grid gap-3 sm:grid-cols-2"><label>{w.days}<input className={input} type="number" min="1" max="7" disabled={disabled} value={days} onChange={e=>{setDays(e.target.value);setProjection(null);}}/></label><label>{w.limit}<input className={input} type="number" min="1" max="10" disabled={disabled} value={limit} onChange={e=>{setLimit(e.target.value);setProjection(null);}}/></label></div><button className={button} disabled={disabled}>{w.project}</button></form>
   <details><summary>{w.audit}</summary>{detail.events_has_more&&<p>{w.auditMore}</p>}<ol>{detail.events.map(e=><li className="my-2 break-all" key={e.id}>{w.version}: {e.version} · {w[e.snapshot.status]} · {time(e.recorded_at)} · {e.actor_id}</li>)}</ol></details>
  </article>}
  {projection&&<article aria-label={w.projection} className="space-y-3 rounded-xl border border-amber-300 p-4"><h3 className="font-semibold">{w.projection}</h3><p>{w[projection.item.status]} · {w.version}: {projection.item.version}</p>{!projection.item.creator_active&&<p className="text-red-700">{w.creatorBlocked}</p>}{!projection.item.source_versions_current&&<p className="text-red-700">{w.sourceBlocked}</p>}{projection.item.status!=="active"&&<p className="text-amber-800">{w.pausedHint}</p>}<p>{w.from}: {projection.from}</p><p>{w.until}: {time(projection.until)}</p><p>{w.snapshot}: {time(projection.snapshot_at)}</p><p>{w.count}: {projection.count} · {w.gap}: {projection.gap_dates_checked}</p>{projection.has_more&&<p className="text-amber-800">{w.truncated}</p>}{projection.slots.length===0&&<p>{w.noSlots}</p>}<ol className="space-y-3">{projection.slots.map(s=><li className="rounded-xl border p-3" key={s.due_at}><p>{w.local}: {s.local_date} {s.local_time} · {projection.item.time_zone}</p><p>{w.due}: {time(s.due_at)}</p><p>{w.expires}: {time(s.expires_at)}</p></li>)}</ol></article>}
  <AutomationOccurrenceMaterializer orgId={orgId} userId={userId} language={language} projection={projection} onChanged={()=>setProjection(null)} onDenied={()=>{setDenied(true);setItems([]);setPage(null);setDetail(null);setProjection(null);setError('forbidden');}}/>
  <AutomationOccurrenceBatch orgId={orgId} userId={userId} language={language} onDenied={()=>{setDenied(true);setItems([]);setPage(null);setDetail(null);setProjection(null);setError('forbidden');}}/>
  <AutomationCycles orgId={orgId} userId={userId} language={language} onDenied={()=>{setDenied(true);setItems([]);setPage(null);setDetail(null);setProjection(null);setError('forbidden');}}/>
  <AutomationPolicy orgId={orgId} userId={userId} language={language}/>
  <AutomationTrigger orgId={orgId} userId={userId} language={language}/>
  <AutomationOccurrenceHistory orgId={orgId} userId={userId} language={language} ruleId={r?.id} onDenied={()=>{setDenied(true);setItems([]);setPage(null);setDetail(null);setProjection(null);setError('forbidden');}}/>
  </>}
 </section>;
}
