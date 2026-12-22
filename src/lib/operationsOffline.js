import {permanentOperationsError} from './operationsErrors';
import {serializeOperationExport} from './operationsExport';
export {readOperationExport} from './operationsExport';
// Durable, identity-scoped Operations drafts. Acknowledgment and projection commit together.
import {classifyOperationDependencies,operationDependsOn,operationQueueBlocker,participantOrdersForScope,validatedDependencyContext} from './operationsDependencies';
import {operationRecordReceiptValid,validateOperationRecordReceipt,validateOperationsReceipt} from './operationsReceipts';
import {normalizeHistoricalOperation,archivedPrerequisiteBlocker,localArchiveOptions,appendLocalArchiveDecision} from './operationsHistory';
export {normalizeHistoricalOperation} from './operationsHistory';
export {classifyOperation,classifyOperationDependencies,operationDependencyKey,operationDependsOn,operationQueueBlocker} from './operationsDependencies';
export const OPERATIONS_DB='geofield-operations-v1';
const NAME=OPERATIONS_DB;
async function db(){return new Promise((resolve,reject)=>{const r=indexedDB.open(NAME,1);r.onupgradeneeded=()=>r.result.createObjectStore('records',{keyPath:'key'});r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});}
export const operationsScope=(org,user)=>{if(!org||!user)throw Error('identity_required');return org+':'+user;};
async function tx(mode,run){const d=await db();try{return await new Promise((resolve,reject)=>{const t=d.transaction('records',mode),s=t.objectStore('records');let result;const fail=error=>{reject(error);t.abort();};run(s,v=>{result=v;},fail);t.oncomplete=()=>resolve(result);t.onerror=()=>reject(t.error);t.onabort=()=>reject(t.error||Error('storage_failed'));});}finally{d.close();}}
export async function records(scope){return tx('readonly',(s,done)=>{const r=s.getAll();r.onsuccess=()=>done(r.result.filter(x=>x.scope===scope).sort((a,b)=>(a.sessionKey&&a.sessionKey===b.sessionKey?(a.body.action==='start'?0:a.body.data.expected_version)-(b.body.action==='start'?0:b.body.data.expected_version):0)||a.created-b.created||a.key.localeCompare(b.key)));});}
export async function retainOperationsOnLogout(){return tx('readwrite',(s,done)=>{let retained=false;const r=s.openCursor();r.onsuccess=()=>{const c=r.result;if(!c){done(retained);return;}if(['operation','archive'].includes(c.value.type))retained=true;else c.delete();c.continue();};});}
export async function cacheOperations(scope,id,value){return tx('readwrite',s=>s.put({key:scope+':cache:'+id,scope,type:'cache',id,value}));}
export async function cachedOperations(scope,id){return tx('readonly',(s,done)=>{const r=s.get(scope+':cache:'+id);r.onsuccess=()=>{if(id?.startsWith('crew:')){done(crewCacheValue(r.result,scope,id.slice(5))?r.result.value:undefined);return;}if(!id?.startsWith('session:')){done(r.result?.value);return;}const direct=sessionCacheValue(r.result,scope,id)?r.result:null;if(id.split(':').length===3){done(direct?.value);return;}const all=s.getAll();all.onsuccess=()=>{const suffix=id.slice(8),matches=all.result.filter(row=>row.type==='cache'&&row.scope===scope&&row.id?.startsWith('session:')&&sessionCacheValue(row,scope,row.id)&&(row.value.id===suffix||row.value.work_order_id===suffix));const collision=direct&&(direct.value.id===suffix?matches.some(row=>row.value.id!==suffix&&row.value.work_order_id===suffix):matches.some(row=>row.value.id===suffix&&row.value.work_order_id!==suffix));if(collision){done(undefined);return;}if(direct){done(direct.value);return;}const identities=new Set(matches.map(row=>row.value.id));if(identities.size!==1){done(undefined);return;}done(matches.reduce((best,row)=>!best||row.value.version>best.value.version?row:best,null)?.value);};};});}
export async function cachedOperationsSession(scope,order,session){return tx('readonly',(s,done)=>{const r=s.getAll();r.onsuccess=()=>{const matches=matchingSessions(r.result,scope,session,order);done(matches.reduce((best,row)=>!best||row.value.version>best.value.version?row:best,null)?.value);};});}
function operationRow(scope,body,photos,orderId){
 const org=typeof scope==='string'?scope.split(':')[0]:null;if(!org||body?.org_id!==org||!body.operation_id)throw Error('identity_changed');
 return {key:scope+':op:'+body.operation_id,scope,type:'operation',orderId,sessionKey:body.data?.session_id||(['start','pause','resume','finish'].includes(body.action)?body.data?.id:null),body:structuredClone(body),photos:structuredClone(photos),state:'pending',created:Date.now(),revision:crypto.randomUUID()};
}
function stable(value){
 if(Array.isArray(value))return '['+value.map(stable).join(',')+']';
 if(value&&typeof value==='object')return '{'+Object.keys(value).sort().map(key=>JSON.stringify(key)+':'+stable(value[key])).join(',')+'}';
 return JSON.stringify(value)??'undefined';
}
const stablePhotos=photos=>JSON.stringify((photos||[]).map(stable).sort());
function existingOperation(row,candidate,photos){
 if(row?.scope!==candidate.scope||row.body?.operation_id!==candidate.body.operation_id||row.body?.org_id!==candidate.body.org_id)return {queued:false,blocker:{row,reason:'conflict',code:'identity_changed'}};
 if(row.type==='archive')return {queued:false,blocker:{row,reason:'archived',code:'operation_archived'}};
 if(stable(row.body)!==stable(candidate.body)||stablePhotos(row.photos)!==stablePhotos(photos))return {queued:false,blocker:{row,reason:'conflict',code:'operation_conflict'}};
 if(['conflict','denied'].includes(row.state))return {queued:false,row,existing:true,blocker:{row,reason:row.state}};
 return {queued:true,row,existing:true};
}
const object=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
const identifier=value=>typeof value==='string'&&value.trim().length>0;
const verifiedVersion=value=>Number.isSafeInteger(value)&&value>0?value:null;
const versionIdentity=(value,org)=>object(value)&&(value.org_id===undefined||value.org_id===org);
const scopeIdentity=scope=>{if(typeof scope!=='string')return null;const index=scope.indexOf(':');return index>0&&index<scope.length-1?{org:scope.slice(0,index),user:scope.slice(index+1)}:null;};
const cacheRecord=(records,scope,id)=>records.find(row=>row?.key===scope+':cache:'+id&&row.scope===scope&&row.type==='cache'&&row.id===id);
const validCacheRecord=(record,scope)=>!!record&&record.scope===scope&&record.type==='cache'&&record.key===scope+':cache:'+record.id;
function crewCacheData(scope,crew){
 const identity=scopeIdentity(scope);
 if(!identity||!object(crew)||!identifier(crew.id)||!verifiedVersion(crew.version)||(crew.org_id!==undefined&&crew.org_id!==identity.org))return null;
 return {...crew,org_id:identity.org};
}
const crewCacheValue=(record,scope,id)=>validCacheRecord(record,scope)&&record.id==='crew:'+id&&!!crewCacheData(scope,record.value)&&record.value.id===id;
function mergeCrew(current,incoming){
 const old=crewCacheData(current?.scope,current?.value),next=object(incoming)?Object.fromEntries(Object.entries(incoming).filter(([,value])=>value!==undefined)):null;
 if(!next)return old;
 if(!old||old.id!==next.id||old.org_id!==next.org_id)return next;
 if(old.version>next.version)return {...next,...old};
 return {...old,...next};
}
function storeCrew(s,scope,crew){
 const value=crewCacheData(scope,crew);if(!value)return;
 const key='crew:'+value.id,request=s.get(scope+':cache:'+key);
 request.onsuccess=()=>{const current=request.result,old=crewCacheValue(current,scope,value.id)?current:null,next=mergeCrew(old,value);if(old&&old.value.version>=next.version&&stable(old.value)===stable(next))return;s.put({key:scope+':cache:'+key,scope,type:'cache',id:key,value:next});};
}
export async function cacheOperationsCrews(scope,crews){
 if(!scopeIdentity(scope))throw Error('identity_required');
 if(!Array.isArray(crews))throw Error('invalid_response');
 return tx('readwrite',(s,done)=>{
  const request=s.getAll();
  request.onsuccess=()=>{const result=[],seen=new Map();for(const crew of crews){const value=crewCacheData(scope,crew);if(!value)continue;const key='crew:'+value.id,prior=seen.get(key)||request.result.find(row=>row.key===scope+':cache:'+key&&crewCacheValue(row,scope,value.id));const next=mergeCrew(prior,value);seen.set(key,{key:scope+':cache:'+key,scope,type:'cache',id:key,value:next});}
   for(const row of seen.values())s.put(row);
   for(const row of seen.values())result.push(row.value);
   done(result);
  };
 });
}
const sessionCacheKey=(order,session)=>'session:'+order+':'+session;
function sessionCacheValue(record,scope,key){
 const identity=scopeIdentity(scope),value=record?.value;
 if(!identity||!validCacheRecord(record,scope)||!object(value)||!identifier(value.id)||!identifier(value.work_order_id)||!verifiedVersion(value.version)||!versionIdentity(value,identity.org)||(value.actor_id!==undefined&&value.actor_id!==identity.user))return false;
 const suffix=key?.slice(8);
 return suffix===value.id||suffix===value.work_order_id||key===sessionCacheKey(value.work_order_id,value.id);
}
function sessionVersion(record,scope,session,order){
 const identity=scopeIdentity(scope),value=record?.value;
 return identity&&sessionCacheValue(record,scope,record?.id)&&value.id===session&&value.work_order_id===order?verifiedVersion(value.version):null;
}
function matchingSessions(rows,scope,session,order){
 return rows.filter(row=>row.type==='cache'&&row.scope===scope&&row.id?.startsWith('session:')&&sessionCacheValue(row,scope,row.id)&&row.value.id===session&&row.value.work_order_id===order);
}
function storeSession(s,scope,key,value){
 const request=s.get(scope+':cache:'+key);
 request.onsuccess=()=>{const current=request.result,identity=scopeIdentity(scope);if(!identity)return;
  if(current&&sessionCacheValue(current,scope,key)&&(current.value.id!==value.id||current.value.work_order_id!==value.work_order_id)&&current.value.actor_id===identity.user&&current.value.org_id===identity.org){const composite=sessionCacheKey(value.work_order_id,value.id);if(key!==composite)storeSession(s,scope,composite,value);return;}
  const all=s.getAll();all.onsuccess=()=>{const matches=matchingSessions(all.result,scope,value.id,value.work_order_id),best=matches.reduce((best,row)=>!best||row.value.version>best.value.version?row:best,null);if(current&&sessionCacheValue(current,scope,key)&&current.value.id===value.id&&current.value.work_order_id===value.work_order_id&&current.value.version>=value.version&&(!best||current.value.version>=best.value.version))return;const next=best&&best.value.version>value.version?best.value:value;s.put({key:scope+':cache:'+key,scope,type:'cache',id:key,value:next});};
 };
}
function preserveSession(s,scope,value){
 if(!scopeIdentity(scope)||!object(value)||!identifier(value.id)||!identifier(value.work_order_id))return;
 const key='session:'+value.id,composite=sessionCacheKey(value.work_order_id,value.id),request=s.get(scope+':cache:'+key);
 request.onsuccess=()=>{const current=request.result;
  if(current&&sessionCacheValue(current,scope,key)&&(current.value.id!==value.id||current.value.work_order_id!==value.work_order_id)){storeSession(s,scope,composite,value);return;}
  storeSession(s,scope,key,value);
 };
}
function storeConfirmedSession(s,scope,session){
 const identity=scopeIdentity(scope);
 if(!identity||!object(session)||!identifier(session.id)||!identifier(session.work_order_id)||session.org_id!==identity.org||session.actor_id!==identity.user||!verifiedVersion(session.version))return;
 const orderKey='session:'+session.work_order_id,sessionKey='session:'+session.id,composite=sessionCacheKey(session.work_order_id,session.id);
 const legacy=s.get(scope+':cache:'+orderKey);
 legacy.onsuccess=()=>{
  const prior=legacy.result,valid=prior&&sessionCacheValue(prior,scope,orderKey),same=valid&&prior.value.id===session.id&&prior.value.work_order_id===session.work_order_id;
  const different=valid&&!same&&prior.value.org_id===identity.org&&prior.value.actor_id===identity.user;
  if(!different){
   storeSession(s,scope,orderKey,session);
  }else{
   preserveSession(s,scope,prior.value);
  }
  if(orderKey!==sessionKey)preserveSession(s,scope,session);
  if(orderKey===sessionKey)storeSession(s,scope,composite,session);
 };
}
function orderVersion(record,scope,id){
 const identity=scopeIdentity(scope),value=record?.value;
 if(!identity||!object(value))return null;
 const order=value.d?.order||value.order||value;
 return object(order)&&order.id===id&&versionIdentity(order,identity.org)?verifiedVersion(order.version):null;
}
function listVersion(record,scope,id){
 const identity=scopeIdentity(scope),items=record?.value?.items;
 if(!identity||!Array.isArray(items))return null;
 return items.filter(item=>object(item)&&item.id===id&&versionIdentity(item,identity.org)).reduce((version,item)=>Math.max(version,verifiedVersion(item.version)||0),0)||null;
}
function progressVersion(record,scope,id,order,session){
 const identity=scopeIdentity(scope),value=record?.value;
 if(!identity||!object(value))return null;
 const items=value.p?.items||value.items;
 const matches=item=>object(item)&&item.id===id&&versionIdentity(item,identity.org)&&(!session||item.session_id===undefined||item.session_id===session);
 const progress=Array.isArray(items)?items.find(matches):matches(value)?value:null;
 return object(progress)&&(!order||record.id==='order:'+order||record.id==='progress:'+id)?verifiedVersion(progress.version):null;
}
function confirmedVersion(rows,row,context){
 const data=row.body.data||{},action=row.body.action,scope=row.scope,identity=scopeIdentity(scope);
 if(!identity||!object(data)||(!Object.hasOwn(data,'expected_version')&&action!=='save_order')||(data.expected_version===undefined&&action!=='save_order'))return null;
 const collect=(resource,id,versions)=>{
  const available=versions.filter(item=>item.version!==null);
  if(!available.length)return null;
  const confirmed=available.reduce((best,item)=>!best||item.version>best.version?item:best,null);
  return {resource,id,...confirmed};
 };
 const cache=id=>cacheRecord(rows,scope,id);
 if(['pause','resume','finish','record_progress'].includes(action)){
  const session=action==='record_progress'?data.session_id:data.id,order=data.work_order_id;
  if(!identifier(session)||!identifier(order))return null;
  const detail=cache('order:'+order),items=detail?.value?.e?.items;
  const nested=Array.isArray(items)?items.filter(item=>object(item)&&item.id===session&&item.work_order_id===order&&versionIdentity(item,identity.org)&&(item.actor_id===undefined||item.actor_id===identity.user)).map(item=>({row:detail,version:verifiedVersion(item.version)})): [];
  const values=[...matchingSessions(rows,scope,session,order).map(row=>({row,version:sessionVersion(row,scope,session,order)})),...nested];
  return collect('session',session,values);
 }
 if(['save_order','set_participant','publish','cancel','archive','bind_participant_crew'].includes(action)){
  const mapped=participantOrdersForScope(rows,context,scope).get(data.id);
  const id=action==='bind_participant_crew'?(data.work_order_id||row.orderId||mapped):data.id;
  if(!identifier(id)||(action==='bind_participant_crew'&&data.work_order_id&&row.orderId&&data.work_order_id!==row.orderId))return null;
  if(action==='bind_participant_crew'&&mapped&&mapped!==id)return null;
  const detail=cache('order:'+id),list=cache('list');
  if(action==='bind_participant_crew'&&Array.isArray(detail?.value?.d?.participants)&&!detail.value.d.participants.some(item=>item?.id===data.id&&versionIdentity(item,identity.org)&&(item.work_order_id===undefined||item.work_order_id===id)))return null;
  return collect('order',id,[{row:detail,version:orderVersion(detail,scope,id)},{row:list,version:listVersion(list,scope,id)}]);
 }
 if(action==='review_progress'&&identifier(data.id)){
  const detail=data.work_order_id?cache('order:'+data.work_order_id):null,direct=cache('progress:'+data.id);
  return collect('progress',data.id,[{row:detail,version:progressVersion(detail,scope,data.id,data.work_order_id,data.session_id)},{row:direct,version:progressVersion(direct,scope,data.id,null,data.session_id)}]);
 }
 if(['save_crew','set_crew_member'].includes(action)&&identifier(data.id)){
  const crew=cache('crew:'+data.id);
  return collect('crew',data.id,[{row:crew,version:crewCacheValue(crew,scope,data.id)?verifiedVersion(crew.value.version):null}]);
 }
 return null;
}
// Reuse identity/version-checked server projections; UI selection is never evidence.
function historicalPrerequisiteBlocker(rows,row,scope,context={}){
 const fact=confirmedVersion(rows,row,context);
 const history=fact?rows.filter(prior=>{
  if(prior.type!=='archive')return true;
  const n=normalizeHistoricalOperation(prior),c=n.classification;
  if(n.status!=='normalized'||n.scope!==scope)return true;
  const produced=c.creates.some(item=>item.type===fact.resource&&item.id===fact.id);
  const updated=c.writes.some(item=>item.type===fact.resource&&item.id===fact.id)&&c.version!==null;
  return !((produced&&fact.version>=1)||(updated&&fact.version>=c.version+1));
 }):rows;
 return archivedPrerequisiteBlocker(history,row,scope);
}
function confirmedVersionBlocker(rows,row,context){
 const confirmed=confirmedVersion(rows,row,context);
 if(!confirmed)return null;
 const expected=row.body.data.expected_version;
 if((row.body.action==='save_order'&&expected==null)||!Number.isSafeInteger(expected)||expected<0||expected<confirmed.version)return {...confirmed,expectedVersion:expected,confirmedVersion:confirmed.version,reason:'conflict',code:'version_conflict'};
 return null;
}
function updateCache(s,scope,id,change){
 const request=s.get(scope+':cache:'+id);
 request.onsuccess=()=>{const row=request.result;if(!row||row.scope!==scope||row.type!=='cache'||row.id!==id)return;const value=change(row.value);if(value!==undefined)s.put({...row,value});};
}
function mergeVersion(old,next){
 return !object(next)||!verifiedVersion(next.version)||(verifiedVersion(old?.version)||0)>next.version?old:{...(object(old)?old:{}),...next};
}
function updateConfirmedCaches(s,row,response){
 const scope=row.scope,action=row.body.action,data=row.body.data||{},identity=scopeIdentity(scope);
 if(!identity)return;
 const updateOrder=(id,order)=>{
  if(!id||!object(order)||!verifiedVersion(order.version))return;
  const update=value=>{if(!object(value))return;const current=value.d?.order||value.order||value;
   if(!object(current)||current.id!==id||!versionIdentity(current,identity.org)||!verifiedVersion(current.version))return;
   if(current.version>=order.version)return;
   const next=mergeVersion(current,order);
   return value.d?.order?{...value,d:{...value.d,order:next}}:value.order?{...value,order:next}:next;
  };
  updateCache(s,scope,'order:'+id,update);
  updateCache(s,scope,'list',value=>{if(!Array.isArray(value?.items))return;let changed=false;const items=value.items.map(item=>{if(!object(item)||item.id!==id||!versionIdentity(item,identity.org)||!verifiedVersion(item.version)||item.version>=order.version)return item;changed=true;return mergeVersion(item,order);});if(changed)return {...value,items};});
 };
 const updateProgress=(id,order,progress)=>{
  if(!id||!object(progress)||!verifiedVersion(progress.version))return;
  const update=value=>{if(!object(value))return;const items=value.p?.items||value.items;
   if(!Array.isArray(items)){if(value.id!==id||!versionIdentity(value,identity.org)||!verifiedVersion(value.version)||value.version>=progress.version)return;return mergeVersion(value,progress);}
   let changed=false;const next=items.map(item=>{if(!object(item)||item.id!==id||!versionIdentity(item,identity.org)||!verifiedVersion(item.version)||item.version>=progress.version)return item;changed=true;return mergeVersion(item,progress);});
   if(changed)return value.p?.items?{...value,p:{...value.p,items:next}}:{...value,items:next};
  };
  if(order)updateCache(s,scope,'order:'+order,update);
  updateCache(s,scope,'progress:'+id,update);
 };
 if(['save_order','set_participant','publish','cancel','archive'].includes(action))updateOrder(data.id,action==='set_participant'?response.data.order:response.data);
 if(action==='bind_participant_crew')updateOrder(response.order_id,{id:response.order_id,org_id:identity.org,version:response.order_version});
 if(['start','pause','resume','finish','record_progress','review_progress'].includes(action)){
  updateOrder(response.order.id,response.order);
  if(response.progress)updateProgress(response.progress.id,data.work_order_id,response.progress);
 }
 if(['save_crew','set_crew_member'].includes(action))storeCrew(s,scope,action==='save_crew'?{...response.data,id:response.crew_id,org_id:identity.org,version:response.crew_version}:{id:response.crew_id,org_id:identity.org,version:response.crew_version});
}
function writeOperation(scope,body,photos,orderId,context,check){
 const row=operationRow(scope,body,photos,orderId);
 return tx('readwrite',(s,done,fail)=>{
  const finish=result=>{if(result.queued===false){done(result);return true;}if(result.existing){done(result);return true;}return false;};
  const direct=s.get(row.key);
  direct.onsuccess=()=>{
   try{
    if(direct.result&&finish(existingOperation(direct.result,row,photos)))return;
    const all=s.getAll();
    all.onsuccess=()=>{
     try{
      const stored=all.result.find(item=>item.scope===scope&&item.body?.operation_id===body.operation_id&&['operation','archive'].includes(item.type));
      if(stored&&finish(existingOperation(stored,row,photos)))return;
      const rows=all.result.filter(item=>item.scope===scope&&item.type==='operation');
      const blocker=check?(confirmedVersionBlocker(all.result,row,context)||historicalPrerequisiteBlocker(all.result,row,scope,context)||operationQueueBlocker(rows,row,dependencyContext(rows,context,scope))):null;
      if(blocker){done({queued:false,blocker});return;}
      s.add(row);done({queued:true,row,existing:false});
     }catch(error){fail(error);}
    };
   }catch(error){fail(error);}
  };
 });
}
// Low-level enqueue remains available for restoring durable fixtures/history; it is idempotent but does not gate dependencies.
export async function queueOperation(scope,body,photos=[],orderId=body?.data?.work_order_id){
 const result=await writeOperation(scope,body,photos,orderId,{},false);
 if(result.queued)return result.row;
 const error=Error(result.blocker.code||result.blocker.reason);error.code=result.blocker.code||result.blocker.reason;error.status=409;throw error;
}
// Dependency/cache reads and insertion share one readwrite transaction, including when Web Locks are unavailable.
export function enqueueOperation(scope,body,photos=[],orderId=body?.data?.work_order_id,context={}){
 return writeOperation(scope,body,photos,orderId,context,true);
}
export async function markOperation(row,state,error,status){return tx('readwrite',s=>{const r=s.get(row.key);r.onsuccess=()=>{if(r.result?.revision!==row.revision||r.result?.type!=='operation'||r.result.scope!==row.scope)return;const next={...r.result,state,error};if(status!==undefined)next.error_status=status;if(row.body?.action==='attach_photo'&&row.body.data?.id){const id=row.body.data.id;next.photoErrors={...r.result.photoErrors,[id]:{status:status??(state==='conflict'?409:null),code:error||null}};}s.put(next);};});}
const receiptContext=row=>({orderId:row.orderId,userId:row.scope?.split(':')[1]});
const operationSnapshot=row=>tx('readonly',(s,done)=>{const request=s.get(row.key);request.onsuccess=()=>done(request.result?.revision===row.revision&&request.result.type==='operation'&&request.result.scope===row.scope?request.result:null);});
export async function acknowledgeOperation(row,response){
 if(row.body?.action==='attach_photo'){const current=await operationSnapshot(row);if(!current)return;await validateOperationRecordReceipt(current,response);}
 return tx('readwrite',(s,done,fail)=>{const r=s.get(row.key);r.onsuccess=()=>{if(r.result?.revision!==row.revision||r.result?.type!=='operation'||r.result.scope!==row.scope)return;
 if(row.body?.action!=='attach_photo'){try{validateOperationRecordReceipt(r.result,response);}catch(error){fail(error);return;}}
 // Photos remain durable until every separate attachment is acknowledged.
 if(r.result.photos?.length||r.result.archivedPhotos?.length)s.put({...r.result,state:'photos',response});else s.delete(row.key);
 if(['start','pause','resume','finish','record_progress'].includes(row.body.action))storeConfirmedSession(s,row.scope,response.session);
 updateConfirmedCaches(s,row,response);
};});}
const attachmentBody=(row,photo)=>({org_id:row.body.org_id,operation_id:photo.operation_id,action:'attach_photo',data:{id:photo.id,progress_id:row.body.data.id,photo:photo.photo}});
export async function acknowledgePhoto(row,id,response){
 const current=await operationSnapshot(row);
 if(current?.body?.action==='attach_photo'&&(current.body.data?.id===id||current.body.operation_id===id))return acknowledgeOperation(current,response);
 const photo=current?.photos?.find(photo=>photo.id===id);if(!photo)return;
 await validateOperationsReceipt(attachmentBody(current,photo),response,receiptContext(current));
 return tx('readwrite',s=>{const r=s.get(row.key);r.onsuccess=()=>{if(r.result?.revision!==row.revision||r.result?.type!=='operation'||r.result.scope!==row.scope||!r.result.photos?.some(photo=>photo.id===id))return;const photos=(r.result.photos||[]).filter(x=>x.id!==id),photoErrors={...r.result.photoErrors};if(!r.result.archivedPhotos?.some(photo=>photo.id===id))delete photoErrors[id];if(photos.length||r.result.archivedPhotos?.length||!parentAcknowledged(r.result))s.put({...r.result,photos,photoErrors});else s.delete(row.key);};});
}
export async function exportOperation(row,expectedScope){
 if(expectedScope!==undefined&&(typeof expectedScope!=='string'||!expectedScope))throw Error('identity_required');
 const selected=normalizeHistoricalOperation(row),scope=expectedScope||selected.scope;
 if(!scope||!selected.identityValid||selected.scope!==scope)throw Error('identity_changed');
 const persisted=typeof row.key==='string'?await tx('readonly',(s,done)=>{const r=s.get(row.key);r.onsuccess=()=>done(r.result);}):null;
 // The one-argument legacy API can export detached evidence, explicitly labelled.
 // Interactive callers supply scope and require a current persisted record.
 if(!persisted&&expectedScope)throw Error('operation_not_found');
 const snapshot=persisted||structuredClone(row),current=normalizeHistoricalOperation(snapshot);
 if(!current.identityValid||current.scope!==scope||selected.operationId&&current.operationId!==selected.operationId)throw Error('identity_changed');
 return serializeOperationExport(snapshot,{source:persisted?'persisted':'detached_legacy'});
}

