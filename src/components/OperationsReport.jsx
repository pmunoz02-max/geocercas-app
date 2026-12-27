import {operationsTime} from '../lib/operationsTime';
import {OperationsNotice} from './OperationsFeedback';
import {localTimeZone,reportTimeWords} from '../lib/reportTime';
import React,{useEffect,useRef,useState} from 'react';
import {collectOperationsReport,operationsReportCsv} from '../lib/operationsReport';
export default function OperationsReport({api,order,w,language='es',timeZone}){
 const alive=useRef(true),[busy,setBusy]=useState(false),[report,setReport]=useState(null),[error,setError]=useState(false);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 useEffect(()=>{setReport(null);},[order.version]);
 async function generate(){if(busy)return;setBusy(true);setError(false);setReport(null);try{const r=await collectOperationsReport(api,order.id,()=>alive.current);if(!alive.current)return;setReport(r);
  const url=URL.createObjectURL(new Blob([operationsReportCsv(r,w.reportColumns,localTimeZone(),language)],{type:'text/csv;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download='operations-'+order.id+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 }catch{if(alive.current)setError(true);}finally{if(alive.current)setBusy(false);}}
 return <section className="space-y-2 rounded-xl border bg-white p-3"><h3 className="font-bold">{w.reportTitle}</h3><p className="text-sm">{w.reportHelp}</p><button type="button" disabled={busy||navigator.onLine===false} className="rounded-xl bg-emerald-700 px-4 py-2 text-white disabled:opacity-50" onClick={generate}>{busy?w.loading:w.reportExport}</button>{error&&<OperationsNotice id="report-error" text={w.reportError} tone="error" w={w}/>}{report&&<div role="status"><p>{w.reportRows}: {report.entries.length}</p><p>{w.declared}: {report.totals.declared} · {w.approved}: {report.totals.approved} · {w.rejected}: {report.totals.rejected} ({report.unit?.symbol})</p><p>{w.reportCompletion}: {Number(report.order.target_quantity)>0?(Number(report.totals.approved)/Number(report.order.target_quantity)*100).toFixed(2):"—"}%</p><p>{w.reportGenerated}: {operationsTime(report.generated_at,language,'UTC')}</p><p>{reportTimeWords(language).local}: {operationsTime(report.generated_at,language,timeZone)}</p></div>}</section>;
}
