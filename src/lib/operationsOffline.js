// Durable, identity-scoped Operations drafts. Acknowledgment and projection commit together.
export const OPERATIONS_DB='geofield-operations-v1';
const NAME=OPERATIONS_DB;
async function db(){return new Promise((resolve,reject)=>{const r=indexedDB.open(NAME,1);r.onupgradeneeded=()=>r.result.createObjectStore('records',{keyPath:'key'});r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});}
export const operationsScope=(org,user)=>{if(!org||!user)throw Error('identity_required');return org+':'+user;};
async function tx(mode,run){const d=await db();try{return await new Promise((resolve,reject)=>{const t=d.transaction('records',mode),s=t.objectStore('records');let result;run(s,v=>{result=v;});t.oncomplete=()=>resolve(result);t.onerror=()=>reject(t.error);t.onabort=()=>reject(t.error||Error('storage_failed'));});}finally{d.close();}}
export async function records(scope){return tx('readonly',(s,done)=>{const r=s.getAll();r.onsuccess=()=>done(r.result.filter(x=>x.scope===scope).sort((a,b)=>(a.sessionKey&&a.sessionKey===b.sessionKey?(a.body.action==='start'?0:a.body.data.expected_version)-(b.body.action==='start'?0:b.body.data.expected_version):0)||a.created-b.created||a.key.localeCompare(b.key)));});}
export async function retainOperationsOnLogout(){return tx('readwrite',(s,done)=>{let retained=false;const r=s.openCursor();r.onsuccess=()=>{const c=r.result;if(!c){done(retained);return;}if(['operation','archive'].includes(c.value.type))retained=true;else c.delete();c.continue();};});}
export async function cacheOperations(scope,id,value){return tx('readwrite',s=>s.put({key:scope+':cache:'+id,scope,type:'cache',id,value}));}
export async function cachedOperations(scope,id){return tx('readonly',(s,done)=>{const r=s.get(scope+':cache:'+id);r.onsuccess=()=>done(r.result?.value);});}
export async function queueOperation(scope,body,photos=[],orderId=body.data.work_order_id){
 const org=scope.split(':')[0];if(body.org_id!==org||!body.operation_id)throw Error('identity_changed');
 const row={key:scope+':op:'+body.operation_id,scope,type:'operation',orderId,sessionKey:body.data.session_id||(['start','pause','resume','finish'].includes(body.action)?body.data.id:null),body:structuredClone(body),photos:structuredClone(photos),state:'pending',created:Date.now(),revision:crypto.randomUUID()};
 await tx('readwrite',(s)=>s.add(row));return row;
}
export async function markOperation(row,state,error){return tx('readwrite',s=>{const r=s.get(row.key);r.onsuccess=()=>{if(r.result?.revision===row.revision)s.put({...r.result,state,error});};});}
export async function acknowledgeOperation(row,response){return tx('readwrite',s=>{const r=s.get(row.key);r.onsuccess=()=>{if(r.result?.revision!==row.revision)return;
 // Photos remain durable until every separate attachment is acknowledged.
 if(row.photos.length)s.put({...r.result,state:'photos',response});else s.delete(row.key);
 if(response.session){const key=row.scope+':cache:session:'+response.session.work_order_id;const saved=s.get(key);saved.onsuccess=()=>{if((saved.result?.value?.version||0)<=response.session.version)s.put({key,scope:row.scope,type:'cache',id:'session:'+response.session.work_order_id,value:response.session});};}
};});}
export async function acknowledgePhoto(row,id){return tx('readwrite',s=>{const r=s.get(row.key);r.onsuccess=()=>{if(r.result?.revision!==row.revision)return;const photos=r.result.photos.filter(x=>x.id!==id);if(photos.length)s.put({...r.result,photos});else s.delete(row.key);};});}
export async function exportOperation(row){return JSON.stringify({scope:row.scope,body:row.body,photos:row.photos,state:row.state,error:row.error},null,2);}
// One scope lock across tabs prevents racing a local version chain; SQL remains authoritative.
export async function flushOperations(scope,api,isCurrent=()=>true){
 const run=async()=>{for(const row of (await records(scope)).filter(x=>x.type==='operation')){
  if(!isCurrent())return;
  if(row.state==='conflict'||row.state==='denied')return;
  try{
   let current=row;
   if(row.state!=='photos'){const response=await api(row.body);if(!isCurrent())return;await acknowledgeOperation(row,response);current={...row,state:'photos',response};}
   for(const p of current.photos){if(!isCurrent())return;await api({org_id:row.body.org_id,operation_id:p.operation_id,action:'attach_photo',data:{id:p.id,progress_id:row.body.data.id,photo:p.photo}});if(!isCurrent())return;await acknowledgePhoto(row,p.id);}
  }catch(e){if(isCurrent()&&[400,403,404,409,422].includes(e.status))await markOperation(row,e.status===409?'conflict':'denied',e.code);throw e;}
 }};
 if(globalThis.navigator?.locks)return navigator.locks.request('operations:'+scope,run);
 return run();
}
export function projectOperationsSession(confirmed,rows,user,order){
 let value=confirmed?{...confirmed}:null;
 for(const row of rows.filter(x=>x.state!=='photos'&&x.body.data.work_order_id===order)){
  const {action,data}=row.body;
  if(action==='start'&&!value)value={id:data.id,actor_id:user,work_order_id:order,version:1,state:'active',device_pending:true};
  else if(value&&data.expected_version===value.version&&(data.session_id===value.id||data.id===value.id)){
   value={...value,version:value.version+1,device_pending:true};
   if(action==='pause')value.state='paused';else if(action==='resume')value.state='active';else if(action==='finish')value.state='completed';
  }
 }
 return value;
}
// Explicit conflict resolution archives the whole order chain; it never deletes evidence.
export async function archiveOperationsOrder(scope,order,operation){return tx('readwrite',s=>{const r=s.openCursor();r.onsuccess=()=>{const c=r.result;if(!c)return;const row=c.value;if(row.scope===scope&&row.type==='operation'&&(order!==undefined?(row.orderId||row.body.data.work_order_id)===order:row.body.operation_id===operation))c.update({...row,type:'archive',state:'archived',revision:crypto.randomUUID(),archived_at:new Date().toISOString()});c.continue();};});}