const permanentOperationError=permanentOperationsError;
const parentAcknowledged=row=>operationRecordReceiptValid(row);
export function operationsSyncErrors(failure){
 if(!failure)return [];
 return Array.isArray(failure.errors)&&failure.errors.length?failure.errors.filter(Boolean):[failure];
}
const transientSyncCodes=new Set(['retry_later','operations_not_ready','timeout','invalid_response','photo_verification_unavailable','android_update_required','network_error']);
const photoSyncConflict=error=>permanentOperationError(error)||error?.status===undefined&&!!error?.code&&!transientSyncCodes.has(error.code);
export function operationsSyncConflict(rows=[]){
 return Array.isArray(rows)&&rows.some(row=>row?.type==='operation'&&(['conflict','denied'].includes(row.state)||Object.entries(row.photoErrors||{}).some(([id,error])=>!row.archivedPhotos?.some(photo=>photo.id===id)&&photoSyncConflict(error))));
}
export function operationsSyncPending(rows=[]){
 return Array.isArray(rows)&&rows.some(row=>row?.type==='operation'&&(row.state==='pending'||row.state==='photos'&&(!parentAcknowledged(row)||!Array.isArray(row.photos)||row.photos.some(photo=>!photoSyncConflict(row.photoErrors?.[photo.id])&&!row.archivedPhotos?.some(item=>item.id===photo.id)))));
}
export function operationsSyncDetails({before=[],after=[],refreshed=true,failure=null}={}){
 const errors=operationsSyncErrors(failure),permanent=errors.some(permanentOperationError),transient=errors.some(error=>!permanentOperationError(error)),rows=Array.isArray(after)?after.filter(row=>row?.type==='operation'):[];
 const conflict=operationsSyncConflict(rows)||permanent,pending=operationsSyncPending(rows)||transient;
 const changed=Array.isArray(before)&&before.some(old=>{if(old?.type!=='operation')return false;const row=rows.find(item=>item.key===old.key);return !row||(old.state==='pending'&&row.state==='photos'&&parentAcknowledged(row))||(old.photos?.length||0)>(row.photos?.length||0);});
 const state=conflict?(pending||changed||transient?'partial':'conflict'):pending?(!refreshed&&!failure?'partial':'pending'):failure||!refreshed?'partial':'complete';
 return {state,conflict,pending,changed,permanent,transient,errors};
}
function operationFailure(error,row,photo){
 const failure=Error(error?.message||String(error||'request_failed'));
 if(error&&typeof error==='object')Object.assign(failure,error);
 if(error?.status!==undefined)failure.status=error.status;if(error?.code!==undefined)failure.code=error.code;
 if(error?.cause!==undefined)failure.cause=error.cause;
 if(!failure.operation_id)failure.operation_id=photo?.operation_id||row.body?.operation_id;
 if(photo&&!failure.photo_id)failure.photo_id=photo.id;
 return failure;
}
function flushFailure(errors){
 const primary=errors.find(permanentOperationError)||errors[0];
 const failure=Error(primary.message||'request_failed');failure.status=primary.status;failure.code=primary.code;failure.operation_id=primary.operation_id;failure.photo_id=primary.photo_id;failure.cause=primary.cause;failure.errors=errors;return failure;
}
export function operationPhotoFailure(row,photo){
 if(!row||!photo)return null;
 if(row.photoErrors&&Object.hasOwn(row.photoErrors,photo.id))return row.photoErrors[photo.id];
 if(row.body?.action==='attach_photo'&&row.body.data?.id===photo.id&&['conflict','denied'].includes(row.state))return {status:row.error_status??(row.state==='conflict'?409:null),code:row.error||null};
 if(['conflict','denied'].includes(row.state)&&parentAcknowledged(row)&&row.photos?.[0]?.id===photo.id)return {status:row.error_status??(row.state==='conflict'?409:null),code:row.error||null,legacy:true};
 return null;
}
export function operationPhotoEvidence(row){
 if(!row)return [];
 const archived=(row.archivedPhotos||[]).map(photo=>({...photo,status:'archived',error:photo.error||row.photoErrors?.[photo.id]||null}));
 const active=row.body?.action==='attach_photo'&&row.body.data?.photo?[{id:row.body.data.id,operation_id:row.body.operation_id,photo:row.body.data.photo}]:Array.isArray(row.photos)?row.photos:[];
 return [...archived,...active.filter(photo=>!archived.some(item=>item.id===photo.id)).map(photo=>{const error=operationPhotoFailure(row,photo);return {...photo,status:row.type==='archive'?'archived':error?'rejected':'pending',error};})];
}
async function markPhotoFailure(row,photo,error){return tx('readwrite',s=>{const r=s.get(row.key);r.onsuccess=()=>{if(r.result?.revision!==row.revision||r.result?.type!=='operation'||r.result.scope!==row.scope||!r.result.photos?.some(item=>item.id===photo.id))return;const photoErrors={...r.result.photoErrors,[photo.id]:{status:error.status,code:error.code||null,message:error.message||null,failed_at:new Date().toISOString()}};s.put({...r.result,photoErrors});};});}
export async function archiveRejectedOperationPhoto(scope,operation,photoId,options={}){
 if(typeof scope!=='string'||!scope)throw Error('identity_required');
 if(typeof operation!=='string'||!operation.trim()||typeof photoId!=='string'||!photoId.trim())throw Error('photo_required');
 const intent=localArchiveOptions({reason:'rejected_photo_local_archive',...options});
 return tx('readwrite',(s,done,fail)=>{
  const request=s.getAll();request.onsuccess=()=>{try{
   const candidates=request.result.map(row=>({row,n:normalizeHistoricalOperation(row)})).filter(({n})=>n.claims.scopes.includes(scope)&&n.claims.operationIds.includes(operation));
   if(candidates.length!==1){done(null);return;}
   const {row,n}=candidates[0];if(!n.canArchive||n.scope!==scope||n.operationId!==operation){done(null);return;}
   const matches=photo=>photo?.id===photoId||photo?.operation_id===photoId;
   if((row.archivedPhotos||[]).some(matches)){done(row);return;}
   const direct=row.body?.action==='attach_photo'&&(row.body.data?.id===photoId||row.body.operation_id===photoId);
   if(direct&&row.type==='archive'){done(row);return;}
   const photo=direct?{id:row.body.data.id,operation_id:row.body.operation_id,photo:row.body.data.photo}:(row.photos||[]).find(matches);
   const error=operationPhotoFailure(row,photo);if(!photo||!error){done(null);return;}
   if(Object.hasOwn(intent,'expectedRevision')&&intent.expectedRevision!==row.revision){done(null);return;}
   const id=intent.decisionId||crypto.randomUUID();
   if(request.result.some(item=>Array.isArray(item.localHistory?.decisions)&&item.localHistory.decisions.some(d=>d.id===id))){done(null);return;}
   const at=new Date().toISOString();let next;
   if(direct)next={...row,type:'archive',state:'archived',...(Object.hasOwn(row,'revision')?{previous_revision:row.revision}:{}),revision:crypto.randomUUID(),archived_at:at,photoErrors:{...row.photoErrors,[photo.id]:error}};
   else{
    next={...row,photos:row.photos.filter(item=>item.id!==photo.id),archivedPhotos:[...(row.archivedPhotos||[]),{...photo,error,archived_at:at}],photoErrors:{...row.photoErrors,[photo.id]:error}};
    if(['conflict','denied'].includes(row.state)&&parentAcknowledged(row))next.state='photos';
   }
   const archived=appendLocalArchiveDecision(row,next,{scope,id,at,reason:intent.reason,kind:'archive_photo',photoId:photo.id});
   s.put(archived);done(archived);
  }catch(error){fail(error);}};
 });
}

