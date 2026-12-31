import React,{useEffect,useRef,useState} from 'react';
import {nativeGpsHealth} from '../lib/nativeGpsHealth';
import {nativeGpsHealthWords} from '../lib/nativeGpsHealthWords';
import {localReportTime} from '../lib/reportTime';
export default function NativeGpsHealthPanel({orgId,userId,language='es',read=nativeGpsHealth}){
 const w=nativeGpsHealthWords[language]||nativeGpsHealthWords.es,key=orgId+':'+userId;
 const [state,setState]=useState(null),ref=useRef({}),scope=useRef(key);scope.current=key;
 useEffect(()=>()=>{ref.current.controller?.abort();ref.current={};},[key]);
 const current=state?.key===key?state:null,data=current?.data;
 async function load(){if(ref.current.busy)return;const controller=new AbortController(),request={controller,busy:true};ref.current=request;setState({key,busy:true});
  try{const value=await read({orgId,userId,signal:controller.signal});if(!controller.signal.aborted&&scope.current===key)setState({key,data:value,old:value===null});}
  catch{if(!controller.signal.aborted&&scope.current===key)setState({key,error:true});}
  finally{if(ref.current===request)ref.current.busy=false;}}
 const yn=value=>value===true?w.yes:value===false?w.no:w.unknown;
 return <section aria-label={w.title} className="mt-4 space-y-3 rounded-xl border border-slate-300 bg-white p-4 text-sm text-slate-900">
  <h2 className="font-semibold">{w.title}</h2><p>{w.notice}</p>
  <button type="button" onClick={load} disabled={current?.busy} className="rounded-xl border px-4 py-2">{current?.busy?w.busy:w.load}</button>
  {current?.old&&<p>{w.old}</p>}{current?.error&&<p role="alert">{w.error}</p>}
  {data&&<><p>{w.observed}: {localReportTime(new Date(data.observed_at_ms).toISOString(),language)}</p><dl>
   {['service','updates','fine','coarse','background','notifications','network','validated','pending','quarantine',...(data.schema_version===2?['historical_held','confirmed','excluded','retired','blocked','inconclusive','temporary']:[])].map(name=>{
    const values={service:data.service.foreground,updates:data.service.location_updates,...data.permissions,network:data.connectivity.available,validated:data.connectivity.validated,pending:data.queue.pending,quarantine:data.queue.quarantined,...Object.fromEntries(['historical_held','confirmed','excluded','retired','blocked','inconclusive','temporary'].map(k=>[k,data.queue[k]]))};
    return <div key={name}><dt className="font-semibold">{w[name]}</dt><dd>{['pending','quarantine','historical_held','confirmed','excluded','retired','blocked','inconclusive','temporary'].includes(name)?values[name]??w.unknown:yn(values[name])}</dd></div>;})}
   <dt className="font-semibold">{w.ack}</dt><dd>{data.synchronization.state==='observed'?localReportTime(new Date(data.synchronization.confirmed_at_ms).toISOString(),language):w.unknown}</dd>
  </dl><p>{data.schema_version===2?w.secureCoverage:w.coverage}</p><p>{w.ackHelp}</p></>}
 </section>;
}
