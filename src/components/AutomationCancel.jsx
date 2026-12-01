import React,{useEffect,useRef,useState} from 'react';
import {automationCancelClient} from '../lib/automationRunClient';
import {executionPlan} from '../lib/automationControl';
import {uuid} from '../../lib/automation-primitives.js';
export const cancelWords={
 es:{button:'Cancelar solicitud',confirm:'Confirmar cancelación',back:'Volver',help:'La cancelación es definitiva. Impide confirmar un archivo pendiente; no elimina archivos ni registros. Si otra ejecución terminó primero, actualiza el estado.',error:'No se pudo confirmar. Consulta el estado y repite la misma cancelación.',busy:'Confirmando cancelación…',storage:'No se pudo conservar la operación; no se envió la cancelación.'},
 en:{button:'Cancel request',confirm:'Confirm cancellation',back:'Back',help:'Cancellation is final. It prevents confirming a pending file; it does not delete files or records. If another execution finished first, refresh status.',error:'Could not confirm. Check status and repeat the same cancellation.',busy:'Confirming cancellation…',storage:'Could not keep the operation; cancellation was not sent.'},
 fr:{button:'Annuler la demande',confirm:'Confirmer l’annulation',back:'Retour',help:'L’annulation est définitive. Elle empêche la confirmation d’un fichier en attente, sans supprimer fichiers ni données. Si une exécution a terminé avant, actualisez l’état.',error:'Confirmation impossible. Consultez l’état et répétez la même annulation.',busy:'Confirmation de l’annulation…',storage:'Impossible de conserver l’opération ; annulation non envoyée.'}
};
export default function AutomationCancel(props){return <Cancel key={JSON.stringify([props.orgId,props.userId,props.jobId])} {...props}/>;}
function Cancel({orgId,userId,jobId,format,execution,language='es',onCompleted,onDenied,transport}){
 const w=cancelWords[language]||cancelWords.es,active=useRef(true),lock=useRef(false),abort=useRef(null),operation=useRef(null);
 const [confirm,setConfirm]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(null);
 useEffect(()=>{active.current=true;return()=>{active.current=false;abort.current?.abort();};},[]);
 if(!executionPlan(execution).cancel)return null;
 async function cancel(){if(lock.current)return;lock.current=true;setBusy(true);setError(null);
  try{if(!operation.current){try{const key='geofield-cancel-v1:'+JSON.stringify([orgId,userId,jobId]),saved=sessionStorage.getItem(key);if(saved!==null&&!uuid(saved))throw Error();const op=saved||crypto.randomUUID();sessionStorage.setItem(key,op);if(sessionStorage.getItem(key)!==op)throw Error();operation.current=op;}catch{throw Error('storage');}}
   const c=new AbortController();abort.current=c;await (transport||automationCancelClient(orgId,userId))(jobId,operation.current,format,c.signal);if(active.current&&!c.signal.aborted)onCompleted?.();
  }catch(e){if(active.current){if(e.status===401||e.status===403||['forbidden','authentication_required'].includes(e.message))onDenied?.();else setError(e.message==='storage'?'storage':'error');}}finally{lock.current=false;if(active.current)setBusy(false);}
 }
 return <section className="space-y-2 rounded-xl border border-red-200 bg-white p-3">{!confirm?<button type="button" className="rounded-xl border border-red-700 px-4 py-2 text-red-700" onClick={()=>setConfirm(true)}>{w.button}</button>:<><p>{w.help}</p><div className="flex gap-3"><button type="button" disabled={busy} className="rounded-xl bg-red-700 px-4 py-2 text-white disabled:opacity-50" onClick={cancel}>{w.confirm}</button><button type="button" disabled={busy} onClick={()=>setConfirm(false)}>{w.back}</button></div></>}{busy&&<p role="status">{w.busy}</p>}{error&&<p role="alert" className="text-red-700">{w[error]}</p>}</section>;
}
