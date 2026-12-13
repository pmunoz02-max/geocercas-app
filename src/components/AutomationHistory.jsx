import AutomationTemplateOrigin from './AutomationTemplateOrigin';
import React,{useEffect,useMemo,useRef,useState} from 'react';
import {automationHistoryClient} from '../lib/automationHistoryClient';
import {automationHistoryWords} from '../lib/automationHistoryWords';
import AutomationRun from './AutomationRun';
import AutomationCancel from './AutomationCancel';
import {localReportTime,localTimeZone} from '../lib/reportTime';
const button='rounded-xl border border-emerald-600 px-4 py-2 text-emerald-900 disabled:opacity-50';
export default function AutomationHistory(props){return <History key={props.orgId+':'+props.userId} {...props}/>;}
function History({orgId,userId,language='es',transport,onDeliveryArtifact}){
 const api=useMemo(()=>transport||automationHistoryClient(orgId,userId),[transport,orgId,userId]),w=automationHistoryWords[language]||automationHistoryWords.es;
 const [items,setItems]=useState([]),[loaded,setLoaded]=useState(false),[page,setPage]=useState({}),[busy,setBusy]=useState(false),[error,setError]=useState(null),[selected,setSelected]=useState(null),[downloaded,setDownloaded]=useState(null);
 const active=useRef(false),pending=useRef(false),controller=useRef(null),cursors=useRef(new Set());
 useEffect(()=>{active.current=true;const offline=()=>{controller.current?.abort();setSelected(null);setDownloaded(null);setError('offline');};window.addEventListener('offline',offline);return()=>{active.current=false;controller.current?.abort();window.removeEventListener('offline',offline);};},[]);
 async function perform(fn){if(pending.current)return;pending.current=true;setBusy(true);setError(null);const abort=new AbortController();controller.current=abort;
  try{await fn(abort.signal);}catch(e){if(active.current&&e.name!=='AbortError'){setSelected(null);setDownloaded(null);setError(e.message);if(['forbidden','authentication_required'].includes(e.message)){setItems([]);setLoaded(false);setPage({});cursors.current.clear();}}}finally{pending.current=false;if(active.current)setBusy(false);}
 }
 function load(more=false){perform(async signal=>{
  setSelected(null);setDownloaded(null);if(!more){setItems([]);setLoaded(false);setPage({});cursors.current.clear();}
  if(more&&(!page.cursor||items.length>=1000||cursors.current.has(page.cursor)))throw Error('invalid_response');
  const value=await api.list(more?page:{},signal);if(!active.current||signal.aborted)return;
  const previous=more?items:[],ids=new Set(previous.map(x=>x.id)),ops=new Set(previous.map(x=>x.operation_id));
  if(previous.length+value.items.length>1000||value.items.some(x=>ids.has(x.id)||ops.has(x.operation_id)))throw Error('invalid_response');
  if(more)cursors.current.add(page.cursor);setItems([...previous,...value.items]);setLoaded(true);setPage({cursor:value.next_cursor,snapshot:value.snapshot_at,after:value.items.at(-1)||null});
 });}
 function detail(item){perform(async signal=>{setSelected(null);setDownloaded(null);const value=await api.detail(item.id,signal);const manifest=value.execution?.state==='succeeded'?await api.manifest(item.id,item.format,signal):null;if(active.current&&!signal.aborted)setSelected({item,value,manifest});});}
 function download(){if(!selected?.manifest)return;const current=selected;perform(async signal=>{
  setDownloaded(null);const manifest=await api.manifest(current.item.id,current.item.format,signal),verified=await api.download(current.item.id,manifest,signal);if(!active.current||signal.aborted)return;
  const url=URL.createObjectURL(new Blob([verified.bytes],{type:manifest.format==='csv'?'text/csv':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})),a=document.createElement('a');a.href=url;a.download='geofield-'+current.item.id+'.'+manifest.format;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);setDownloaded({id:current.item.id,sha256:verified.sha256});
 });}
 const time=v=>localReportTime(v,language),execution=selected?.value.execution;
 return <section className="mx-auto my-6 max-w-7xl space-y-4 rounded-2xl border border-emerald-100 bg-white p-4 text-slate-900 sm:p-6" aria-label={w.title}>
  <header><h2 className="text-xl font-bold">{w.title}</h2><p className="text-slate-600">{w.intro}</p></header>
  <button className={button} disabled={busy} onClick={()=>load()}>{loaded?w.refresh:w.load}</button><p className="text-sm text-slate-600">{w.zone}: {localTimeZone()}</p>
  {busy&&<p role="status">{w.loading}</p>}{error&&<p role="alert" className="text-red-700">{w[error]||w.error}</p>}
  {loaded&&<><p>{w.loaded}: {items.length}</p>{items.length===0&&<p>{w.empty}</p>}<div className="grid gap-3 md:grid-cols-2">{items.map(item=><article className="space-y-2 rounded-xl border p-3" key={item.id}><h3 className="font-semibold">{item.format.toUpperCase()} · {time(item.requested_at)}</h3><p>{w.orders}: {item.order_count} · {w.group}: {w[item.group_by]}</p><p className="break-all text-xs text-slate-500">{w.id}: {item.id}</p><button className={button} disabled={busy} onClick={()=>detail(item)}>{w.details}</button></article>)}</div>{page.cursor&&<><p className="text-sm text-slate-600">{items.length>=1000?w.limit:w.partial}</p><button className={button} disabled={busy||items.length>=1000} onClick={()=>load(true)}>{w.more}</button></>}</>}
  {selected&&<article className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4" aria-label={w.details}>
   <h3 className="font-semibold">{selected.item.format.toUpperCase()} · {w[execution?.state||'unstarted']}</h3><p className="break-all text-sm">{w.id}: {selected.item.id}</p><button className={button} disabled={busy} onClick={()=>detail(selected.item)}>{w.update}</button>
   {execution&&<><p>{w.attempts}: {execution.attempts} / {execution.max_attempts}</p>{execution.lease_until&&<p>{w.lease}: {time(execution.lease_until)}</p>}{execution.next_attempt_at&&<p>{w.retryAt}: {time(execution.next_attempt_at)}</p>}</>}
   <AutomationTemplateOrigin orgId={orgId} userId={userId} jobId={selected.item.id} language={language}/>
   <AutomationRun orgId={orgId} userId={userId} jobId={selected.item.id} format={selected.item.format} language={language} execution={execution} onCompleted={()=>detail(selected.item)} onDenied={()=>{setSelected(null);setDownloaded(null);setItems([]);setLoaded(false);setPage({});cursors.current.clear();setError('forbidden');}}/>
   <AutomationCancel orgId={orgId} userId={userId} jobId={selected.item.id} format={selected.item.format} language={language} execution={execution} onCompleted={()=>detail(selected.item)} onDenied={()=>{setSelected(null);setDownloaded(null);setItems([]);setLoaded(false);setPage({});cursors.current.clear();setError('forbidden');}}/>
   {selected.manifest&&<>{onDeliveryArtifact&&<button className={button} disabled={busy} onClick={()=>onDeliveryArtifact({job_id:selected.item.id,manifest:selected.manifest})}>{language==='fr'?'Attribuer en interne':language==='en'?'Assign internally':'Asignar internamente'}</button>}<p>{selected.manifest.byte_size} {w.bytes} · {time(selected.manifest.verified_at)}</p><p className="break-all text-xs">SHA-256: {selected.manifest.sha256}</p><button className={button} disabled={busy} onClick={download}>{w.download} {selected.item.format.toUpperCase()}</button></>}
   {downloaded?.id===selected.item.id&&<p className="break-all text-emerald-800" role="status">{w.verified}: {downloaded.sha256}</p>}
   {selected.value.latest_events.length>0&&<details><summary>{w.actions}</summary><ol className="mt-2 space-y-1">{selected.value.latest_events.map(e=><li key={e.operation_id}>{w[e.action]} · {time(e.recorded_at)}</li>)}</ol>{selected.value.history_truncated&&<p>{w.truncated}</p>}</details>}
  </article>}
 </section>;
}
