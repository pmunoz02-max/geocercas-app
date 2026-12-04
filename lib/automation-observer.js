import {triggerQuery,triggerResponse} from './automation-trigger.js';
import {uuid} from './automation-primitives.js';

export const observerOrigin='https://preview.tugeocercas.com';
const instant=v=>Date.parse(v);
export function assessHealth(value,org,user,now=Date.now()){
 const h=triggerResponse(value,triggerQuery({org_id:org,mode:'health'}),user);
 const age=now-instant(h.queried_at);
 if(!Number.isFinite(now)||age>60000||age< -30000)throw Error('stale_or_clock_skew');
 const signals=[...h.signals];
 if(h.runs_truncated)signals.push('infrastructure_history_truncated');
 const state=signals.length?'review':!h.state.scheduler_active?'inactive':h.state.authorization_ready?'ready':'limited';
 return {state,signals,queried_at:h.queried_at,window_start:h.window_start,
  scheduler_active:h.state.scheduler_active,authorization_ready:h.state.authorization_ready,
  ticks_inspected:h.ticks_inspected,receipt_discrepancies:h.receipt_discrepancies,
  infrastructure_runs:h.runs.length,history_truncated:h.runs_truncated,
  continuous_monitoring:false};
}

export async function observeOnce({org,user,token,fetchImpl=fetch,now=Date.now,signal,timeoutMs=25000}){
 // Fixed Preview origin. Never follow redirects carrying a credential.
 const q=triggerQuery({org_id:org,mode:'health'});
 if(!uuid(user)||typeof token!=='string'||!token||token.length>8192||/\s/.test(token))throw Error('invalid_observer_credentials');
 const c=new AbortController(),stop=()=>c.abort();signal?.addEventListener('abort',stop,{once:true});
 let timer,onAbort;const aborted=new Promise((_,reject)=>{onAbort=()=>reject(Error('observer_aborted'));c.signal.addEventListener('abort',onAbort,{once:true});});
 const deadline=new Promise((_,reject)=>{timer=setTimeout(()=>{reject(Error('observer_timeout'));c.abort();},timeoutMs);});
 try{
  if(signal?.aborted)throw Error('observer_aborted');
  return await Promise.race([deadline,aborted,(async()=>{
   const response=await fetchImpl(observerOrigin+'/api/automation-trigger?'+new URLSearchParams({org_id:q.org,mode:'health'}),
    {method:'GET',redirect:'error',cache:'no-store',signal:c.signal,headers:{Authorization:'Bearer '+token,'x-automation-user':user,Accept:'application/json'}});
   if(!response.ok){const e=Error([401,403].includes(response.status)?'observer_forbidden':'observer_read_failed');e.status=response.status;throw e;}
   if(Number(response.headers?.get?.('content-length')||0)>131072)throw Error('observer_payload_limit');
   if(!response.body?.getReader)throw Error('observer_body_unavailable');
   const reader=response.body.getReader(),chunks=[];let bytes=0;
   try{while(true){const r=await reader.read();if(r.done)break;bytes+=r.value.byteLength;if(bytes>131072)throw Error('observer_payload_limit');chunks.push(r.value);}}
   finally{reader.releaseLock();}
   const raw=new Uint8Array(bytes);let offset=0;for(const chunk of chunks){raw.set(chunk,offset);offset+=chunk.byteLength;}
   if(c.signal.aborted)throw Error('observer_aborted');
   return assessHealth(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(raw)),q.org,user,now());
  })()]);
 }finally{clearTimeout(timer);c.signal.removeEventListener('abort',onAbort);c.abort();signal?.removeEventListener('abort',stop);}
}

export async function runObserver({samples=1,intervalMs=60000,read,sleep=ms=>new Promise(r=>setTimeout(r,ms)),now=Date.now,onSample=()=>{}}){
 if(!Number.isInteger(samples)||samples<1||samples>12||!Number.isInteger(intervalMs)||intervalMs<60000||intervalMs>300000||typeof read!=='function')throw Error('invalid_observer_limits');
 const records=[];let failures=0;
 for(let index=0;index<samples;index++){
  if(index)await sleep(intervalMs);
  const checked_at=new Date(now()).toISOString();let record;
  try{record={index,checked_at,read_ok:true,diagnostic:await read()};failures=0;}
  catch(e){failures++;record={index,checked_at,read_ok:false,error:['observer_forbidden','observer_timeout','stale_or_clock_skew','observer_payload_limit','observer_aborted'].includes(e.message)?e.message:'observer_read_failed'};}
  records.push(record);await onSample(record);
  if(record.error==='observer_forbidden'||record.error==='observer_aborted'||failures>=3)break;
 }
 return {protocol:'geofield-observer-run-1',origin:observerOrigin,samples_requested:samples,
  samples_recorded:records.length,interval_ms:intervalMs,records,
  complete:records.length===samples,continuous_monitoring:false,actions_executed:0};
}
