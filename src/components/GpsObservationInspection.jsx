import React,{useEffect,useMemo,useRef,useState} from 'react';
import {validateGpsObservedAttribution} from '../../lib/gps-observed-attribution';
import {coverageErrorKey} from '../lib/coverageClient';
import {localReportTime} from '../lib/reportTime';
import {gpsInspectionWords} from '../lib/gpsInspectionWords';
const uuid=s=>typeof s==='string'&&/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(s);
const input='w-full min-w-0 rounded-xl border border-slate-300 bg-white p-3 text-slate-900';
export default function GpsObservationInspection({api,orgId,userId,points,maxAccuracy=50,pick=null,language='es'}){
 const w=gpsInspectionWords[language]||gpsInspectionWords.es,identity=orgId+'|'+userId;
 const sorted=useMemo(()=>[...points].sort((a,b)=>(Date.parse(b.recorded_at)||0)-(Date.parse(a.recorded_at)||0)||a.id.localeCompare(b.id)),[points]);
 const [open,setOpen]=useState(false),[selected,setSelected]=useState(''),[page,setPage]=useState(0),[accuracy,setAccuracy]=useState(String(maxAccuracy)),[result,setResult]=useState(null),[anchor,setAnchor]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState(null);
 const generation=useRef(0),controller=useRef(null),root=useRef(null);
 const cancel=()=>{generation.current++;controller.current?.abort();};
 useEffect(()=>{cancel();setOpen(false);setSelected('');setPage(0);setAccuracy(String(maxAccuracy));setResult(null);setAnchor(null);setError(null);setBusy(false);return cancel;},[api,identity,points,maxAccuracy]);
 useEffect(()=>{if(!pick)return;const index=sorted.findIndex(p=>p.id===pick.id);if(index<0)return;cancel();setSelected(pick.id);setPage(Math.floor(index/100));setOpen(true);setResult(null);setAnchor(null);setError(null);setBusy(false);root.current?.scrollIntoView?.({block:'nearest'});},[pick,sorted]);
 function change(fn,value){cancel();fn(value);setResult(null);setAnchor(null);setError(null);setBusy(false);}
 function close(){cancel();setOpen(false);setSelected('');setResult(null);setAnchor(null);setError(null);setBusy(false);}
 const usable=a=>a?.api===api&&a.identity===identity&&a.position===selected&&a.accuracy===Number(accuracy);
 const value=usable(result)?result.value:null,previous=usable(anchor)?anchor:null;
 async function query(e,same=false){e.preventDefault();if(busy)return;setResult(null);setError(null);if(!same)setAnchor(null);
  const max=Number(accuracy);if(!uuid(selected)||!points.some(p=>p.id===selected)||!Number.isInteger(max)||max<1||max>1000||(same&&!previous)){setError('invalid');return;}
  cancel();const gen=generation.current,abort=new AbortController();controller.current=abort;setBusy(true);
  try{const x=await api({mode:'position_attribution',position:selected,accuracy:String(max),...(same?{position_hash:previous.hash}:{})},abort.signal);validateGpsObservedAttribution(x,{org:orgId,position:selected,maxAccuracy:max});if(same&&x.position_sha256!==previous.hash)throw Error('coverage_context_changed');if(gen!==generation.current)return;
   const stamp={api,identity,position:selected,accuracy:max};setResult({...stamp,value:x});setAnchor({...stamp,hash:x.position_sha256});
  }catch(e){if(gen===generation.current&&e.name!=='AbortError')setError(e.message==='not_found'?'notFound':coverageErrorKey(e));}finally{if(gen===generation.current)setBusy(false);}
 }
 const pages=Math.max(1,Math.ceil(sorted.length/100));
 return <section ref={root} className="space-y-3 rounded-xl border border-emerald-200 p-3">
  <button type="button" aria-expanded={open} className="rounded-xl border border-emerald-700 px-4 py-3 text-emerald-900" onClick={()=>open?close():setOpen(true)}>{open?w.close:w.open}</button>
  {open&&<><h2 className="text-lg font-semibold">{w.title}</h2><p className="text-sm text-slate-600">{w.help}</p><p className="text-sm text-slate-600">{w.scope}</p>
   {!points.length?<p role="status">{w.empty}</p>:<form onSubmit={query} noValidate className="space-y-3">
    <label className="block">{w.point}<select className={input} value={selected} onChange={e=>change(setSelected,e.target.value)}><option value="">{w.choose}</option>{sorted.slice(page*100,page*100+100).map(p=><option key={p.id} value={p.id}>{localReportTime(p.recorded_at,language)} · {p.id}</option>)}</select></label>
    {pages>1&&<div className="flex flex-wrap items-center gap-3 text-sm"><button type="button" disabled={page===0} onClick={()=>{change(setSelected,'');setPage(n=>n-1);}} className="underline disabled:opacity-50">{w.previous}</button><span>{w.page} {page+1} {w.of} {pages}</span><button type="button" disabled={page+1===pages} onClick={()=>{change(setSelected,'');setPage(n=>n+1);}} className="underline disabled:opacity-50">{w.next}</button></div>}
    <label className="block">{w.accuracy}<input type="number" min="1" max="1000" step="1" className={input} value={accuracy} onChange={e=>change(setAccuracy,e.target.value)}/></label>
    <div className="flex flex-wrap gap-3"><button disabled={busy} className="rounded-xl bg-emerald-700 px-4 py-3 text-white disabled:opacity-50">{busy?w.loading:w.query}</button>{previous&&<button type="button" disabled={busy} className="rounded-xl border border-emerald-700 px-4 py-3 disabled:opacity-50" onClick={e=>query(e,true)}>{w.repeat}</button>}</div>
    {previous&&<p className="text-sm text-slate-600">{w.repeatHelp}</p>}
   </form>}
   {error&&<p role="alert" className="rounded-lg bg-red-50 p-3 text-red-700">{w[error]||w.error}</p>}
   {value&&<div className="space-y-3" aria-label={w.title}>
    <p role="status" className={value.state==='resolved'?'rounded-lg bg-blue-50 p-3 text-blue-900':'rounded-lg bg-amber-50 p-3'}>{w[value.state]}</p>{value.reason&&<p>{w[value.reason]}</p>}
    <dl className="grid gap-3 text-sm sm:grid-cols-2">{[['recorded',value.position.recorded_at],['received',value.position.received_at],['snapshot',value.snapshot_at]].map(([k,t])=><div key={k}><dt className="text-slate-600">{w[k]}</dt><dd>{t?localReportTime(t,language):w.notDeclared}</dd></div>)}</dl>
    <p className="text-sm">{w.reportedAccuracy}: {value.position.accuracy_m===null?w.notDeclared:value.position.accuracy_m+' m'}</p>
    {value.position.mock_state_unknown&&<p className="rounded-lg bg-amber-50 p-3 text-sm">{w.unknownMock}</p>}
    <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">{[['scanned','scanned_assignments'],['unknownAssignments','unknown_assignments'],['eligible','eligible_assignments'],['unknownContexts','unknown_contexts'],['geometries','inspected_geometries']].map(([label,k])=><div key={k} className="rounded-lg border p-2"><dt>{w[label]}</dt><dd className="font-semibold">{value[k]}</dd></div>)}<div className="rounded-lg border p-2"><dt>{w.matches}</dt><dd className="font-semibold">{value.matches.length}</dd></div></dl>
    {value.matches.map(m=><article key={m.assignment_id+'|'+m.geofence_id} className="min-w-0 break-words rounded-lg border p-3"><h3 className="font-semibold">{w.activity}: {m.activity_name||w.unnamed}</h3><p>{[m.via_direct?w.direct:null,m.via_source?w.source:null].filter(Boolean).join(' · ')}</p><p>{w.assignment}: {m.assignment_id} · {w.version} {m.assignment_version}</p><p>{w.geometry}: {m.geofence_id} · {w.version} {m.geometry_version}</p>{m.geometry_active!==true&&<p className="text-amber-900">{w.inactive}</p>}</article>)}
    <details className="min-w-0 rounded-lg border p-3 text-sm"><summary className="cursor-pointer font-medium">{w.sources}</summary><p className="mt-2 break-all">{w.positionId}: {value.position.id}</p><p className="break-all">{w.positionHash}: {value.position_sha256}</p><p className="break-all">{w.declaredAssignment}: {value.position.declared_assignment_id||w.notDeclared}</p>{value.matches.map(m=><div className="mt-3 break-all" key={m.assignment_id+'|'+m.geofence_id}><p>{w.assignment}: {m.assignment_version_id}</p><p>{w.geometry}: {m.geometry_version_id}</p><p>{w.reference}: {m.reference_version_id||w.notDeclared}</p></div>)}</details>
   </div>}
  </>}
 </section>;
}
