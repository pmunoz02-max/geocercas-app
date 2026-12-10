export const SHIFT_CAPTURE_OFFLINE='/shift-captures-offline.html';
export function checkShiftCaptureShell(worker,type='GEOFIELD_CHECK_SHIFT_CAPTURE_SHELL',timeout=2500){return new Promise((resolve,reject)=>{
 if(!worker){reject(Error('offline_unavailable'));return;}const channel=new MessageChannel(),timer=setTimeout(()=>{channel.port1.close();reject(Error('offline_unavailable'));},timeout);
 channel.port1.onmessage=e=>{clearTimeout(timer);channel.port1.close();const v=e.data;if(v?.protocol!=='shift-capture-shell-1'||!/^geofield-operations-shell-v\d+$/.test(v.cache)){reject(Error('offline_unavailable'));return;}resolve(v);};worker.postMessage({type},[channel.port2]);
});}
export async function prepareShiftCaptureShell({timeout=30000}={}){
 if(location.hostname!=='preview.tugeocercas.com'||!navigator.serviceWorker)throw Error('offline_unavailable');
 const sw=navigator.serviceWorker,registration=await sw.register('/operations-sw.js',{scope:'/',updateViaCache:'none'});await registration.update();const deadline=Date.now()+timeout;
 while(Date.now()<deadline){
  if(registration.waiting)registration.waiting.postMessage({type:'GEOFIELD_ACTIVATE_FORMS_SHELL'});
  if(sw.controller)try{const v=await checkShiftCaptureShell(sw.controller,'GEOFIELD_PREPARE_SHIFT_CAPTURE_SHELL',Math.min(12000,Math.max(1,deadline-Date.now())));if(v.ready)return {ready:true};}catch{}
  await new Promise(resolve=>setTimeout(resolve,100));
 }throw Error('offline_unavailable');
}
