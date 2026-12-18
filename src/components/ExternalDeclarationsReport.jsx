import React,{useEffect,useMemo,useRef,useState} from 'react';
import {externalCsvImportClient} from '../lib/externalCsvImportClient';
import {collectExternalDeclarations,externalDeclarationFilters,externalDeclarationPeriod,downloadExternalDeclarations} from '../lib/externalDeclarationsReport';
import {externalDeclarationsWords} from '../lib/externalDeclarationsWords';
import {localReportTime,localTimeZone} from '../lib/reportTime';
const defaults=()=>({source:'',order:'',period:false,from:'',to:''});
export default function ExternalDeclarationsReport(props){return props.orgId&&props.userId?<Report key={props.orgId+':'+props.userId} {...props}/>:null;}
function Report({orgId,userId,language='es',transport,download=downloadExternalDeclarations}){
 const w=externalDeclarationsWords[language]||externalDeclarationsWords.es,api=useMemo(()=>transport||externalCsvImportClient(orgId,userId),[transport,orgId,userId]);
 const [open,setOpen]=useState(false),[form,setForm]=useState(defaults),[value,setValue]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[page,setPage]=useState(0),[offline,setOffline]=useState(navigator.onLine===false);
 const task=useRef(null),alive=useRef(true);
 function clear(){task.current?.abort();task.current=null;setValue(null);setBusy(false);setError('');setPage(0);}
 useEffect(()=>{alive.current=true;const off=()=>{setOffline(true);clear();},on=()=>setOffline(false);window.addEventListener('offline',off);window.addEventListener('online',on);return()=>{alive.current=false;task.current?.abort();window.removeEventListener('offline',off);window.removeEventListener('online',on);};},[]);
 useEffect(()=>{clear();},[api]);
 function change(key,v){clear();setForm(old=>({...old,[key]:v}));}
 async function load(e){e.preventDefault();if(task.current||offline)return;let filters;
  try{filters=externalDeclarationFilters({source:form.source.trim()||null,order_id:form.order.trim()||null,...(form.period?externalDeclarationPeriod(form.from,form.to):{from:null,to:null})});}catch{setError(w.invalid_filters);return;}
  const c=new AbortController();task.current=c;setBusy(true);setError('');setValue(null);setPage(0);
  try{const v=await collectExternalDeclarations(api,orgId,userId,filters,c.signal);if(alive.current&&task.current===c&&!c.signal.aborted)setValue(v);}
  catch(e){if(alive.current&&task.current===c&&!c.signal.aborted)setError([401,403].includes(e.status)?w.denied:w[e.message]||w.error);}
  finally{if(alive.current&&task.current===c){task.current=null;setBusy(false);}c.abort();}
 }
 const input='w-full min-w-0 rounded-lg border p-2',button='rounded-lg border border-emerald-600 px-4 py-2 disabled:opacity-50';
 return <section className="mx-auto my-6 max-w-7xl rounded-xl border bg-white p-4"><details open={open} onToggle={e=>{if(!e.currentTarget.open)clear();setOpen(e.currentTarget.open);}}><summary className="cursor-pointer font-semibold">{w.title}</summary>{open&&<div className="space-y-4 pt-4"><p>{w.intro}</p><p className="text-sm">{w.scope}</p><p className="text-sm">{w.zone}: {localTimeZone()}</p>
  <form className="space-y-3" onSubmit={load} noValidate><div className="grid gap-3 sm:grid-cols-2"><label>{w.source}<input className={input} value={form.source} maxLength={40} onChange={e=>change('source',e.target.value)}/></label><label>{w.order}<input className={input} value={form.order} maxLength={36} onChange={e=>change('order',e.target.value)}/></label></div><label className="flex gap-2"><input type="checkbox" checked={form.period} onChange={e=>change('period',e.target.checked)}/>{w.period}</label>{form.period&&<div className="grid gap-3 sm:grid-cols-2">{[['from',w.from],['to',w.to]].map(([k,label])=><label key={k}>{label}<input className={input} type="datetime-local" value={form[k]} onChange={e=>change(k,e.target.value)}/></label>)}</div>}
  <div className="flex flex-wrap gap-3"><button className={button} disabled={busy||offline}>{w.load}</button><button type="button" className={button} onClick={()=>{clear();setForm(defaults());}}>{w.clear}</button>{busy&&<button type="button" onClick={clear}>{w.cancel}</button>}</div></form>
  {offline&&<p role="status">{w.offline}</p>}{busy&&<p role="status">{w.busy}</p>}{error&&<p role="alert" className="text-red-700">{error}</p>}
  {value&&<><p>{w.records}: {value.records.length} · {w.batches}: {value.batches}</p>{value.latest_receipt&&<p>{w.latest}: {localReportTime(value.latest_receipt,language)}</p>}{!value.records.length?<p>{w.empty}</p>:<><h3 className="font-semibold">{w.totals}</h3><div className="max-h-96 overflow-auto"><table className="w-full text-sm"><thead><tr>{[w.source,w.order,w.version,w.unit,w.precision,w.quantity].map((text,i)=><th scope="col" className="p-2 text-left" key={i}>{text}</th>)}</tr></thead><tbody>{value.totals.map((r,i)=><tr className="border-t" key={i}>{[r.source_code,r.order_id,r.order_version,r.unit_id,r.decimal_places,r.quantity].map((text,j)=><td className="break-all p-2" key={j}>{text}</td>)}</tr>)}</tbody></table></div>
   <button type="button" className={button} onClick={()=>{try{download(value,orgId,userId,language);}catch{setError(w.error);}}}>{w.csv}</button>
   <div className="overflow-auto"><table className="w-full text-sm"><thead><tr>{[w.external,w.source,w.order,w.unit,w.quantity,w.captured,w.received].map((text,i)=><th scope="col" className="p-2 text-left" key={i}>{text}</th>)}</tr></thead><tbody>{value.records.slice(page*25,page*25+25).map(r=><tr className="border-t" key={r.id}>{[r.external_id,r.source_code,r.order_id,r.unit_id,r.quantity,localReportTime(r.captured_at,language),localReportTime(r.received_at,language)].map((text,i)=><td className="break-all p-2" key={i}>{text}</td>)}</tr>)}</tbody></table></div><nav className="flex flex-wrap gap-3"><button type="button" disabled={page===0} onClick={()=>setPage(p=>p-1)}>{w.previous}</button><span>{w.page} {page+1} / {Math.ceil(value.records.length/25)}</span><button type="button" disabled={(page+1)*25>=value.records.length} onClick={()=>setPage(p=>p+1)}>{w.next}</button></nav>
  </>}</>}
 </div>}</details></section>;
}
