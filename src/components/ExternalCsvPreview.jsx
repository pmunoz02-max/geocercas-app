import ExternalCsvImport from './ExternalCsvImport';
import {importReferenceClient} from '../lib/importReferenceClient';
import {importReferenceRequest,importReferenceResult} from '../../lib/operations-import-references';
import {localReportTime} from '../lib/reportTime';
import React,{useEffect,useMemo,useRef,useState} from 'react';
import {previewImportCsv,importHeaders,importLimits} from '../../lib/operations-import-preview';
import {importPreviewWords} from '../lib/importPreviewWords';
const button='rounded-xl border border-emerald-600 px-4 py-2 disabled:opacity-50';
export default function ExternalCsvPreview(props){return <Preview key={props.orgId+':'+props.userId} {...props}/>;}
function Preview({orgId,userId,language='es',transport}){
 const api=useMemo(()=>transport||importReferenceClient(orgId,userId),[orgId,userId,transport]);
 const w=importPreviewWords[language]||importPreviewWords.es,[open,setOpen]=useState(false),[file,setFile]=useState(null),[delimiter,setDelimiter]=useState(','),[value,setValue]=useState(null),[error,setError]=useState(null),[busy,setBusy]=useState(false),[inputKey,setInputKey]=useState(0),[references,setReferences]=useState(null);const generation=useRef(0),controller=useRef(null);
 useEffect(()=>{const offline=()=>{generation.current++;controller.current?.abort();setReferences(null);setBusy(false);};window.addEventListener('offline',offline);return()=>{generation.current++;controller.current?.abort();window.removeEventListener('offline',offline);};},[]);
 function clear(){generation.current++;controller.current?.abort();setReferences(null);setFile(null);setValue(null);setError(null);setBusy(false);setInputKey(x=>x+1);}
 async function review(){const gen=++generation.current;controller.current?.abort();setReferences(null);setValue(null);setError(null);setBusy(true);try{
  if(!file||file.size>importLimits.bytes)throw Error('file_limit');const bytes=await file.arrayBuffer();if(gen!==generation.current)return;
  let text;try{text=new TextDecoder('utf-8',{fatal:true}).decode(bytes);}catch{throw Error('invalid_csv');}
  const result=previewImportCsv(text,delimiter),hash=await crypto.subtle.digest('SHA-256',bytes);if(gen!==generation.current)return;
  setValue({...result,sha256:Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('')});
 }catch(e){if(gen===generation.current)setError(w[e.message]||w.failure);}finally{if(gen===generation.current)setBusy(false);}}
 async function validateReferences(){if(busy||!value||value.invalid)return;const gen=++generation.current,c=new AbortController();controller.current?.abort();controller.current=c;setReferences(null);setError(null);setBusy(true);try{const body=importReferenceRequest(value,orgId),result=await api.validate(body,c.signal);if(gen===generation.current&&!c.signal.aborted)setReferences(importReferenceResult(result,body,userId));}catch(e){if(gen===generation.current&&!c.signal.aborted)setError(w[e.message]||w.reference_validation_failed);}finally{if(gen===generation.current)setBusy(false);}}
 function template(){const url=URL.createObjectURL(new Blob(['\uFEFF'+importHeaders.join(delimiter)+'\r\n'],{type:'text/csv;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download='geofield-external-preview-template.csv';try{document.body.append(a);a.click();}finally{a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);}}
 const message=e=>w[e.code==='quantity'?'quantityError':e.code==='note'?'noteError':e.code==='columns'?'columnsError':e.code]||w.failure;
 return <section className="mx-auto my-6 max-w-6xl rounded-2xl border border-emerald-200 bg-white p-5" aria-label={w.title}>
 <button className={button} aria-expanded={open} onClick={()=>{if(open)clear();setOpen(x=>!x);}}>{w.title}</button>
 {open&&<div className="mt-4 space-y-4"><p>{w.intro}</p><p>{w.privacy}</p><p>{w.columns}</p>
 <label className="block">{w.separator}<select value={delimiter} disabled={busy} onChange={e=>{generation.current++;controller.current?.abort();setReferences(null);setDelimiter(e.target.value);setValue(null);setError(null);}}><option value=",">{w.comma}</option><option value=";">{w.semicolon}</option></select></label>
 <button className={button} onClick={template}>{w.template}</button>
 <label className="block">{w.file}<input key={inputKey} className="block max-w-full" type="file" accept=".csv,text/csv" onChange={e=>{generation.current++;controller.current?.abort();setReferences(null);setFile(e.target.files?.[0]||null);setValue(null);setError(null);setBusy(false);}}/></label>
 <button className={button} disabled={busy||!file} onClick={review}>{w.review}</button> <button className={button} onClick={clear}>{w.clear}</button>
 {error&&<p role="alert" className="text-red-700">{error}</p>}
 {value&&<><p role="status">{w.summary}: {value.records} · {w.valid}: {value.valid} · {w.invalid}: {value.invalid}</p><p className="break-all text-xs">SHA-256: {value.sha256}</p>{!references&&<p className="rounded-xl bg-amber-50 p-3">{w.warning}</p>}
 <p>{w.refsIntro}</p><button className={button} disabled={busy||value.invalid!==0} onClick={validateReferences}>{w.validateRefs}</button>
 {references&&<article className="space-y-2 rounded-xl border border-emerald-300 p-4"><h3>{w.refsSummary}</h3><p>{localReportTime(references.checked_at,language)} · {w.refsValid}: {references.valid} · {w.refsInvalid}: {references.invalid}</p><p>{w.refsLimit}</p>{references.rows.filter(r=>r.errors.length).map(r=><div key={r.record}><strong>{w.record} {r.record}</strong><ul className="list-disc pl-6 text-red-700">{r.errors.map(code=><li key={code}>{w[code]}</li>)}</ul></div>)}</article>}
 <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead style={{background:'#ecfdf5',color:'#0f172a'}}><tr>{[w.record,'external_id','order_id','unit_id',w.quantity,w.date,w.note].map(x=><th className="p-2" key={x}>{x}</th>)}</tr></thead><tbody>{value.rows.map(row=><React.Fragment key={row.record}><tr>{[row.record,row.value.external_id,row.value.order_id,row.value.unit_id,row.value.quantity,row.value.captured_at,row.value.note].map((x,i)=><td className="max-w-xs break-words p-2 align-top" key={i}>{x}</td>)}</tr>{row.errors.length>0&&<tr><td colSpan={7}><ul className="list-disc pl-6 text-red-700">{row.errors.map((e,i)=><li key={i}>{e.field}: {message(e)}</li>)}</ul></td></tr>}</React.Fragment>)}</tbody></table></div></>}
 <ExternalCsvImport orgId={orgId} userId={userId} language={language} preview={value} references={references}/>
 </div>}
 </section>;
}
