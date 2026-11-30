import {authFetch} from './authFetch';
import {shiftScope,shiftPending,reserveShiftCommand,confirmShiftCommand,archiveShiftCommand,archivedShiftCommands} from './shiftJournal';
export function shiftsClient(org,user){
 const scope=shiftScope(org,user);
 async function request(path,query={},body=null,signal){
  if(window.AndroidBridge||window.Android)throw Error('web_manager_required');
  const abort=new AbortController(),stop=()=>abort.abort();signal?.addEventListener('abort',stop,{once:true});if(signal?.aborted)stop();let timer;
  const deadline=new Promise((_,reject)=>{timer=setTimeout(()=>{reject(Error(body?'uncertain_result':'read_timeout'));abort.abort();},35000);});
  try{return await Promise.race([(async()=>{const r=await authFetch(path+(body?'':'?'+new URLSearchParams({...query,org_id:org})),{...(body?{method:'POST',body:JSON.stringify(body)}:{}),signal:abort.signal,headers:{'Content-Type':'application/json',[path==='/api/shifts'?'x-shifts-user':'x-operations-user']:user}});const data=await r.json();if(!r.ok){const e=Error(data.error||'request_failed');e.status=r.status;throw e;}return data;})(),deadline]);}
  finally{clearTimeout(timer);signal?.removeEventListener('abort',stop);}
 }
 function scoped(page){if(page?.schema_version!==1||page.kind!=='planned_schedule_only'||(page.shift&&page.shift.org_id!==org)||(page.items?.some(x=>x.org_id!==org)))throw Error('invalid_response');return page;}
 async function collect(path,query,signal,shift=false){const all=[],ids=new Set(),cursors=new Set();let cursor=null;for(let n=0;n<20;n++){const p=await request(path,{...query,...(cursor?{cursor}:{})},null,signal);if(shift)scoped(p);if(!Array.isArray(p.items)||p.items.length>100||all.length+p.items.length>2000)throw Error('incomplete_list');for(const item of p.items){if(!item.id||ids.has(item.id))throw Error('incomplete_list');ids.add(item.id);all.push(item);}if(!p.next_cursor){if(p.has_more===true)throw Error('incomplete_list');return {items:all,settings:p.settings,manager:p.manager};}if(!p.items.length||cursors.has(p.next_cursor)||(shift&&p.has_more!==true))throw Error('incomplete_list');cursors.add(p.next_cursor);cursor=p.next_cursor;}throw Error('incomplete_list');}
 async function send(command,signal,resume){
  const [o,u]=JSON.parse(command.scope);if(o!==org||u!==user||command.body.org_id!==org)throw Error('identity_changed');
  try{const r=scoped(await request('/api/shifts',{},command.body,signal));if(!r.shift||r.shift.id!==command.body.data.id||!Number.isSafeInteger(r.shift.version)||r.shift.version<1)throw Error('invalid_response');try{await confirmShiftCommand(scope,command.body.operation_id);}catch{throw Error('uncertain_result');}return r.shift;}
  catch(e){if(!resume&&[400,401,403,404,409,422].includes(e.status)&&e.message!=='operation_conflict')await confirmShiftCommand(scope,command.body.operation_id);throw e;}
 }
 return {
  pending:()=>shiftPending(scope),archives:()=>archivedShiftCommands(scope),archive:()=>archiveShiftCommand(scope),
  setup:async signal=>{const [people,orders]=await Promise.all([collect('/api/operations',{mode:'setup',kind:'people'},signal),collect('/api/operations',{mode:'orders'},signal)]);if(orders.manager!==true)throw Error('forbidden');if(orders.items.some(o=>o.org_id!==org))throw Error('invalid_response');return {people:people.items,orders:orders.items,settings:orders.settings};},
  list:async(cursor,signal)=>{const p=scoped(await request('/api/shifts',{mode:'plans',...(cursor?{cursor}:{})},null,signal));if(!Array.isArray(p.items)||p.items.length>100||typeof p.has_more!=='boolean'||p.has_more!==!!p.next_cursor)throw Error('invalid_response');return p;},
  detail:async(id,signal)=>{const p=scoped(await request('/api/shifts',{mode:'plan',id},null,signal));if(!p.shift||p.shift.id!==id)throw Error('invalid_response');const e=await collect('/api/shifts',{mode:'events',id},signal,true);if(e.items.length!==p.shift.version||e.items.some((v,i)=>v.shift_id!==id||v.version!==i+1)||e.items.at(-1)?.after_state?.version!==p.shift.version)throw Error('history_changed');return {shift:p.shift,events:e.items};},
  write:async(action,data,signal)=>{if(navigator.onLine===false)throw Error('offline');const body={org_id:org,operation_id:crypto.randomUUID(),action,data};let reservation;try{reservation=await reserveShiftCommand(scope,body);}catch{throw Error('storage_failed');}if(reservation.existing)throw Error('pending_command');return send(reservation.command,signal,false);},
  retry:async signal=>{if(navigator.onLine===false)throw Error('offline');const command=await shiftPending(scope);if(!command)throw Error('no_pending_command');return send(command,signal,true);}
 };
}
