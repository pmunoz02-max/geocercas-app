import React,{useEffect,useMemo,useRef,useState} from 'react';
import {createOperationResolution,operationResolutionPlan} from '../lib/operationsResolution';
import {operationsResolutionWords} from '../lib/operationsResolutionWords';
export default function OperationResolution({record,scope,diagnostic,language='es',disabled=false,onArchived}){
 const w=operationsResolutionWords[language.slice(0,2).toLowerCase()]||operationsResolutionWords.es;
 const [open,setOpen]=useState(false),[mode,setMode]=useState('keep'),[prepared,setPrepared]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[reason,setReason]=useState(''),[uuid,setUuid]=useState(''),[accepted,setAccepted]=useState(false),[done,setDone]=useState(false);
 const alive=useRef(true),running=useRef(false);
 const initialPlan=useMemo(()=>operationResolutionPlan(record,scope,diagnostic),[record.key,record.revision,record.state,scope,diagnostic]);
 const session=useMemo(()=>{try{return createOperationResolution({record,scope,diagnostic});}catch{return null;}},[record.key,record.revision,record.state,scope,diagnostic]);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;session?.cancel();};},[session]);
 const message=error=>Object.hasOwn(w,error?.code)?w[error.code]:w.resolution_failed;
 async function prepare(){if(!session||running.current)return;running.current=true;setBusy(true);setError('');try{
  const result=await session.exportEvidence();if(!alive.current)return;
  const url=URL.createObjectURL(new Blob([result.text],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='operations-'+result.plan.operationId+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);setPrepared(result.plan);
 }catch(error){if(alive.current){setPrepared(null);setError(message(error));}}finally{running.current=false;if(alive.current)setBusy(false);}}
 async function confirm(event){event.preventDefault();if(!session||running.current||!prepared)return;running.current=true;setBusy(true);setError('');try{await session.archive({uuid,reason,accepted});if(alive.current){setDone(true);try{if(typeof onArchived==='function')await onArchived();}catch{if(alive.current)setError(w.resolution_refresh_failed);}}}catch(error){if(alive.current){setError(message(error));setPrepared(null);}}finally{running.current=false;if(alive.current)setBusy(false);}}
 if(!session)return null;
 return <div className="mt-3 border-t pt-3">
 <button type="button" className="underline" disabled={disabled||busy} onClick={()=>setOpen(v=>!v)}>{w.open}</button>
 {open&&<section aria-label={w.title} className="mt-2 space-y-3 rounded-xl border p-3">
 <h4 className="font-bold">{w.title}</h4><p>{w[initialPlan.eligible?initialPlan.status:'inconclusive']||w.inconclusive}</p><p>{w.boundary}</p>{!initialPlan.eligible&&<p>{w[initialPlan.reason]||w.resolution_unavailable}</p>}
 {done?<p role="status">{w.done}</p>:<>
 <label className="block"><input type="radio" disabled={busy} name={'resolution-'+record.key} checked={mode==='keep'} onChange={()=>setMode('keep')}/>{w.keep}</label>
 <label className="block"><input type="radio" disabled={busy||!initialPlan.eligible} name={'resolution-'+record.key} checked={mode==='archive'} onChange={()=>setMode('archive')}/>{w.archiveOption}</label>
 {mode==='archive'&&<>
 <p className="rounded bg-amber-50 p-2">{w.warning}</p>
 <button type="button" disabled={disabled||busy} onClick={prepare} className="rounded border px-3 py-2">{w.export}</button><p>{w.exportHelp}</p>
 {prepared&&<form onSubmit={confirm} className="space-y-3">
 <p role="status">{w.exportReady}</p><p>{w.dependents}: {prepared.required.length}. {w.related}: {prepared.related.length}. {w.photos}: {prepared.photos}.</p><p>{w.dependenciesHelp}</p>{prepared.uncertain&&<p className="text-red-800">{w.uncertain}</p>}
 <p className="break-all">{w.operation}: {prepared.operationId}</p>
 <label className="block">{w.uuid}<input className="block w-full rounded border p-2" value={uuid} onChange={e=>setUuid(e.target.value)} autoComplete="off" disabled={busy} required/></label>
 <label className="block">{w.reason}<textarea className="block w-full rounded border p-2" value={reason} onChange={e=>setReason(e.target.value)} maxLength={500} disabled={busy} required/></label>
 <label className="block"><input type="checkbox" disabled={busy} checked={accepted} onChange={e=>setAccepted(e.target.checked)}/>{w.accept}</label>
 <button type="submit" className="rounded bg-red-800 px-3 py-2 text-white disabled:opacity-50" disabled={disabled||busy||!accepted||uuid!==prepared.operationId||!reason.trim()}>{w.confirm}</button>
 </form>}
 </>}
 </>}
 {busy&&<p role="status" aria-busy="true">{w.processing}</p>}{error&&<p role="alert" className="text-red-800">{error}</p>}
 </section>}
 </div>;
}