function operationOrder(a,b){
 const at=Number.isFinite(a.created)?a.created:0,bt=Number.isFinite(b.created)?b.created:0;
 return at-bt||String(a.key||a.body?.operation_id||'').localeCompare(String(b.key||b.body?.operation_id||''));
}
function dependencyContext(rows,context,scope){
 const target=scope||context?.scope||rows.find(row=>row.scope)?.scope;
 return {...validatedDependencyContext(context,target),participantOrders:participantOrdersForScope(rows,context,target)};
}
function waitsFor(row,previous,positions,context){
 if(row.key===previous.key||!operationDependsOn(row,previous,context))return false;
 const left=classifyOperationDependencies(row,context),right=classifyOperationDependencies(previous,context);
 const earlier=positions.get(previous.key)<positions.get(row.key);
 if(left.kind==='unknown'||right.kind==='unknown'||right.kind==='configuration')return earlier;
 if(left.chains.some(item=>right.chains.some(other=>item.type===other.type&&item.id===other.id))&&(left.version===null||right.version===null||left.version===right.version))return earlier;
 return true;
}
// One scope lock across tabs prevents racing a local version chain; SQL remains authoritative.
export async function flushOperations(scope,api,isCurrent=()=>true,context={}){
 const run=async()=>{
  const rows=(await records(scope)).filter(x=>x.type==='operation').sort(operationOrder),positions=new Map(rows.map((row,index)=>[row.key,index]));
  const dependencies=dependencyContext(rows,context,scope),attempted=new Set(),completed=new Set(),errors=[];
  for(const row of rows)if(parentAcknowledged(row))completed.add(row.key);
  const eligible=row=>!rows.some(previous=>previous.key!==row.key&&!completed.has(previous.key)&&waitsFor(row,previous,positions,dependencies));
  let advanced;
  do{
   advanced=false;
   for(const row of rows){
    if(!isCurrent())return;
    if(attempted.has(row.key)||!eligible(row))continue;
    attempted.add(row.key);advanced=true;
    const persisted=await operationSnapshot(row);if(!persisted)continue;
    // Re-read archive evidence immediately before dispatch, including changes in another tab.
    const history=await tx('readonly',(s,done)=>{const r=s.getAll();r.onsuccess=()=>done(r.result);});
    if(historicalPrerequisiteBlocker(history,persisted,scope,dependencies))continue;
    const quarantined=['conflict','denied'].includes(persisted.state),legacyPhotoFailure=quarantined&&parentAcknowledged(persisted);
    if(quarantined&&!legacyPhotoFailure)continue;
    let current={...persisted,photos:Array.isArray(persisted.photos)?persisted.photos:[]};
    if(!parentAcknowledged(persisted)){
     try{
      const response=await api(persisted.body);if(!isCurrent())return;
      await acknowledgeOperation(persisted,response);current={...persisted,state:'photos',response};completed.add(row.key);
     }catch(error){
      if(!isCurrent())return;
      if(permanentOperationError(error))await markOperation(persisted,error.status===409?'conflict':'denied',error.code,error.status);
      errors.push(operationFailure(error,persisted));continue;
     }
    }
    for(const queuedPhoto of current.photos){
     if(!isCurrent())return;
     const latest=await operationSnapshot(current);if(!latest)break;
     if(!parentAcknowledged(latest))break;
     const photo=latest.photos?.find(item=>item.id===queuedPhoto.id);if(!photo)continue;
     const legacy=['conflict','denied'].includes(latest.state)&&parentAcknowledged(latest);
     if(operationPhotoFailure(latest,photo)||(legacy&&latest.photos[0]?.id===photo.id))continue;
     try{
      const response=await api(attachmentBody(latest,photo));if(!isCurrent())return;
      await acknowledgePhoto(latest,photo.id,response);
     }catch(error){
      if(!isCurrent())return;
      if(permanentOperationError(error))await markPhotoFailure(latest,photo,error);
      errors.push(operationFailure(error,latest,photo));
     }
    }
   }
  }while(advanced);
  if(errors.length)throw flushFailure(errors);
 };
 if(globalThis.navigator?.locks)return navigator.locks.request('operations:'+scope,run);
 return run();
}
export function projectOperationsSession(confirmed,rows,user,order){
 let value=confirmed?{...confirmed}:null;
 for(const row of rows.filter(x=>x.type==='operation'&&!parentAcknowledged(x)&&x.body.data.work_order_id===order)){
  const {action,data}=row.body;
  if(action==='start'&&!value)value={id:data.id,actor_id:user,work_order_id:order,version:1,state:'active',device_pending:true};
  else if(value&&data.expected_version===value.version&&(data.session_id===value.id||data.id===value.id)){
   value={...value,version:value.version+1,device_pending:true};
   if(action==='pause')value.state='paused';else if(action==='resume')value.state='active';else if(action==='finish')value.state='completed';
  }
 }
 return value;
}
// Archive only one unambiguous persisted UUID/scope, including recoverable legacy keys.
// The normalized view is never written into the original body or identity fields.
export async function archiveOperationsOrder(scope,operationOrOrder,legacyOperation,options={}){
 const suppliedOptions=legacyOperation&&typeof legacyOperation==='object'?legacyOperation:options;
 const intent=localArchiveOptions(suppliedOptions);
 const operation=legacyOperation===undefined||typeof legacyOperation==='object'?operationOrOrder:legacyOperation;
 if(typeof scope!=='string'||!scope)throw Error('identity_required');
 if(typeof operation!=='string'||!operation.trim())throw Error('operation_required');
 return tx('readwrite',(s,done,fail)=>{
  const request=s.getAll();
  request.onsuccess=()=>{try{
   const candidates=request.result.map(row=>({row,normalized:normalizeHistoricalOperation(row)}))
    .filter(({normalized})=>normalized.claims.scopes.includes(scope)&&normalized.claims.operationIds.includes(operation));
   // Duplicate aliases or contradictory claims are quarantined; do not pick the first row.
   if(candidates.length!==1){done(null);return;}
   const {row,normalized}=candidates[0];
   if(!normalized.canArchive||normalized.scope!==scope||normalized.operationId!==operation){done(null);return;}
   if(row.type==='archive'){done(row);return;}
   if(Object.hasOwn(intent,'expectedRevision')&&intent.expectedRevision!==row.revision){done(null);return;}
   const id=intent.decisionId||crypto.randomUUID();
   if(request.result.some(item=>Array.isArray(item.localHistory?.decisions)&&item.localHistory.decisions.some(d=>d.id===id))){done(null);return;}
   const at=new Date().toISOString(),next={...row,type:'archive',state:'archived',...(Object.hasOwn(row,'revision')?{previous_revision:row.revision}:{}),revision:crypto.randomUUID(),archived_at:at};
   const archived=appendLocalArchiveDecision(row,next,{scope,id,at,reason:intent.reason});
   s.put(archived);done(archived);
  }catch(error){fail(error);}};
 });
}
