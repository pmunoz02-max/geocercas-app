import {shiftCaptureTransport,assertShiftIdentity} from './shiftCaptureNative';
import {authFetch} from './authFetch';
import {captureScope,captureRecords,confirmCapture,captureFailure} from './shiftCaptureQueue';
import {capturePlansResponse,captureResponse} from '../../lib/shift-capture-responses.js';
import {validateShiftCapture} from '../../lib/shift-captures.js';
export function shiftCapturesClient(org,user,fetcher=authFetch){
 const scope=captureScope(org,user),deviceFetch=shiftCaptureTransport(org,user,fetcher);
 async function request(query,body,signal){
  if(signal?.aborted)throw new DOMException('Aborted','AbortError');
  assertShiftIdentity(org,user);if(navigator.onLine===false)throw Error('offline');
  const controller=new AbortController(),abort=()=>controller.abort();signal?.addEventListener('abort',abort,{once:true});if(signal?.aborted)abort();let timer;
  try{return await Promise.race([(async()=>{const r=await deviceFetch('/api/shift-captures'+(body?'':'?'+new URLSearchParams({org_id:org,...query})),{method:body?'POST':'GET',cache:'no-store',signal:controller.signal,headers:{...(body?{'Content-Type':'application/json'}:{}),'x-shifts-user':user},...(body?{body:JSON.stringify(body)}:{})});const v=await r.json();if(!r.ok)throw Object.assign(Error(v?.error||'request_failed'),{status:r.status});return v;})(),new Promise((_,reject)=>{timer=setTimeout(()=>{controller.abort();reject(Error('uncertain_result'));},30000);})]);}finally{clearTimeout(timer);signal?.removeEventListener('abort',abort);}
 }
 return {
  async plans(signal){const all=[],ids=new Set(),cursors=new Set();let cursor,enabled;
   for(let page=0;page<20;page++){const v=capturePlansResponse(await request({mode:'plans',...(cursor?{cursor}:{})},null,signal),org,user);if(enabled!==undefined&&enabled!==v.enabled)throw Error('invalid_response');enabled=v.enabled;
    for(const p of v.items){if(ids.has(p.id))throw Error('incomplete_list');ids.add(p.id);all.push(p);}
    if(!v.has_more)return {items:all,enabled};if(cursors.has(v.next_cursor))throw Error('incomplete_list');cursors.add(v.next_cursor);cursor=v.next_cursor;
   }throw Error('incomplete_list');
  },
  async sync(row,signal){
   if(row.scope!==scope||row.body.org_id!==org)throw Error('identity_changed');
   assertShiftIdentity(org,user);const current=(await captureRecords(scope)).find(x=>x.body.operation_id===row.body.operation_id);
   if(!current||current.state!=='pending')return current;
   const body=validateShiftCapture(current.body);if(body.org_id!==org||body.operation_id!==row.body.operation_id)throw Error('identity_changed');const options={shift:body.data.shift_plan_id,operation:body.operation_id,data:body.data};
   try{let v;try{v=await request({operation_id:body.operation_id},null,signal);}catch(e){if(e.status!==404)throw e;v=await request(null,body,signal);}
    captureResponse(v,org,user,options);assertShiftIdentity(org,user);try{return await confirmCapture(scope,body.operation_id,v);}catch{throw Error('confirmation_storage_failed');}
   }catch(e){try{await captureFailure(scope,body.operation_id,e.message);}catch{/* The durable original remains pending; do not replace the transport/confirmation error. */}throw e;}
  },
  async history(shift,signal){return captureResponse(await request({shift_plan_id:shift},null,signal),org,user,{shift});}
 };
}
