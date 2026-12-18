import React,{useEffect,useRef,useState} from 'react';
import {authFetch} from '../lib/authFetch';
const org='5500b0ab-fa37-4232-89ae-31d70ccc56a9';
const valid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const words={
 es:{title:'Piloto de automatización desatendida',intro:'Solo Test Limite Org. Ejecuta como máximo un informe en la ventana preparada y la cierra al terminar. No instala tareas periódicas.',run:'Ejecutar un informe y cerrar',busy:'Ejecutando y cerrando la ventana…',done:'Informe confirmado. Ventana cerrada.',disabled:'Ventana cerrada; no se inició trabajo.',uncertain:'Resultado o cierre sin confirmar. Conserva el identificador para recuperar el mismo piloto.',id:'Identificador del piloto'},
 en:{title:'Unattended automation pilot',intro:'Test Limite Org only. Runs at most one report in the prepared window and closes it afterward. No periodic tasks are installed.',run:'Run one report and close',busy:'Running and closing the window…',done:'Report confirmed. Window closed.',disabled:'Window closed; no work started.',uncertain:'Result or closure unconfirmed. Keep the identifier to recover the same pilot.',id:'Pilot identifier'},
 fr:{title:'Pilote d’automatisation sans surveillance',intro:'Test Limite Org uniquement. Exécute au plus un rapport dans la fenêtre préparée puis la ferme. Aucune tâche périodique installée.',run:'Exécuter un rapport et fermer',busy:'Exécution et fermeture de la fenêtre…',done:'Rapport confirmé. Fenêtre fermée.',disabled:'Fenêtre fermée ; aucun travail démarré.',uncertain:'Résultat ou fermeture non confirmé. Conservez l’identifiant pour récupérer le même pilote.',id:'Identifiant du pilote'}
};
export default function UnattendedPilot(props){return props.orgId===org&&valid(props.userId)?<Pilot key={props.orgId+props.userId} {...props}/>:null;}
function Pilot({orgId,userId,language='es',request=authFetch}){
 const w=words[language]||words.es,key='geofield-unattended-pilot:'+orgId+':'+userId;
 const [operation,setOperation]=useState(()=>{try{return localStorage.getItem(key)||'';}catch{return '';}}),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[error,setError]=useState(false);
 const task=useRef(null);
 useEffect(()=>()=>task.current?.abort(),[]);
 async function run(e){
  e.preventDefault();if(task.current)return;setMessage('');setError(false);
  const id=(operation||crypto.randomUUID()).toLowerCase();const c=new AbortController();
  try{
   if(!valid(id)||navigator.onLine===false)throw Error();
   // Persist before POST. Reloads/retries reuse this identifier, never a new wake.
   localStorage.setItem(key,id);setOperation(id);task.current=c;setBusy(true);
   const response=await request('/api/automation-unattended',{method:'POST',cache:'no-store',signal:c.signal,headers:{'Content-Type':'application/json'},body:JSON.stringify({org_id:orgId,operation_id:id,action:'run_once'})});
   const value=await response.json();if(c.signal.aborted)return;
   if(!response.ok||value?.kind!=='unattended_pilot'||value.org_id!==orgId||value.user_id!==userId||value.operation_id!==id||value.closed!==true)throw Error();
   if(value.result?.state==='disabled'&&value.result.results?.length===0)setMessage(w.disabled);
   else if(value.result?.state==='bounded'&&value.result.results?.length===1&&value.result.results[0].state==='succeeded')setMessage(w.done);
   else throw Error();
  }catch{if(!c.signal.aborted){setError(true);setMessage(w.uncertain);}}
  finally{if(task.current===c){task.current=null;setBusy(false);}c.abort();}
 }
 return <section className="mx-auto my-6 max-w-7xl rounded-xl border bg-white p-4"><details><summary className="cursor-pointer font-semibold">{w.title}</summary><p className="my-3">{w.intro}</p><form onSubmit={run} className="space-y-3"><label className="block">{w.id}<input aria-label={w.id} className="block w-full rounded-lg border p-2" value={operation} maxLength={36} disabled={busy} onChange={e=>{setOperation(e.target.value);setMessage('');}}/></label><button className="rounded-lg border border-emerald-600 px-4 py-2 disabled:opacity-50" disabled={busy}>{busy?w.busy:w.run}</button></form>{message&&<p className={error?'mt-3 text-red-700':'mt-3'} role={error?'alert':'status'}>{message}</p>}</details></section>;
}
