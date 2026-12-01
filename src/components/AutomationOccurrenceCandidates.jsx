import React,{useEffect,useMemo,useRef,useState} from 'react';
import {automationOccurrenceCandidatesClient} from '../lib/automationOccurrenceCandidatesClient';
import {occurrenceCandidatesWords} from '../lib/automationOccurrenceCandidatesWords';
import {localReportTime} from '../lib/reportTime';
const button='rounded-xl border border-emerald-600 px-4 py-2 text-emerald-900 disabled:opacity-50';
export default function AutomationOccurrenceCandidates(props){return <Candidates key={JSON.stringify([props.orgId,props.userId])} {...props}/>;}
function Candidates({orgId,userId,language='es',transport,onDenied}){
 const w=occurrenceCandidatesWords[language]||occurrenceCandidatesWords.es,api=useMemo(()=>transport||automationOccurrenceCandidatesClient(orgId,userId),[transport,orgId,userId]);
 const active=useRef(false),lock=useRef(false),controller=useRef(null),seen=useRef(new Set());
 const [pages,setPages]=useState([]),[busy,setBusy]=useState(false),[error,setError]=useState(null),[denied,setDenied]=useState(false),[online,setOnline]=useState(navigator.onLine!==false);
 const clear=()=>{setPages([]);seen.current.clear();};
 useEffect(()=>{active.current=true;const offline=()=>{controller.current?.abort();setOnline(false);clear();setError('offline');},connected=()=>setOnline(true);window.addEventListener('offline',offline);window.addEventListener('online',connected);return()=>{active.current=false;controller.current?.abort();window.removeEventListener('offline',offline);window.removeEventListener('online',connected);};},[]);
 const last=pages.at(-1),total=pages.reduce((n,p)=>n+p.examined_count,0),disabled=busy||denied||!online,time=v=>localReportTime(v,language);
 async function load(more=false){if(lock.current)return;lock.current=true;setBusy(true);setError(null);const c=new AbortController();controller.current=c;
  try{const prior=more?pages:[],cursor=more?last?.next_cursor:null,key=JSON.stringify(cursor);if(!more)clear();else if(!last?.has_more||!cursor||seen.current.has(key)||total>=25)throw Error();
   const v=await api.list(cursor,c.signal);if(!active.current||c.signal.aborted)return;
   const ids=new Set(prior.flatMap(p=>p.rules.map(r=>r.id))),priorLast=prior.at(-1)?.rules.at(-1)?.id;
   if(more&&(v.from!==last.from||v.until!==last.until)||prior.reduce((n,p)=>n+p.examined_count,0)+v.examined_count>25||v.rules.some(r=>ids.has(r.id)||priorLast&&r.id<=priorLast)||v.has_more&&(!v.next_cursor||JSON.stringify(v.next_cursor)===key))throw Error();
   if(more)seen.current.add(key);setPages([...prior,v]);
  }catch(e){if(active.current&&e.name!=='AbortError'){if(e.status===401||e.status===403||['forbidden','authentication_required','manager_required'].includes(e.message)){clear();setDenied(true);setError('forbidden');onDenied?.();}else setError(e.message==='offline'?'offline':e.message==='invalid_request'?'invalid':e.message==='candidates_not_ready'?'notReady':'error');}}
  finally{lock.current=false;if(active.current)setBusy(false);}
 }
 return <section aria-label={w.title} className="space-y-3 rounded-xl border border-emerald-200 p-4"><h3 className="font-semibold">{w.title}</h3><p>{w.intro}</p><p className="text-sm">{w.notice}</p>{busy&&<p role="status">{w.busy}</p>}{error&&<p role="alert" className="text-red-700">{w[error]||w.error}</p>}
 {!denied&&<><button className={button} disabled={disabled} onClick={()=>load()}>{pages.length?w.refresh:w.load}</button>
 {pages.map((p,n)=><article aria-label={w.page+' '+(n+1)} key={n} className="space-y-3 rounded-xl border p-3"><h4 className="font-semibold">{w.page} {n+1}</h4><p>{w.queried}: {time(p.snapshot_at)}</p><p>{w.from}: {time(p.from)}</p><p>{w.until}: {time(p.until)}</p><p>{w.examined}: {p.examined_count} · {w.count}: {p.candidate_count}</p>
 {p.rules.length===0?<p>{w.none}</p>:<><details open={p.rules.some(r=>!r.eligible)}><summary>{w.rules}</summary><ul className="space-y-3">{p.rules.map(r=><li key={r.id} className="min-w-0 rounded-xl border p-3"><p className="break-all">{w.rule}: {r.id} · {w.version}: {r.version}</p>{r.eligible?<p>{w.eligible}</p>:<>{!r.creator_active&&<p className="text-red-700">{w.creatorBlocked}</p>}{!r.source_versions_current&&<p className="text-red-700">{w.sourceBlocked}</p>}</>}<p>{w.resolved}: {r.resolved_count??w.notResolved} · {w.excluded}: {r.already_materialized_count}</p></li>)}</ul></details>{p.items.length===0&&<p>{w.empty}</p>}</>}
 <ol className="grid gap-3 md:grid-cols-2">{p.items.map(i=><li key={i.recurrence_id+':'+i.local_date} className="min-w-0 space-y-2 rounded-xl border p-3"><p className="break-all">{w.rule}: {i.recurrence_id} · {w.version}: {i.recurrence_version}</p><p>{w.local}: {i.local_date} {i.local_time} · {i.time_zone}</p><p>{w.due}: {time(i.due_at)}</p><p>{w.expires}: {time(i.expires_at)}</p></li>)}</ol></article>)}
 {last?.has_more&&(total>=25?<p>{w.cap}</p>:<button className={button} disabled={disabled} onClick={()=>load(true)}>{w.more}</button>)}
 </>}
 </section>;
}
