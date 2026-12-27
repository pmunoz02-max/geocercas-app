// No storage, auth, data mutation, worker messages or page reloads here.
export function createOperationsUpdateMonitor({sw,host,events,online=()=>true,clock=Date.now,onState}){
 if(host!=='preview.tugeocercas.com'||!sw)return {check:async()=>{},stop:()=>{}};
 let live=true,registration=null,inflight=null,last=-Infinity;
 const watched=new Map();
 const publish=value=>{if(live)onState(value);};
 function state(){if(registration?.waiting)publish('waiting');else if(registration?.installing)publish('installing');else publish('current');}
 function watch(){
  const worker=registration?.installing;
  if(worker&&!watched.has(worker)){const changed=()=>{state();if(worker.state==='redundant'&&!registration?.waiting)publish('error');};watched.set(worker,changed);worker.addEventListener('statechange',changed);}
  state();
 }
 async function check(force=false){
  if(!live||inflight||!online()||!force&&clock()-last<60000)return inflight;
  last=clock();inflight=(async()=>{try{
   if(!registration){registration=await sw.register('/operations-sw.js',{scope:'/',updateViaCache:'none'});if(!live)return;registration.addEventListener('updatefound',watch);watch();}
   await registration.update();if(live)watch();
  }catch{publish(registration?.waiting?'waiting':'error');}finally{inflight=null;}})();return inflight;
 }
 const wake=()=>void check();for(const type of ['focus','online','pageshow'])events.addEventListener(type,wake);
 void check();
 return {check:()=>check(true),stop(){live=false;for(const type of ['focus','online','pageshow'])events.removeEventListener(type,wake);registration?.removeEventListener('updatefound',watch);for(const [worker,fn]of watched)worker.removeEventListener('statechange',fn);}};
}
export const operationsUpdateWords={
 es:{waiting:'Hay una actualización de GeoField preparada. Guarda los cambios y espera a que terminen los envíos. Después cierra todas las pestañas y ventanas de GeoField, incluida la app Android, y vuelve a abrir con conexión. No se recargará automáticamente ni se borrarán los registros guardados en este dispositivo.',installing:'Preparando una actualización segura. Puedes continuar trabajando.',error:'No se pudo preparar la actualización. Puedes seguir usando esta versión y volver a comprobar con conexión.',check:'Comprobar actualización'},
 en:{waiting:'A GeoField update is ready. Save your changes and wait for transfers to finish. Then close every GeoField tab and window, including the Android app, and reopen while online. No automatic reload will occur and records saved on this device will be kept.',installing:'Preparing a safe update. You can keep working.',error:'The update could not be prepared. Keep using this version and check again while online.',check:'Check for updates'},
 fr:{waiting:'Une mise à jour de GeoField est prête. Enregistrez vos modifications et attendez la fin des envois. Fermez ensuite tous les onglets et fenêtres GeoField, y compris l’application Android, puis rouvrez avec une connexion. Aucun rechargement automatique et aucun effacement des données enregistrées sur cet appareil.',installing:'Préparation d’une mise à jour sûre. Vous pouvez continuer à travailler.',error:'La mise à jour n’a pas pu être préparée. Vous pouvez continuer à utiliser cette version et vérifier à nouveau avec une connexion.',check:'Vérifier les mises à jour'}
};
