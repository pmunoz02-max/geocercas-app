import ProductivityComparison from './ProductivityComparison';
import ProductivitySharedTemplates from './ProductivitySharedTemplates';
import ProductivityPresets from './ProductivityPresets';
import React,{useEffect,useMemo,useRef,useState} from 'react';
import {useTranslation} from 'react-i18next';
import {productivityClient,productivityFilters,exactQuantity,validateProductivity} from '../lib/productivityClient';
import {productivityWords} from '../lib/productivityWords';
import {localReportTime,localTimeZone} from '../lib/reportTime';
import ProductivityExports from './ProductivityExports';
import {productivityLabel} from '../lib/productivityExport';
const input='w-full min-w-0 rounded-xl border border-slate-300 bg-white p-3 text-slate-900',button='rounded-xl bg-emerald-700 px-4 py-3 text-white disabled:opacity-50';
const metrics=['declared','approved','pending_review','rejected','unapproved_after_review'];
export default function ProductivityPanel(props){return <Panel key={JSON.stringify([props.orgId,props.userId])} {...props}/>;}
function Panel({orgId,userId,transport}){
 const {i18n}=useTranslation(),language=i18n.language?.slice(0,2)||'es',w=productivityWords[language]||productivityWords.es;
 const api=useMemo(()=>transport||productivityClient(orgId,userId),[transport,orgId,userId]);
 const [setup,setSetup]=useState(null),[selected,setSelected]=useState([]),[group,setGroup]=useState('order'),[period,setPeriod]=useState(false),[from,setFrom]=useState(''),[to,setTo]=useState(''),[result,setResult]=useState(null),[error,setError]=useState(null),[busy,setBusy]=useState(true),[reload,setReload]=useState(0);
 const alive=useRef(false),generation=useRef(0),controller=useRef(null);
 const [sharedLoad,setSharedLoad]=useState(null);
 const [templateInvalidation,setTemplateInvalidation]=useState(0);
 useEffect(()=>{alive.current=true;const gen=++generation.current,abort=new AbortController();controller.current?.abort();controller.current=abort;setSetup(null);setSelected([]);setResult(null);setError(null);setBusy(true);
  api.setup(abort.signal).then(v=>{if(!alive.current||gen!==generation.current)return;if(!Array.isArray(v.orders)||!Array.isArray(v.people)||!Array.isArray(v.activities)||v.orders.some(o=>o.org_id!==orgId))throw Error('incomplete_list');setSetup(v);}).catch(e=>{if(alive.current&&gen===generation.current&&e.name!=='AbortError')setError(e.message);}).finally(()=>{if(alive.current&&gen===generation.current)setBusy(false);});
  const offline=()=>{generation.current++;controller.current?.abort();setResult(null);setBusy(false);setError('offline');};window.addEventListener('offline',offline);
  return()=>{alive.current=false;generation.current++;controller.current?.abort();window.removeEventListener('offline',offline);};
 },[api,orgId,userId,reload]);
 function change(fn){generation.current++;controller.current?.abort();setResult(null);setError(null);setBusy(false);fn();}
 async function query(e){e.preventDefault();if(busy||!setup)return;setResult(null);setError(null);let q;try{q=productivityFilters({selected,group,period,from,to});}catch{setError('invalid_request');return;}
  const gen=++generation.current,abort=new AbortController();controller.current?.abort();controller.current=abort;setBusy(true);
  try{const value=await api.report(q,abort.signal);if(alive.current&&gen===generation.current)setResult(validateProductivity(value,orgId,userId,q));}catch(e){if(alive.current&&gen===generation.current&&e.name!=='AbortError')setError(e.message);}finally{if(alive.current&&gen===generation.current)setBusy(false);}
 }
 function label(row){return productivityLabel(row,group,setup,w);}
 const fmt=n=>exactQuantity(n,language),targets=result?.group_by==='order'&&!result?.period.from;
 return <section className="mx-auto my-6 min-w-0 max-w-7xl space-y-5 rounded-2xl border border-emerald-100 bg-white p-4 text-slate-900 sm:p-6">
  <header><h1 className="text-2xl font-bold">{w.title}</h1><p className="text-slate-600">{w.intro}</p></header>
  <button type="button" className="rounded-xl border px-4 py-2" disabled={busy} onClick={()=>setReload(n=>n+1)}>{w.refresh}</button>
  <ProductivityPresets orgId={orgId} userId={userId} orders={setup?.orders} language={language} getQuery={()=>productivityFilters({selected,group,period,from,to})} onInvalidate={()=>change(()=>setTemplateInvalidation(n=>n+1))} onApply={value=>change(()=>{setSelected(value.selected);setGroup(value.group);setPeriod(value.period);setFrom(value.from);setTo(value.to);setSharedLoad(null);})}/>
  <ProductivitySharedTemplates orgId={orgId} userId={userId} orders={setup?.orders} language={language} getQuery={()=>productivityFilters({selected,group,period,from,to})} filterStamp={JSON.stringify([selected,group,period,from,to])} onInvalidate={()=>change(()=>setTemplateInvalidation(n=>n+1))} onApply={value=>change(()=>{setSelected(value.selected);setGroup(value.group);setPeriod(value.period);setFrom(value.from);setTo(value.to);setSharedLoad({...value,nonce:crypto.randomUUID()});})}/>
  <form onSubmit={query} noValidate className="space-y-4">
   <fieldset disabled={!setup} className="min-w-0 rounded-xl border p-3"><legend className="font-semibold">{w.orders}</legend><p className="mb-2 text-sm">{w.choose} {w.selection}: {selected.length} / 50</p><div className="max-h-64 space-y-2 overflow-y-auto">{setup?.orders.map(o=><label className="flex items-start gap-3 rounded-lg border p-3" key={o.id}><input className="mt-1" type="checkbox" checked={selected.includes(o.id)} disabled={!selected.includes(o.id)&&selected.length>=50} onChange={e=>change(()=>setSelected(old=>e.target.checked?[...old,o.id]:old.filter(id=>id!==o.id)))}/><span className="min-w-0 break-words">{o.title}<span className="block break-all text-xs text-slate-500">{o.id}</span></span></label>)}</div>{setup?.orders.length===0&&<p>{w.noOrders}</p>}<button type="button" className="mt-2 underline" onClick={()=>change(()=>setSelected([]))}>{w.clear}</button></fieldset>
   <label className="block max-w-md">{w.group}<select className={input} disabled={!setup} value={group} onChange={e=>change(()=>setGroup(e.target.value))}>{['order','person','crew','activity','geofence'].map(g=><option key={g} value={g}>{w[g]}</option>)}</select></label>
   <label className="flex items-start gap-2"><input type="checkbox" checked={period} disabled={!setup} onChange={e=>change(()=>setPeriod(e.target.checked))}/><span>{w.period}</span></label>
   <p className="text-sm text-slate-600">{w.zone}: {localTimeZone()}</p>
   {period&&<div className="grid gap-3 sm:grid-cols-2">{[['from',from,setFrom],['to',to,setTo]].map(([k,v,set])=><label className="min-w-0" key={k}>{w[k]}<input type="datetime-local" step="1" className={input} value={v} onInput={e=>change(()=>set(e.target.value))} onChange={e=>change(()=>set(e.target.value))}/></label>)}</div>}
   <button className={button} disabled={busy||!setup}>{busy?w.loading:w.apply}</button>
  </form>
  <ProductivityComparison key={sharedLoad?.nonce||'default'} invalidation={templateInvalidation} initialDates={sharedLoad?.kind==='comparison'?sharedLoad.dates:null} api={api} orgId={orgId} userId={userId} selected={selected} group={group} setup={setup} language={language}/>
  {error&&<p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-red-700">{typeof w[error]==='string'?w[error]:w.error}</p>}
  <p className="text-sm text-slate-600">{w.limits}</p>
  {result&&<div className="space-y-4" aria-live="polite"><p>{w.scope}: <strong>{result.order_count}</strong><br/>{w.generated}: {localReportTime(result.generated_at,language)}</p>{result.period.from&&<p>{w.from}: {localReportTime(result.period.from,language)}<br/>{w.to}: {localReportTime(result.period.to,language)}</p>}
   {result.rows.length===0?<p role="status" className="rounded-xl border p-3">{w.empty}</p>:<div className="overflow-x-auto rounded-xl border" role="region" aria-label={w.title} tabIndex={0}><table className="w-full text-left text-sm"><caption className="sr-only">{w.title} · {w[group]}</caption><thead className="bg-emerald-50"><tr>{[w[group],w.unit,...metrics.map(k=>w[k]),...(targets?[w.target,w.completion]:[]),w.entries].map((v,i)=><th className="p-3 align-top" key={i} scope="col">{v}</th>)}</tr></thead><tbody>{result.rows.map(r=><tr className="border-t" key={JSON.stringify([r.unit_id,r.dimension_id])}><th scope="row" className="min-w-44 p-3 font-medium">{label(r)}{r.dimension_id&&<span className="mt-1 block break-all text-xs font-normal text-slate-500">{r.dimension_id}</span>}</th><td className="min-w-36 p-3">{r.unit_symbol}<span className="block break-all text-xs text-slate-500">{w.unitId}: {r.unit_id}</span></td>{metrics.map(k=><td className="whitespace-nowrap p-3 tabular-nums" key={k}>{fmt(r[k])}</td>)}{targets&&<><td className="whitespace-nowrap p-3">{fmt(r.target_quantity)}</td><td className="whitespace-nowrap p-3">{fmt(r.approved_completion_percent)}{r.approved_completion_percent!==null?'%':''}</td></>}<td className="p-3">{r.entry_count}</td></tr>)}</tbody></table></div>}
   <ProductivityExports key={JSON.stringify([result.generated_at,language])} result={result} orgId={orgId} userId={userId} query={productivityFilters({selected,group,period,from,to})} setup={setup} language={language}/>
   <details className="rounded-xl border p-3"><summary className="cursor-pointer">{w.detail}</summary>{result.source_versions.map(v=><p className="mt-2 break-all text-sm" key={v.order_id}>{setup.orders.find(o=>o.id===v.order_id)?.title} · {v.order_id} · v{v.version}</p>)}</details>
  </div>}
  <aside className="space-y-2 rounded-xl bg-slate-50 p-4 text-sm text-slate-600"><p>{w.meaning}</p><p>{w.targets}</p><p>{w.sources}</p><p>{w.historical}</p></aside>
 </section>;
}
