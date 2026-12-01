import React,{useEffect,useRef,useState} from 'react';
import {automationRequestClient} from '../lib/automationRequestClient';
import {automationRequest} from '../../lib/automation-request.js';
import {uuid} from '../../lib/automation-primitives.js';
import {localTimeZone} from '../lib/reportTime';
export const requestWords={
 es:{title:'Solicitar informe privado',help:'Registra una solicitud con las versiones de las órdenes consultadas. No ejecuta el trabajador automáticamente. Consulta su estado en el historial.',create:'Solicitar',retry:'Reintentar la misma solicitud',confirmed:'Solicitud confirmada',operation:'Operación',history:'Actualiza el historial de informes privados para consultar esta solicitud.',error:'No se pudo confirmar. Reintenta la misma solicitud; no cambies de consulta.',stale:'Las órdenes cambiaron. Vuelve a consultar Productividad antes de crear una solicitud nueva.',storage:'No se puede conservar la operación en esta pestaña. Habilita el almacenamiento antes de solicitar.',forbidden:'No tienes permiso. Actualiza la sesión antes de continuar.',busy:'Confirmando solicitud…'},
 en:{title:'Request private report',help:'Registers a request with the queried order versions. It does not automatically run the worker. Check its status in history.',create:'Request',retry:'Retry the same request',confirmed:'Request confirmed',operation:'Operation',history:'Refresh private report history to check this request.',error:'Confirmation failed. Retry the same request without changing the query.',stale:'Orders changed. Query Productivity again before creating a new request.',storage:'The operation cannot be kept in this tab. Enable storage before requesting.',forbidden:'Permission denied. Refresh your session before continuing.',busy:'Confirming request…'},
 fr:{title:'Demander un rapport privé',help:'Enregistre une demande avec les versions des ordres consultés. Le traitement ne démarre pas automatiquement. Consultez son état dans l’historique.',create:'Demander',retry:'Réessayer la même demande',confirmed:'Demande confirmée',operation:'Opération',history:'Actualisez l’historique des rapports privés pour consulter cette demande.',error:'Confirmation impossible. Réessayez la même demande sans modifier la consultation.',stale:'Les ordres ont changé. Consultez à nouveau la productivité avant une nouvelle demande.',storage:'Impossible de conserver l’opération dans cet onglet. Activez le stockage avant de demander.',forbidden:'Accès refusé. Actualisez votre session avant de continuer.',busy:'Confirmation de la demande…'}
};
export default function AutomationRequest(props){return <Request key={JSON.stringify([props.orgId,props.userId,props.result.source_versions,props.query,props.language])} {...props}/>;}
function Request({result,orgId,userId,query,language,transport}){
 const w=requestWords[language]||requestWords.es,alive=useRef(true),lock=useRef(false),controller=useRef(null),records=useRef({});
 const [rows,setRows]=useState({}),[busy,setBusy]=useState(false),[error,setError]=useState(null),[denied,setDenied]=useState(false);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;controller.current?.abort();};},[]);
 async function send(format){
  if(lock.current||denied)return;lock.current=true;setBusy(true);setError(null);
  try{
   const payload=automationRequest({schema_version:1,format,group_by:query.group_by,language:requestWords[language]?language:'es',time_zone:localTimeZone(),from:query.from||null,to:query.to||null,orders:result.source_versions.map(v=>({id:v.order_id,version:v.version}))});
   const key='geofield-report-request-v1:'+JSON.stringify([orgId,userId,payload]);
   let operation=records.current[format]?.operation;
   if(!operation){
    try{const stored=sessionStorage.getItem(key);if(stored!==null&&!uuid(stored))throw Error();operation=stored||crypto.randomUUID();sessionStorage.setItem(key,operation);if(sessionStorage.getItem(key)!==operation)throw Error();}catch{throw Error('storage');}
    records.current[format]={operation};setRows({...records.current});
   }
   const abort=new AbortController();controller.current=abort;
   const value=await (transport||automationRequestClient(orgId,userId))(operation,payload,abort.signal);
   if(!alive.current)return;
   records.current[format]={operation,job:value.job.id};setRows({...records.current});
  }catch(e){if(alive.current){if(e.status===401||e.status===403){setRows({});setDenied(true);setError('forbidden');}else setError(e.message==='storage'?'storage':/stale|source.*conflict|version.*conflict/.test(e.message)?'stale':'error');}}
  finally{lock.current=false;if(alive.current)setBusy(false);}
 }
 return <section className="space-y-3 rounded-xl border border-emerald-200 bg-white p-4" aria-label={w.title}><h3 className="font-semibold">{w.title}</h3><p>{w.help}</p>{['csv','xlsx'].map(format=>{const row=rows[format];return <div key={format} className="space-y-2"><button type="button" className="rounded-xl bg-emerald-700 px-4 py-2 text-white disabled:opacity-50" disabled={busy||denied||!!row?.job} onClick={()=>send(format)}>{row?.operation&&!row.job?w.retry+' '+format.toUpperCase():w.create+' '+format.toUpperCase()}</button>{row?.operation&&<p className="break-all text-sm">{w.operation}: {row.operation}</p>}{row?.job&&<p role="status" className="break-all text-emerald-800">{w.confirmed}: {row.job}. {w.history}</p>}</div>;})}{busy&&<p role="status">{w.busy}</p>}{error&&<p role="alert" className="text-red-700">{w[error]}</p>}</section>;
}
