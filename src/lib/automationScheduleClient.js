import {authFetch} from './authFetch';
import {uuid,instant} from '../../lib/automation-primitives.js';
import {scheduleCommand,scheduleItem,scheduleReceipt,scheduleDetail} from '../../lib/automation-schedules.js';
export {scheduleCommand};
export function localScheduleInstant(value){
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value))throw Error('dates');
 const date=new Date(value),same=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}T${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`===value;
 if(!Number.isFinite(+date)||!same(date)||[-120,-60,60,120].some(m=>same(new Date(+date+m*60000))))throw Error('dates');
 return instant(date.toISOString()).text;
}
export function createScheduleCommand(template,due,expires,now=Date.now()){
 const command=scheduleCommand({action:'create',template_job_id:template,due_at:localScheduleInstant(due),expires_at:localScheduleInstant(expires)}),delta=Date.parse(command.due_at)-now;
 if(delta<60000||delta>90*86400000)throw Error('dates');return command;
}
export function schedulePage(v,org,user,previous={}){try{
 if(!v||Object.keys(v).sort().join(',')!=='execution_enabled,has_more,items,kind,next_cursor,org_id,schema_version,snapshot_at,user_id'||v.schema_version!==1||v.kind!=='automation_schedule_list'||v.org_id!==org||v.user_id!==user||v.execution_enabled!==false||instant(v.snapshot_at).text!==v.snapshot_at||previous.snapshot&&previous.snapshot!==v.snapshot_at||!Array.isArray(v.items)||v.items.length>50||typeof v.has_more!=='boolean'||v.has_more!==(v.next_cursor!==null)||v.has_more&&(v.items.length!==50||typeof v.next_cursor!=='string'||v.next_cursor.length>1024||!/^[A-Za-z0-9_-]+$/.test(v.next_cursor)))throw Error();
 const ids=new Set(),ops=new Set();let last=previous.after;for(const s of v.items){scheduleItem(s,org);if(ids.has(s.id)||ops.has(s.operation_id)||s.created_at>v.snapshot_at||last&&(s.created_at>last.created_at||s.created_at===last.created_at&&s.id>=last.id))throw Error();ids.add(s.id);ops.add(s.operation_id);last=s;}return v;
 }catch{throw Error('invalid_response');}}
export function automationScheduleClient(org,user,request=authFetch){
 async function call(query,body,signal){
  if(window.AndroidBridge||window.Android)throw Error('forbidden');if(navigator.onLine===false)throw Error('offline');if(!uuid(org)||!uuid(user))throw Error('invalid_request');
  const c=new AbortController(),stop=()=>c.abort();if(signal?.aborted)throw Object.assign(Error('aborted'),{name:'AbortError'});signal?.addEventListener('abort',stop,{once:true});let timer;
  try{return await Promise.race([(async()=>{const r=await request('/api/automation-schedules'+(body?'':'?'+new URLSearchParams({org_id:org,...query})),{method:body?'POST':'GET',cache:'no-store',signal:c.signal,headers:{'x-automation-user':user,...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});const v=await r.json();if(!r.ok){const e=Error(v.error||'request_failed');e.status=r.status;throw e;}return v;})(),new Promise((_,reject)=>{timer=setTimeout(()=>{c.abort();reject(Error(body?'uncertain_result':'read_timeout'));},35000);})]);}finally{clearTimeout(timer);signal?.removeEventListener('abort',stop);}
 }
 return {
  write:async(operation,command,signal)=>{if(!uuid(operation))throw Error('invalid_request');const canonical=scheduleCommand(command);return scheduleReceipt(await call(null,{org_id:org,operation_id:operation,command:canonical},signal),org,user,{operation,command:canonical});},
  list:async(options={},signal)=>schedulePage(await call(options.cursor?{cursor:options.cursor}:{},null,signal),org,user,options),
  detail:async(id,signal)=>{if(!uuid(id))throw Error('invalid_request');return scheduleDetail(await call({mode:'schedule',id},null,signal),org,user,id);},
  operation:async(id,signal)=>{if(!uuid(id))throw Error('invalid_request');return scheduleReceipt(await call({mode:'operation',id},null,signal),org,user,{operation:id});}
 };
}
