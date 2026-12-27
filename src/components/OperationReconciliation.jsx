import {operationsTime} from '../lib/operationsTime';
import OperationResolution from './OperationResolution';
import React,{useEffect,useRef,useState} from 'react';
import {operationsReconciliationWords} from '../lib/operationsReconciliationWords';
import {queryOperationDiagnostic,operationDiagnosticView} from '../lib/operationsReconciliationQuery';
export default function OperationReconciliation(props){
 const {record,scope}=props,tag=[scope,record.key,record.revision??'',record.state??''].join('\0');
 return <Diagnostic key={tag} {...props} tag={tag}/>;
}
function Diagnostic({record,scope,query,language='es',disabled=false,tag,onArchived,timeZone}){
 const w=operationsReconciliationWords[language.slice(0,2).toLowerCase()]||operationsReconciliationWords.es;
 const [value,setValue]=useState(null),[busy,setBusy]=useState(false),[raw,setRaw]=useState(undefined),[reading,setReading]=useState(false);
 const generation=useRef(0),pending=useRef(false),preparing=useRef(false);
 useEffect(()=>{generation.current++;pending.current=false;preparing.current=false;setBusy(false);setReading(false);setValue(null);setRaw(undefined);return()=>{generation.current++;};},[query]);
 async function consult(){
  if(disabled||pending.current||preparing.current||typeof query!=='function'||record.scope!==scope)return;
  pending.current=true;const version=generation.current;setBusy(true);setValue(null);
  try{const result=await queryOperationDiagnostic({record,scope,query,raw,tag});if(version===generation.current)setValue({...operationDiagnosticView(result,record,scope),source:result});}
  finally{if(version===generation.current){pending.current=false;setBusy(false);}}
 }
 async function original(file){
  if(pending.current)return;const version=++generation.current;preparing.current=true;setReading(true);setRaw(undefined);setValue(null);
  try{if(!file)return;if(file.size>262144||!file.size)throw Error('invalid_original');const bytes=await file.arrayBuffer();if(bytes.byteLength>262144)throw Error('invalid_original');const text=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes);if(version===generation.current)setRaw(text);}
  catch{if(version===generation.current)setValue({status:'inconclusive',reason:'original_unreadable'});}
  finally{if(version===generation.current){preparing.current=false;setReading(false);}}
 }
 if(record.scope!==scope)return null;
 return <div className="mt-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
  <button type="button" className="rounded-lg border border-emerald-700 px-3 py-2 text-emerald-800 disabled:opacity-50" disabled={disabled||busy||reading||typeof query!=='function'} onClick={consult}>{busy?w.busy:w.query}</button>
  <p className="mt-1 text-sm text-slate-600">{w.help}</p>
  <details className="mt-2 text-sm"><summary className="cursor-pointer">{w.original}</summary><p>{w.originalHelp}</p><label className="mt-2 block">{w.file}<input type="file" accept=".json,application/json" disabled={disabled||busy||reading} onChange={e=>void original(e.target.files?.[0])} className="mt-1 block w-full"/></label>{reading?<p>{w.fileBusy}</p>:raw!==undefined?<p>{w.fileReady}</p>:null}</details>
  {value&&<div role="status" aria-live="polite" className="mt-2 rounded-lg bg-white p-2"><strong>{w[value.status]}</strong><p>{w[value.status+'Help']}</p>{value.reason&&Object.hasOwn(w,value.reason)&&<p>{w[value.reason]}</p>}</div>}
  {record.localHistory?.decisions?.map(decision=><p key={decision.id} className="text-sm">{operationsTime(decision.at,language,timeZone)}</p>)}
  {value?.source&&<OperationResolution record={record} scope={scope} diagnostic={value.source} language={language} disabled={disabled||busy||reading} onArchived={onArchived}/>}
 </div>;
}
