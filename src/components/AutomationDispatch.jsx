import React,{useEffect,useMemo,useRef,useState} from 'react';
import {automationDispatchClient,batchPlan,batchStorageKey,readBatchPlan,saveBatchPlan,clearBatchPlan} from '../lib/automationDispatchClient';
import {dispatchWords} from '../lib/automationDispatchWords';
import {localReportTime,localTimeZone} from '../lib/reportTime';
const button='rounded-xl border border-emerald-600 px-4 py-2 text-emerald-900 disabled:opacity-50';
export default function AutomationDispatch(props){return <Dispatch key={JSON.stringify([props.orgId,props.userId])} {...props}/>;}
function Dispatch({orgId,userId,language='es',transport}){
 const w=dispatchWords[language]||dispatchWords.es,api=useMemo(()=>transport||automationDispatchClient(orgId,userId),[transport,orgId,userId]),key=batchStorageKey(orgId,userId);
 const active=useRef(false),lock=useRef(false),controller=useRef(null);
 const [candidates,setCandidates]=useState(null),[selected,setSelected]=useState([]),[review,setReview]=useState(null),[pending,setPending]=useState(null),[results,setResults]=useState(null),[recovered,setRecovered]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState(null),[denied,setDenied]=useState(false),[broken,setBroken]=useState(false),[online,setOnline]=useState(navigator.onLine!==false);
 const read=()=>readBatchPlan(orgId,userId);
 function reloadSaved(){try{setPending(read());setReview(null);setResults(null);setRecovered(null);setSelected([]);setBroken(false);}catch{setBroken(true);setError('storage');}}
 useEffect(()=>{active.current=true;reloadSaved();const offline=()=>{controller.current?.abort();setOnline(false);setCandidates(null);setResults(null);setRecovered(null);setReview(null);setError('offline');},connected=()=>setOnline(true),storage=e=>{if(e.key===key&&!lock.current)reloadSaved();};
  window.addEventListener('offline',offline);window.addEventListener('online',connected);window.addEventListener('storage',storage);
  return()=>{active.current=false;controller.current?.abort();window.removeEventListener('offline',offline);window.removeEventListener('online',connected);window.removeEventListener('storage',storage);};
 },[key]);
 const live=signal=>active.current&&!signal.aborted;
 const stored=(plan,remove=false)=>remove?clearBatchPlan(plan):saveBatchPlan(plan);
 async function perform(fn){if(lock.current)return;lock.current=true;setBusy(true);setError(null);const c=new AbortController();controller.current=c;
  try{await fn(c.signal);}catch(e){if(active.current&&e.name!=='AbortError'){
   if(e.status===401||e.status===403||['forbidden','authentication_required','manager_required'].includes(e.message)){setDenied(true);setCandidates(null);setSelected([]);setReview(null);setResults(null);setRecovered(null);setError('forbidden');}
   else if(e.message==='storage_conflict'){reloadSaved();setError('storage_conflict');}
   else setError(['storage','offline','dispatch_not_ready'].includes(e.message)?e.message:'error');
  }}finally{lock.current=false;if(active.current)setBusy(false);}
 }
 function load(){perform(async signal=>{setCandidates(null);setSelected([]);setReview(null);const v=await api.candidates(signal);if(live(signal))setCandidates(v);});}
 function toggle(id){setReview(null);setSelected(old=>old.includes(id)?old.filter(x=>x!==id):[...old,id]);}
 function prepare(){try{const items=candidates.items.filter(s=>selected.includes(s.id)&&s.scheduled_actor_active&&s.source_versions_current).map(s=>({schedule_id:s.id,operation_id:crypto.randomUUID(),expected_version:s.version}));const p=batchPlan({schema_version:1,org_id:orgId,user_id:userId,items},orgId,userId);setReview(p);setError(null);}catch{setError('error');}}
 async function send(plan,signal){const v=await api.dispatch(plan,signal);if(live(signal)){setResults(v.results);setRecovered(null);setReview(null);}}
 function confirm(){perform(async signal=>{if(pending||!review)throw Error('storage');await stored(review);if(!live(signal))return;setPending(review);setResults(null);setRecovered(null);await send(review,signal);});}
 function retry(){perform(async signal=>{await stored(pending);if(!live(signal))return;await send(pending,signal);});}
 function recover(){perform(async signal=>{const v=await api.recover(pending,signal);if(live(signal)){setRecovered(v);setResults(null);}});}
 const done=!!pending&&(results?results.every(r=>['confirmed','rejected'].includes(r.outcome)):recovered?recovered.every(r=>!!r.receipt):false);
 function finish(){perform(async signal=>{if(!done)throw Error('storage');await stored(pending,true);if(live(signal)){setPending(null);setResults(null);setRecovered(null);setCandidates(null);setSelected([]);setReview(null);}});}
 const time=v=>localReportTime(v,language),disabled=busy||denied||!online,blocked=disabled||broken||!!pending;
 return <section className="mx-auto my-6 max-w-7xl space-y-4 rounded-2xl border border-emerald-100 bg-white p-4 text-slate-900 sm:p-6" aria-label={w.title}>
  <header><h2 className="text-xl font-bold">{w.title}</h2><p className="text-slate-600">{w.intro}</p></header><p className="text-sm">{w.zone}: {localTimeZone()}</p><p className="text-sm text-slate-600">{w.retention}</p>
  {busy&&<p role="status">{w.busy}</p>}{error&&<p role="alert" className="text-red-700">{w[error]||w.error}</p>}
  {!denied&&<>
   {pending&&<article className="space-y-3 rounded-xl border border-amber-300 bg-amber-50 p-4"><p>{done?w.saved:w.pending}</p><p>{w.notice}</p><div className="flex flex-wrap gap-3"><button className={button} disabled={disabled} onClick={recover}>{w.recover}</button><button className={button} disabled={disabled||done||broken} onClick={retry}>{w.retry}</button>{done&&<button className={button} disabled={disabled} onClick={finish}>{w.finish}</button>}</div>
    <ol className="space-y-3">{pending.items.map(item=>{const r=results?.find(v=>v.item.operation_id===item.operation_id),found=recovered?.find(v=>v.item.operation_id===item.operation_id),receipt=r?.receipt||found?.receipt;
     return <li key={item.operation_id} className="min-w-0 rounded-xl border bg-white p-3"><p className="break-all font-semibold">{item.schedule_id}</p><p className="break-all text-xs">{w.operation}: {item.operation_id} · {w.version}: {item.expected_version}</p><p className={r?.outcome==='rejected'||r?.outcome==='uncertain'?'text-red-700':'text-emerald-900'}>{r?w[r.outcome]:receipt?w.recovered:w.noReceipt}</p>{r?.error&&<p className="text-red-700">{w[r.error.code]||w.error}</p>}{receipt&&<><p className="break-all">{w.job}: {receipt.schedule.dispatched_job_id}</p><p>{time(receipt.schedule.updated_at)}</p></>}</li>;
    })}</ol>
   </article>}
   <button className={button} disabled={disabled} onClick={load}>{candidates?w.refresh:w.load}</button>
   {candidates&&<><p>{w.snapshot}: {time(candidates.snapshot_at)}</p><p>{w.dueCount}: {candidates.due_count} · {w.expiredCount}: {candidates.expired_count}</p>{candidates.next_due_at&&<p>{w.next}: {time(candidates.next_due_at)}</p>}{candidates.has_more&&<p className="text-amber-800">{w.more}</p>}{candidates.items.length===0&&<p>{w.empty}</p>}
    <div className="grid gap-3 md:grid-cols-2">{candidates.items.map(s=><article className="min-w-0 space-y-2 rounded-xl border p-3" key={s.id}><label className="flex items-start gap-3"><input type="checkbox" disabled={blocked||!s.scheduled_actor_active||!s.source_versions_current} checked={selected.includes(s.id)} onChange={()=>toggle(s.id)} aria-label={w.select+' '+s.id}/><span className="break-all font-semibold">{s.format.toUpperCase()} · {s.id}</span></label><p>{w.due}: {time(s.due_at)}</p><p>{w.expires}: {time(s.expires_at)}</p>{!s.scheduled_actor_active&&<p className="text-red-700">{w.blockedActor}</p>}{!s.source_versions_current&&<p className="text-red-700">{w.blockedSource}</p>}</article>)}</div>
    <button className={button} disabled={blocked||selected.length===0} onClick={prepare}>{w.prepare} ({selected.length})</button>
   </>}
   {review&&!pending&&<article aria-label={w.review} className="space-y-3 rounded-xl border border-amber-300 p-4"><h3 className="font-semibold">{w.review} · {review.items.length}</h3><p>{w.notice}</p><ol className="space-y-2">{review.items.map(item=>{const s=candidates.items.find(v=>v.id===item.schedule_id);return <li key={item.operation_id}><p className="break-all">{item.schedule_id}</p><p>{w.due}: {time(s.due_at)} · {w.expires}: {time(s.expires_at)}</p><p className="break-all text-xs">{w.operation}: {item.operation_id} · {w.version}: {item.expected_version}</p></li>;})}</ol><div className="flex flex-wrap gap-3"><button className={button} disabled={blocked} onClick={confirm}>{w.confirm}</button><button disabled={busy} onClick={()=>setReview(null)}>{w.back}</button></div></article>}
  </>}
 </section>;
}
