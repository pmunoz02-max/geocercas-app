// Manual read through Android's current credential; never receives or exports that credential.
export function nativeTrackingHealth({orgId,userId,signal,target=globalThis.window,timeoutMs=22000}) {
 const bridge=target?.AndroidBridge||target?.Android;
 if(target?.location?.hostname!=='preview.tugeocercas.com'||typeof bridge?.trackingHealthRequest!=='function')
  return Promise.reject(Object.assign(Error('android_update_required'),{status:426}));
 const matches=()=>{try{const s=JSON.parse(bridge.formsIdentity());return s.org===orgId&&s.user===userId;}catch{return false;}};
 if(!matches())return Promise.reject(Error('health_context_changed'));
 return new Promise((resolve,reject)=>{
  const id=target.crypto.randomUUID();let timer,finished=false;
  const end=(error,value)=>{if(finished)return;finished=true;clearTimeout(timer);target.removeEventListener('geofield-tracking-health',receive);signal?.removeEventListener('abort',abort);error?reject(error):resolve(value);};
  const abort=()=>end(Error('health_aborted'));
  const receive=event=>{if(event.detail?.id!==id)return;
   try{const v=event.detail;if(!matches())throw Error('health_context_changed');
    if(!v||Object.keys(v).length!==3||!['id','status','body'].every(k=>Object.hasOwn(v,k))||!Number.isInteger(v.status)||v.status<100||v.status>599||typeof v.body!=='string'||v.body.length>8192)throw Error('invalid_tracker_health');
    end(null,{ok:v.status>=200&&v.status<300,status:v.status,text:async()=>v.body});
   }catch(error){end(error);}
  };
  if(signal?.aborted){abort();return;}
  target.addEventListener('geofield-tracking-health',receive);signal?.addEventListener('abort',abort,{once:true});
  timer=setTimeout(()=>end(Error('tracker_health_unavailable')),timeoutMs);
  try{bridge.trackingHealthRequest(id,orgId,userId);}catch{end(Error('tracker_health_unavailable'));}
 });
}
