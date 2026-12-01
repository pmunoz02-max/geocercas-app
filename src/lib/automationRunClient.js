import {authFetch} from './authFetch';
import {uuid} from '../../lib/automation-primitives.js';
import {automationPublicManifest} from './automationHistoryClient';
export function automationRunClient(org,user,request=authFetch){return async(job,operation,format,signal)=>{
 if(window.AndroidBridge||window.Android)throw Error('forbidden');if(navigator.onLine===false)throw Error('offline');
 if(!uuid(org)||!uuid(user)||!uuid(job)||!uuid(operation)||!['csv','xlsx'].includes(format))throw Error('invalid_request');
 const controller=new AbortController(),stop=()=>controller.abort();if(signal?.aborted)throw Error('aborted');signal?.addEventListener('abort',stop,{once:true});let timer;
 try{return await Promise.race([(async()=>{const r=await request('/api/automation-worker',{method:'POST',cache:'no-store',signal:controller.signal,headers:{'Content-Type':'application/json','x-automation-user':user},body:JSON.stringify({org_id:org,job_id:job,operation_id:operation,action:'run'})});const v=await r.json();if(!r.ok){const e=Error(v.error||'run_failed');e.status=r.status;throw e;}
 if(!v||Object.keys(v).sort().join(',')!=='artifact,job_id,kind,operation_id,org_id,schema_version,state,user_id'||v.kind!=='automation_run'||v.operation_id!==operation||v.state!=='succeeded')throw Error('invalid_response');
 return automationPublicManifest({schema_version:v.schema_version,kind:'automation_artifact',org_id:v.org_id,user_id:v.user_id,job_id:v.job_id,artifact:v.artifact},org,user,job,format);
 })(),new Promise((_,reject)=>{timer=setTimeout(()=>{controller.abort();reject(Error('run_timeout'));},65000);})]);}finally{clearTimeout(timer);signal?.removeEventListener('abort',stop);}
};}
