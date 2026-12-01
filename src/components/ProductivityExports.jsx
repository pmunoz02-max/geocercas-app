import AutomationArtifactPilot,{pilot7dVisible} from './AutomationArtifactPilot';
import AutomationRequest from './AutomationRequest';
import React,{useState} from 'react';
import {productivityExportWords,productivityExportModel,productivityCsv,productivityXlsx,productivityPrintHtml} from '../lib/productivityExport';
export default function ProductivityExports({result,orgId,userId,query,setup,language}){
 const [error,setError]=useState(null),w=productivityExportWords[language]||productivityExportWords.es;
 function save(kind){setError(null);try{const m=productivityExportModel(result,{orgId,userId,query,setup,language}),name='productivity-'+m.group+'-'+m.generated.replace(/[^0-9TZ]/g,'');
  const print=kind==='print',data=print?productivityPrintHtml(m):kind==='csv'?productivityCsv(m):productivityXlsx(m),type=print?'text/html;charset=utf-8':kind==='csv'?'text/csv;charset=utf-8':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  const url=URL.createObjectURL(new Blob([data],{type}));
  try{if(print){const tab=window.open('about:blank','_blank');if(!tab)throw Error('export_blocked');tab.opener=null;tab.location.replace(url);}else{const a=document.createElement('a');a.href=url;a.download=name+'.'+kind;document.body.append(a);a.click();a.remove();}}finally{setTimeout(()=>URL.revokeObjectURL(url),60000);}
 }catch(e){setError(e.message==='export_blocked'?'blocked':e.message==='export_limit'?'limit':'error');}}
 return <section className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4"><h2 className="font-semibold">{w.title}</h2><p className="text-sm">{w.help}</p><div className="flex flex-wrap gap-3">{['csv','xlsx','print'].map(k=><button type="button" className="rounded-xl bg-emerald-700 px-4 py-2 text-white" key={k} onClick={()=>save(k)}>{w[k]}</button>)}</div><p className="text-sm text-slate-600">{w.precision}</p><p className="text-sm text-slate-600">{w.printHelp}</p>{error&&<p role="alert" className="text-red-700">{w[error]}</p>}<AutomationRequest result={result} orgId={orgId} userId={userId} query={query} language={language}/>{pilot7dVisible(window.location.hostname,window.location.search,orgId)&&<AutomationArtifactPilot result={result} orgId={orgId} userId={userId} query={query} language={language}/>}</section>;
}

