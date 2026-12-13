import React,{useEffect,useMemo,useRef,useState} from 'react';
import {templateOriginClient} from '../lib/templateOriginClient';
import {templateOriginWords} from '../lib/templateOriginWords';
import {productivityWords} from '../lib/productivityWords';
import {localReportTime} from '../lib/reportTime';
export default function AutomationTemplateOrigin(props){return <Origin key={[props.orgId,props.userId,props.jobId].join('|')} {...props}/>;}
function Origin({orgId,userId,jobId,language='es',transport}){
 const api=useMemo(()=>transport||templateOriginClient(orgId,userId),[orgId,userId,transport]),w=templateOriginWords[language]||templateOriginWords.es;
 const [value,setValue]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState(null),active=useRef(false),lock=useRef(false),controller=useRef(null);
 useEffect(()=>{active.current=true;const offline=()=>{controller.current?.abort();setValue(null);setBusy(false);setError('offline');};window.addEventListener('offline',offline);return()=>{active.current=false;controller.current?.abort();window.removeEventListener('offline',offline);};},[]);
 async function read(){if(lock.current)return;lock.current=true;setBusy(true);setError(null);setValue(null);const c=new AbortController();controller.current=c;try{const v=await api(jobId,c.signal);if(active.current&&!c.signal.aborted)setValue(v);}catch(e){if(active.current&&!c.signal.aborted)setError(w[e.message]?e.message:'error');}finally{lock.current=false;if(active.current&&!c.signal.aborted)setBusy(false);}}
 const r=value?.receipt,v=r?.template_version,p=r?.request_receipt.job.request;
 return <section aria-label={w.title} className="min-w-0 space-y-3 rounded-xl border border-emerald-200 p-3"><h4 className="font-semibold">{w.title}</h4><p>{w.help}</p><button className="rounded-xl border px-4 py-2 disabled:opacity-50" disabled={busy} onClick={read}>{w.load}</button>
 {value&&r===null&&<p role="status">{w.none}</p>}{r&&<div role="status" className="space-y-2"><p className="break-words font-semibold">{v.name} · {w.version}: {r.origin.template_version}</p><p>{w.received}: {localReportTime(r.request_receipt.job.requested_at,language)}</p><p>{w.orders}: {p.orders.length} · {(productivityWords[language]||productivityWords.es)[p.group_by]} · {p.format.toUpperCase()} · {p.language.toUpperCase()} · {p.time_zone}</p><p>{w.period}: {p.from?`${localReportTime(p.from,language)} — ${localReportTime(p.to,language)}`:w.all}</p><details><summary>{w.details}</summary><p className="break-all">{v.template_id} · v{r.origin.template_version} · {v.id}</p><p className="break-all">{w.author}: {v.actor_id}</p><p className="break-all">{w.requester}: {r.actor_id}</p><p className="break-all">{w.definitionHash} (SHA256): {r.origin.definition_sha256}</p><p className="break-all">{w.requestHash} (SHA256): {r.origin.request_sha256}</p><p className="break-all">{w.bindingHash} (SHA256): {r.origin.binding_sha256}</p></details></div>}
 {error&&<p role="alert" className="rounded-lg bg-red-50 p-3 text-red-700">{w[error]||w.error}</p>}</section>;
}
