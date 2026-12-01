import React,{useEffect,useRef,useState} from 'react';

import {automationRunClient} from '../lib/automationRunClient';

import {uuid} from '../../lib/automation-primitives.js';

import {executionPlan} from '../lib/automationControl';

export const runWords={

 es:{newAttempt:'Iniciar nuevo intento permitido',run:'Ejecutar informe ahora',retry:'Reintentar la misma ejecución',help:'Ejecución manual de esta solicitud. No programa tareas ni descarga automáticamente. Si la confirmación falla, conserva la operación y consulta el estado antes de repetir.',busy:'Ejecutando y verificando el archivo…',error:'No se pudo confirmar la ejecución. Consulta el estado; repetir usará la misma operación.',storage:'No se puede conservar la operación. Habilita el almacenamiento antes de ejecutar.',denied:'No tienes permiso. Actualiza la sesión.',operation:'Operación de ejecución',done:'Archivo confirmado. Actualiza el estado para descargarlo.'},

 en:{newAttempt:'Start next allowed attempt',run:'Run report now',retry:'Retry the same execution',help:'Runs this request manually. It does not schedule tasks or download automatically. If confirmation fails, keep the operation and check status before repeating.',busy:'Running and verifying the file…',error:'Execution could not be confirmed. Check status; retrying uses the same operation.',storage:'The operation cannot be kept. Enable storage before running.',denied:'Permission denied. Refresh your session.',operation:'Execution operation',done:'File confirmed. Refresh status to download.'},

 fr:{newAttempt:'Démarrer la tentative autorisée suivante',run:'Exécuter le rapport maintenant',retry:'Réessayer la même exécution',help:'Exécute cette demande manuellement, sans programmation ni téléchargement automatique. Si la confirmation échoue, conservez l’opération et consultez l’état avant de répéter.',busy:'Exécution et vérification du fichier…',error:'Exécution non confirmée. Consultez l’état ; réessayer utilise la même opération.',storage:'Impossible de conserver l’opération. Activez le stockage avant d’exécuter.',denied:'Accès refusé. Actualisez la session.',operation:'Opération d’exécution',done:'Fichier confirmé. Actualisez l’état pour le télécharger.'}

};

export default function AutomationRun(props){return <Run key={JSON.stringify([props.orgId,props.userId,props.jobId,executionPlan(props.execution).slot])} {...props}/>;}

function Run({orgId,userId,jobId,format,language='es',execution,onCompleted,onDenied,transport}){

 const w=runWords[language]||runWords.es,alive=useRef(true),locked=useRef(false),abort=useRef(null),operation=useRef(null);

 const plan=executionPlan(execution),key=(plan.slot===1?'geofield-manual-run-v1:':'geofield-manual-run-v2:')+JSON.stringify(plan.slot===1?[orgId,userId,jobId]:[orgId,userId,jobId,plan.slot]);

 const [busy,setBusy]=useState(false),[error,setError]=useState(null),[id,setId]=useState(()=>{try{const v=sessionStorage.getItem(key);return uuid(v)?v:null;}catch{return null;}}),[done,setDone]=useState(false),[denied,setDenied]=useState(false);

 if(id&&!operation.current)operation.current=id;

 useEffect(()=>{alive.current=true;return()=>{alive.current=false;abort.current?.abort();};},[]);

 // A fresh observed attempt slot gets its own operation. Timeout alone never rotates it.

 const startable=plan.start;

 if(!startable&&!(id&&execution?.state==='reserved'))return null;

 async function run(){if(locked.current||denied||done)return;locked.current=true;setBusy(true);setError(null);

  try{if(!operation.current){try{const saved=sessionStorage.getItem(key);if(saved!==null&&!uuid(saved))throw Error();const op=saved||crypto.randomUUID();sessionStorage.setItem(key,op);if(sessionStorage.getItem(key)!==op)throw Error();operation.current=op;setId(op);}catch{throw Error('storage');}}

   const c=new AbortController();abort.current=c;await (transport||automationRunClient(orgId,userId))(jobId,operation.current,format,c.signal);if(!alive.current||c.signal.aborted)return;setDone(true);onCompleted?.();

  }catch(e){if(alive.current){if(e.status===401||e.status===403||e.message==='forbidden'||e.message==='authentication_required'){setDenied(true);setId(null);setError('denied');onDenied?.();}else setError(e.message==='storage'?'storage':'error');}}

  finally{locked.current=false;if(alive.current)setBusy(false);}

 }

 return <section className="space-y-2 rounded-xl border border-amber-200 bg-white p-3"><p className="text-sm">{w.help}</p><button type="button" className="rounded-xl bg-emerald-700 px-4 py-2 text-white disabled:opacity-50" disabled={busy||done||denied} onClick={run}>{id?w.retry:plan.slot>1?w.newAttempt:w.run}</button>{id&&<p className="break-all text-xs">{w.operation}: {id}</p>}{busy&&<p role="status">{w.busy}</p>}{done&&<p role="status">{w.done}</p>}{error&&<p role="alert" className="text-red-700">{w[error]}</p>}</section>;

}
