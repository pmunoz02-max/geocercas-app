import OperationsFeedback,{OperationsNotice,useOperationsFeedback} from './OperationsFeedback';
import {operationsUnitCodeIssue,readOperationsUnitCatalog,cachedOperationsUnitCatalog} from '../lib/operationsUnitCatalog';
import {operationsErrorMessage} from '../lib/operationsErrors';
import OperationReconciliation from './OperationReconciliation';
import {operationsTime} from '../lib/operationsTime';
import OperationsCrews from './OperationsCrews';
import OperationsReport from './OperationsReport';
import React,{useEffect,useMemo,useRef,useState} from 'react';
import {useTranslation} from 'react-i18next';
import {operationsWords} from '../lib/operationsWords';
import {operationsTransport} from '../lib/operationsTransport';
import {operationsScope,records,cachedOperations,cachedOperationsSession,cacheOperations,enqueueOperation,flushOperations,exportOperation,projectOperationsSession,archiveOperationsOrder,archiveRejectedOperationPhoto,operationPhotoEvidence,classifyOperationDependencies,operationQueueBlocker,operationsSyncDetails,normalizeHistoricalOperation} from '../lib/operationsOffline';
import {prepareVisitPhoto} from '../lib/visitDrafts';
const box='w-full rounded-xl border border-slate-300 bg-white p-3 text-slate-900';
const button='rounded-xl bg-emerald-700 px-4 py-2 text-white disabled:opacity-50';
export default function OperationsPanel({orgId,identityUser,runtime=null,transport=null}){
 const {i18n}=useTranslation(),w=operationsWords[i18n.language?.slice(0,2)]||operationsWords.es;
 const user=runtime?.trackerUserId||identityUser,scope=user&&orgId?operationsScope(orgId,user):null;
 const rawApi=useMemo(()=>transport||operationsTransport({orgId,userId:user,runtime}),[orgId,user,runtime?.runtimeToken,transport]);
 const feedback=useOperationsFeedback(rawApi,scope,user),api=feedback.api;
 const [syncWorking,setSyncWorking]=useState(false);
 const [list,setList]=useState(null),[detail,setDetail]=useState(null),[execution,setExecution]=useState(null),[progress,setProgress]=useState(null),[outbox,setOutbox]=useState([]),[archives,setArchives]=useState([]),[setup,setSetup]=useState({activities:[],people:[],units:[]}),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[stale,setStale]=useState(false),[photos,setPhotos]=useState([]),[preparingPhoto,setPreparingPhoto]=useState(false),[photoLinks,setPhotoLinks]=useState({});
 const [orderUnit,setOrderUnit]=useState(''),[unitCode,setUnitCode]=useState('');
 const [unitCatalog,setUnitCatalog]=useState({scope:null,items:[],fresh:false}),[unitNotice,setUnitNotice]=useState(null);
 const catalogGeneration=useRef(0);
 const [syncState,setSyncState]=useState(null),[syncConflict,setSyncConflict]=useState(false);
 const generation=useRef(0),running=useRef(false),selected=useRef(null),alive=useRef(true),photoRequest=useRef(0),writing=useRef(false),syncAgain=useRef(false);
 useEffect(()=>{if(window.location.hostname==='preview.tugeocercas.com'&&navigator.serviceWorker)navigator.serviceWorker.register('/operations-sw.js',{scope:'/'}).catch(()=>{});},[]);
 const current=()=>alive.current;
 const time=value=>operationsTime(value,i18n.language,list?.settings?.timezone);
 async function pending(){if(scope&&current()){const all=await records(scope);if(!current())return;const rows=all.filter(x=>x.type==='operation');feedback.trackRows(rows);setOutbox(rows);setArchives(all.filter(x=>x.type==='archive'));return rows;}}
 async function loadOrder(id,refresh=false){
  selected.current=id;const gen=++generation.current;if(!refresh){photoRequest.current++;setPreparingPhoto(false);setPhotoLinks({});setPhotos([]);}
  try{const [d,e,p]=await Promise.all([api(null,{mode:'order',id}),api(null,{mode:'execution_device',id}),api(null,{mode:'progress_device',id})]);if(!current()||gen!==generation.current)return false;setDetail(d);setExecution(e);setProgress(p);setStale(false);await cacheOperations(scope,'order:'+id,{d,e,p});return true;}
  catch{const cached=await cachedOperations(scope,'order:'+id);if(!current()||gen!==generation.current)return false;if(cached){const items=Array.isArray(cached.e?.items)?cached.e.items:[],confirmed=await Promise.all(items.filter(item=>item.actor_id===undefined||item.actor_id===user).map(async item=>cachedOperationsSession(scope,id,item.id)));if(!current()||gen!==generation.current)return false;const legacy=await cachedOperations(scope,'session:'+id);if(!current()||gen!==generation.current)return false;const own=(value,missing=false)=>value?.id&&value.work_order_id===id&&(value.actor_id===user||missing&&value.actor_id===undefined);const merged=items.map(item=>{const value=confirmed.find(value=>value?.id===item.id&&own(value,item.actor_id===user));return value&&(!Number.isFinite(item.version)||value.version>=item.version)?value:item;});if(own(legacy)&&!merged.some(item=>item.id===legacy.id))merged.push(legacy);setDetail(cached.d);setExecution(cached.e?{...cached.e,items:merged}:merged.length?{items:merged}:cached.e);setProgress(cached.p);}else{setDetail(null);setExecution(null);setProgress(null);}setStale(true);setMessage(w.error);return false;}
 }
 async function loadUnitCatalog(catalogGen){
  const catalogCurrent=()=>current()&&catalogGen===catalogGeneration.current;
  if(!catalogCurrent())return;
  setUnitCatalog(old=>old.scope===scope?{...old,fresh:false}:{scope,items:[],fresh:false});
   try{
    const cached=await cachedOperations(scope,'unitCatalog');
    if(catalogCurrent())setUnitCatalog({scope,items:cachedOperationsUnitCatalog(cached,scope,orgId),fresh:false});
    const items=await readOperationsUnitCatalog(api,orgId,catalogCurrent);
    if(catalogCurrent()){await cacheOperations(scope,'unitCatalog',{scope,orgId,complete:true,items});if(catalogCurrent())setUnitCatalog({scope,items,fresh:true});}
   }catch{if(catalogCurrent())setUnitCatalog(old=>old.scope===scope?{...old,fresh:false}:{scope,items:[],fresh:false});}
 }
 async function load(append=false){
  if(!scope)return false;
  let ok=true,manager=list?.manager;
  const catalogGen=++catalogGeneration.current;
  try{const value=await api(null,append&&list?.next_cursor?{cursor:list.next_cursor}:{});if(!current())return false;manager=value.manager;setList(old=>append?{...value,items:[...(old?.items||[]),...value.items]}:value);setStale(false);await cacheOperations(scope,'list',value);setMessage(previous=>previous===w.error||previous===w.android||Object.values(w.transportErrors).includes(previous)?'':previous);}
  catch(error){ok=false;const cached=await cachedOperations(scope,'list');if(current()){if(cached){setList(cached);manager=cached.manager;}setStale(true);setMessage(operationsErrorMessage(w,error));}}
  if(manager&&!runtime){
   void loadUnitCatalog(catalogGen);

   let cached;try{cached=await cachedOperations(scope,'setup');}catch{ok=false;}
   const data={activities:[],people:[],units:[],...setup,...cached};
   for(const kind of ['activities','people','units']){
    try{const items=[];let cursor;do{const page=await api(null,{mode:'setup',kind,...(cursor?{cursor}:{})});items.push(...page.items);cursor=page.next_cursor;}while(cursor&&current());data[kind]=items;}
    catch{ok=false;if(current())setMessage(w.setupUnavailable);}
   }
   if(current()){setSetup(data);await cacheOperations(scope,'setup',data);}
  }
  await pending();return ok;
 }
 async function sync(){
  if(!scope)return;if(running.current){syncAgain.current=true;return;}
  if(navigator.onLine===false){const rows=await pending();if(current()){const details=operationsSyncDetails({after:rows});setSyncConflict(details.conflict);if(details.conflict||details.pending)setSyncState(details.state);else setSyncState(null);}return;}
  running.current=true;setSyncWorking(true);let failure=null,refreshed=true,before=[],after=[];
  try{before=(await records(scope)).filter(r=>r.type==='operation');feedback.trackRows(before);}catch{}
  try{await flushOperations(scope,api,current);}catch(error){failure=error;}
  try{
   if(current()){
    const listOk=await load();let detailOk=true;
    if(selected.current)detailOk=await loadOrder(selected.current,true);
    refreshed=listOk!==false&&detailOk!==false;
   }
  }catch{refreshed=false;if(current())setMessage(w.error);}
  try{after=(await records(scope)).filter(r=>r.type==='operation');}catch{refreshed=false;}
  if(current()){
   const details=operationsSyncDetails({before,after,refreshed,failure}),{state,conflict:conflicts,pending:pendingRows,changed,permanent}=details;
   setSyncState(state);setSyncConflict(conflicts);
   if(failure){
    setMessage(operationsErrorMessage(w,failure));
   }else if(!pendingRows&&changed&&refreshed)setMessage(previous=>previous===w.local||previous===w.syncPending?w.synced:previous);
   else if(!pendingRows&&!conflicts&&refreshed)setMessage(previous=>previous===w.local||previous===w.syncPending?w.synced:previous);
   else if(conflicts&&!pendingRows&&!changed)setMessage(previous=>previous===w.local||previous===w.syncPending?w.conflict:previous);
  }
  running.current=false;setSyncWorking(false);try{await pending();}catch{if(current())setMessage(w.error);}
  if(syncAgain.current&&current()){syncAgain.current=false;void sync();}
 }
 useEffect(()=>{alive.current=true;load();const online=()=>sync();window.addEventListener('online',online);const timer=setInterval(online,30000);return()=>{alive.current=false;catalogGeneration.current++;generation.current++;window.removeEventListener('online',online);clearInterval(timer);};},[scope,api]);
 const dependencyContext=(orderId=detail?.order?.id)=>({scope,orgId,orderId,participantOrders:new Map((detail?.participants||[]).filter(p=>detail?.order?.id).map(p=>[p.id,detail.order.id]))});
 const blockerMessage=blocker=>blocker.reason==='pending'?w.dependencyPending:w.dependencyBlocked;
 const actionBlocker=(action,data,orderId=detail?.order?.id)=>operationQueueBlocker(outbox,{org_id:orgId,action,data},dependencyContext(orderId));
 const queueOrder=(action,data,orderId)=>action==='bind_participant_crew'?orderId:['save_order','set_participant','publish','cancel','archive'].includes(action)?data.id:undefined;
 async function mutate(action,data,orderId=detail?.order?.id){
  if(!scope||busy||writing.current)return;writing.current=true;setBusy(true);let queued=false;
  try{
   const body={org_id:orgId,operation_id:crypto.randomUUID(),action,data:{...data,...(['start','pause','resume','finish'].includes(action)?{captured_at:new Date().toISOString()}:{})}};
   const result=await enqueueOperation(scope,body,[],queueOrder(action,data,orderId),dependencyContext(orderId));
   if(!result.queued){await pending();if(current()){setSyncState('not_saved');setMessage(blockerMessage(result.blocker));}return result;}
   queued=true;feedback.local(body,queueOrder(action,data,orderId));await pending();if(current()){setSyncState('pending');setMessage(w.local);}void sync().catch(()=>{if(current())setMessage(w.error);});return result;
  }catch{if(current()){if(!queued){setSyncState('not_saved');setMessage(w.notSaved);}else setMessage(w.error);}if(!queued)return {queued:false,blocker:{reason:'not_saved'}};}finally{writing.current=false;if(current())setBusy(false);}
 }

 const order=detail?.order,manager=list?.manager&&!runtime;
 const outboxPending=outbox.filter(row=>!(row.state==='photos'&&row.archivedPhotos?.length&&!row.photos?.length));
 const confirmed=execution?.items.find(x=>x.actor_id===user);
 const session=projectOperationsSession(confirmed,outbox.filter(r=>!['conflict','denied'].includes(r.state)),user,order?.id);
 const orderPending=order?.id?outbox.filter(r=>classifyOperationDependencies(r,dependencyContext(null)).orderId===order.id&&r.state!=='photos'):[];
 const localDeclarations=orderPending.filter(row=>row.state==='pending'&&row.body.action==='record_progress');
 const localQuantity=localDeclarations.reduce((sum,row)=>sum+Number(row.body.data.quantity||0),0);
 const orderUnitBlocker=actionBlocker('save_order',{id:'__new_order__',unit_id:orderUnit||'__unselected__'});
 const unitCodeBlocker=unitCode?actionBlocker('create_unit',{id:'__new_unit__',code:unitCode}):null;
 const catalogItems=unitCatalog.scope===scope?unitCatalog.items:[];
 const unitIssue=unitCode?operationsUnitCodeIssue(unitCode,catalogItems,orgId):null;
 const unitNoticeText=unitNotice?.scope===scope?unitNotice.message:'';
 const unitIssueText=issue=>issue==='active'?w.unitDuplicateActive:issue==='inactive'?w.unitDuplicateInactive:w.unitCodeInvalid;
 const sessionBlocker=action=>session?actionBlocker(action,{id:action==='record_progress'?'__new_progress__':session.id,session_id:session.id,work_order_id:order.id,expected_version:session.version},order.id):null;
 const startBlocker=participant=>actionBlocker('start',{id:'__new_session__',work_order_id:order.id,participant_id:participant},order.id);
 async function declare(event){event.preventDefault();if(!session||busy||writing.current||preparingPhoto)return;const f=new FormData(event.currentTarget),quantity=Number(f.get('quantity'));if(!Number.isFinite(quantity)||quantity<=0)return;if(localDeclarations.length&&!confirm(w.additionalProgress))return;writing.current=true;setBusy(true);let queued=false;try{
  // Session version accounts for this device's immutable, ordered declaration chain.

  const data={id:crypto.randomUUID(),work_order_id:order.id,session_id:session.id,expected_version:session.version,captured_at:new Date().toISOString(),quantity,note:String(f.get('note')||'')};
  const body={org_id:orgId,operation_id:crypto.randomUUID(),action:'record_progress',data},result=await enqueueOperation(scope,body,photos,undefined,dependencyContext());
  if(!result.queued){await pending();if(current()){setSyncState('not_saved');setMessage(blockerMessage(result.blocker));}return;}
  queued=true;feedback.local(body);setPhotos([]);event.target.reset();await pending();if(current()){setSyncState('pending');setMessage(w.local);}void sync().catch(()=>{if(current())setMessage(w.error);});
 }catch{if(current()){if(!queued){setSyncState('not_saved');setMessage(w.notSaved);}else setMessage(w.error);}}finally{writing.current=false;if(current())setBusy(false);}}
 async function pick(files){if(!files.length)return;const request=++photoRequest.current;setPreparingPhoto(true);try{if(files.length+photos.length>3)throw Error('limit');const prepared=[];for(const file of files){const photo=await prepareVisitPhoto(file);if(![...photos,...prepared].some(p=>p.photo.base64===photo.base64))prepared.push({id:crypto.randomUUID(),operation_id:crypto.randomUUID(),photo});}if(current()&&request===photoRequest.current)setPhotos(p=>[...p,...prepared]);}catch{if(current()&&request===photoRequest.current)setMessage(w.photo);}finally{if(current()&&request===photoRequest.current)setPreparingPhoto(false);}}
 async function attachExisting(row,file){if(!file||busy||writing.current||preparingPhoto)return;const request=++photoRequest.current,targetOrder=order.id;writing.current=true;setPreparingPhoto(true);setBusy(true);let prepared=false,queued=false;try{const photo=await prepareVisitPhoto(file);prepared=true;if(!current()||request!==photoRequest.current)return;const body={org_id:orgId,operation_id:crypto.randomUUID(),action:'attach_photo',data:{id:crypto.randomUUID(),progress_id:row.id,photo}},result=await enqueueOperation(scope,body,[],targetOrder,dependencyContext(targetOrder));if(!result.queued){await pending();if(current()){setSyncState('not_saved');setMessage(blockerMessage(result.blocker));}return;}queued=true;await pending();if(current()){setSyncState('pending');setMessage(w.local);}void sync().catch(()=>{if(current())setMessage(w.error);});}catch{if(current()){if(!queued)setSyncState('not_saved');setMessage(prepared?w.notSaved:w.photo);}}finally{writing.current=false;if(current()){setBusy(false);if(request===photoRequest.current)setPreparingPhoto(false);}}}

 async function review(event,row){event.preventDefault();const f=new FormData(event.currentTarget),status=f.get('status');await mutate('review_progress',{id:row.id,work_order_id:order.id,expected_version:row.version,status,approved_quantity:status==='rejected'?0:Number(f.get('approved')),review_note:String(f.get('reason')||'')});}
 async function download(row){try{const evidence=await exportOperation(row,scope);if(!current())return;const blob=new Blob([evidence],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='operations-'+normalizeHistoricalOperation(row).operationId+'.json';a.click();URL.revokeObjectURL(url);}catch{if(current())setMessage(w.error);}}
 async function archive(row){if(row.scope!==scope){if(current())setMessage(w.archiveUnavailable);return;}if(!confirm(w.archiveOperationConfirm))return;try{const archived=await archiveOperationsOrder(scope,normalizeHistoricalOperation(row).operationId);if(!archived){if(current())setMessage(w.archiveUnavailable);return;}await pending();await load();if(selected.current)await loadOrder(selected.current);}catch{if(current())setMessage(w.error);}}
 async function archivePhoto(row,photo){if(row.scope!==scope){if(current())setMessage(w.photoArchiveUnavailable);return;}if(!confirm(w.archivePhotoConfirm))return;try{const archived=await archiveRejectedOperationPhoto(scope,row.body.operation_id,photo.id);if(!archived){if(current())setMessage(w.photoArchiveUnavailable);return;}await pending();}catch{if(current())setMessage(w.error);}}
 async function showPhotos(row){try{const r=await api(null,{mode:'photos',id:row.id});if(current())setPhotoLinks(old=>({...old,[row.id]:r.items}));}catch{setMessage(w.photoUnavailable);}}
 if(!scope)return null;
 return <section className="space-y-5 rounded-2xl border border-emerald-100 bg-white p-4 text-left text-slate-900 shadow-sm sm:p-6">
 <header className="flex flex-wrap items-start justify-between gap-3"><div><h1 className="text-2xl font-bold">{w.title}</h1><p className="text-slate-600">{w.intro}</p></div><button className={button} onClick={sync} disabled={busy}>{w.refresh}</button></header>
 <OperationsFeedback feedback={feedback} message={message} syncState={syncState} syncConflict={syncConflict} busy={busy||syncWorking||preparingPhoto} w={w}/>{stale&&<p>{w.cached}</p>}{!navigator.onLine&&<p>{w.offline}</p>}
 {!!outbox.length&&<aside className="rounded-xl border border-amber-300 p-3"><h2 className="font-bold">{outboxPending.length?`${w.pending}: ${outboxPending.length}`:w.localPhotoArchive}</h2>{outbox.map(row=>{const normalized=normalizeHistoricalOperation(row),operationId=normalized.scope===scope?normalized.operationId:null;const evidence=operationPhotoEvidence(row),rejected=evidence.some(photo=>photo.status==='rejected'),photosPending=evidence.some(photo=>photo.status==='pending'),archived=evidence.some(photo=>photo.status==='archived'),photoOnly=row.body.action==='attach_photo',parentPhotoFailure=!!row.response&&rejected;return <div key={row.key} className="my-2"><span>{row.body.data.quantity??''} {photoOnly||parentPhotoFailure||(row.state==='photos'&&!photosPending&&archived)?w.photoEvidence:row.state==='conflict'?w.conflict:row.state==='denied'?w.denied:row.state==='photos'?w.photosPending:w.local} · {operationId?.slice(0,8)||'—'}</span> <button className="underline" onClick={()=>download(row)}>{w.export}</button> {['conflict','denied'].includes(row.state)&&!photoOnly&&!parentPhotoFailure&&<button className="underline" disabled={busy||!normalized.canArchive||normalized.scope!==scope} onClick={()=>archive(row)}>{w.archiveOperation}</button>}{!runtime&&['conflict','denied'].includes(row.state)&&<OperationReconciliation record={row} scope={scope} query={api.reconcileHistorical} language={i18n.language} timeZone={list?.settings?.timezone} disabled={busy} onArchived={pending}/>}{evidence.map(photo=><div key={photo.id} className="ml-3 mt-1"><span>{photo.status==='rejected'?w.photoRejected:photo.status==='archived'?w.photoArchived:w.photoPending} · {photo.id.slice(0,8)}</span>{photo.error&&(photo.error.status||photo.error.code)&&<span> · {w.photoDiagnostic}: {[photo.error.status,photo.error.code].filter(Boolean).join(' · ')}</span>}{photo.status==='rejected'&&<button className="ml-2 underline" disabled={busy} onClick={()=>archivePhoto(row,photo)}>{w.archiveRejectedPhoto}</button>}</div>)}</div>;})}</aside>}
 {!!archives.length&&<details className="rounded-xl border p-3"><summary>{w.localArchive} ({archives.length})</summary>{archives.map(row=><div key={row.key}>{row.body.action==='attach_photo'&&<span>{w.photoArchived} · </span>}<button className="m-2 underline" onClick={()=>download(row)}>{w.export} · {normalizeHistoricalOperation(row).operationId?.slice(0,8)||'—'}</button><span>{time(row.archived_at)}</span>{row.localHistory?.decisions?.map(decision=><p key={decision.id}>{time(decision.at)}</p>)}</div>)}</details>}
 {!list?<p>{w.loading}</p>:<>
 {manager&&<button className={button} disabled={busy||!!actionBlocker('configure',{enabled:!list.settings.enabled,timezone:list.settings.timezone||'UTC'})} onClick={()=>mutate('configure',{enabled:!list.settings.enabled,timezone:list.settings.timezone||'UTC'})}>{list.settings.enabled?w.disable:w.enable}</button>}
 {!list.settings.enabled&&<p>{w.disabled}</p>}
 {manager&&list.settings.enabled&&<details className="rounded-xl border p-4"><summary className="cursor-pointer font-bold">{w.manager}</summary>
 <form className="mt-4 grid gap-3 sm:grid-cols-2" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);const code=f.get('code'),issue=operationsUnitCodeIssue(code,catalogItems,orgId);if(issue){setUnitNotice({scope,message:unitIssueText(issue)});return;}setUnitNotice(null);mutate('create_unit',{id:crypto.randomUUID(),code,label:f.get('label'),symbol:f.get('symbol'),dimension:'custom',decimal_places:Number(f.get('precision'))});}}><h3 className="sm:col-span-2">{w.newUnit}</h3>{['code','label','symbol'].map(k=><label key={k}>{w[k]}<input name={k} required maxLength={k==='label'?80:k==='code'?40:20} pattern={k==='code'?'[a-z][a-z0-9_]*':undefined} value={k==='code'?unitCode:undefined} onChange={k==='code'?e=>{setUnitCode(e.target.value);setUnitNotice(null);}:undefined} className={box}/></label>)}<label>{w.precision}<input name="precision" type="number" min="0" max="6" defaultValue="0" className={box}/></label><button className={button} disabled={busy||!!unitCodeBlocker||!!unitIssue}>{w.saveUnit}</button>{(unitIssue||unitNoticeText)&&<div className="sm:col-span-2"><OperationsNotice id={'unit:'+scope+':'+unitCode} text={unitIssue?unitIssueText(unitIssue):unitNoticeText} tone="error" w={w}/></div>}{(unitCatalog.scope!==scope||!unitCatalog.fresh)&&<p className="sm:col-span-2">{w.unitCatalogUnverified}</p>}{unitCodeBlocker&&<p role="status" className="sm:col-span-2">{blockerMessage(unitCodeBlocker)}</p>}</form>
 <form className="mt-5 grid gap-3 sm:grid-cols-2" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);mutate('save_order',{id:crypto.randomUUID(),title:f.get('title'),activity_id:f.get('activity'),unit_id:f.get('unit'),target_quantity:Number(f.get('target'))});}}><label>{w.titleField}<input name="title" required maxLength={160} className={box}/></label><label>{w.activity}<select required name="activity" className={box}><option value="">{w.select}</option>{setup.activities.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></label><label>{w.unit}<select required name="unit" value={orderUnit} onChange={e=>setOrderUnit(e.target.value)} className={box}><option value="">{w.select}</option>{setup.units.map(a=><option key={a.id} value={a.id}>{a.label} ({a.symbol})</option>)}</select></label><label>{w.target}<input name="target" type="number" min="0.000001" step="any" required className={box}/></label><button className={button} disabled={busy||!!orderUnitBlocker}>{w.create}</button>{orderUnitBlocker&&<p role="status" className="sm:col-span-2">{blockerMessage(orderUnitBlocker)}</p>}</form>
 </details>}
 {manager&&list.settings.enabled&&<OperationsCrews language={i18n.language} timeZone={list?.settings?.timezone} feedbackManaged key={scope} api={api} people={setup.people} detail={detail} refreshKey={list} disabled={busy} outbox={outbox} scope={scope} syncState={syncState} syncConflict={syncConflict} onWrite={(action,data)=>mutate(action,data,detail?.order?.id)} w={w}/>}
 <h2 className="text-lg font-bold">{w.orders}</h2>{!list.items.length&&<p>{w.empty}</p>}<div className="grid gap-3 md:grid-cols-2">{list.items.map(o=><button key={o.id} onClick={()=>loadOrder(o.id)} className="rounded-xl border p-4 text-left hover:border-emerald-600"><strong>{o.title}</strong><p>{w[o.status]} · {w.target}: {o.target_quantity}</p></button>)}</div>{list.next_cursor&&<button className={button} onClick={()=>load(true)}>{w.more}</button>}
 </>}
 {order&&<article className="space-y-4 rounded-2xl border border-emerald-200 bg-emerald-50/40 p-4"><h2 className="text-xl font-bold">{order.title}</h2><p>{w[order.status]} · {w.target}: {order.target_quantity} {detail.unit?.symbol}</p><p className="text-sm text-slate-600">{w.timeHelp}</p>{manager&&<OperationsReport key={scope+order.id} api={api} order={order} w={w} language={i18n.language} timeZone={list?.settings?.timezone}/>}
 {manager&&order.status==='draft'&&<><form className="flex flex-wrap gap-2" onSubmit={e=>{e.preventDefault();mutate('set_participant',{id:order.id,expected_version:order.version,participant_id:crypto.randomUUID(),personal_id:new FormData(e.currentTarget).get('person'),active:true});}}><label>{w.person}<select name="person" required className={box}><option value="">{w.select}</option>{setup.people.filter(p=>!detail.participants.some(x=>x.personal_id===p.id)).map(p=><option key={p.id} value={p.id}>{p.nombre} {p.apellido}</option>)}</select></label><button className={button} disabled={busy||!!actionBlocker('set_participant',{id:order.id,expected_version:order.version})}>{w.assign}</button></form><p>{w.participants}: {detail.participants.length}</p><button className={button} disabled={busy||!detail.participants.some(p=>p.active)||!!actionBlocker('publish',{id:order.id,expected_version:order.version})} onClick={()=>mutate('publish',{id:order.id,expected_version:order.version})}>{w.publish}</button></>}
 {list?.settings.enabled&&!session&&['ready','in_progress','paused'].includes(order.status)&&detail.participants.filter(p=>p.active&&(!manager||setup.people.some(pe=>pe.id===p.personal_id&&pe.user_id===user))).map(p=><button key={p.id} className={button} disabled={busy||!!startBlocker(p.id)} onClick={()=>mutate('start',{id:crypto.randomUUID(),work_order_id:order.id,participant_id:p.id})}>{w.start}</button>)}
 {session&&list?.settings.enabled&&<><p>{w[session.state]||w.active} {session.device_pending?'· '+w.local:''}</p>{session.device_declared_seconds!==undefined&&<p>{w.deviceTime}: {session.device_declared_seconds} s</p>}<div className="flex flex-wrap gap-2">{(session.state==='active'?['pause','finish']:session.state==='paused'?['resume','finish']:[]).map(action=><button className={button} key={action} disabled={busy||!!sessionBlocker(action)} onClick={()=>mutate(action,{id:session.id,work_order_id:order.id,expected_version:session.version})}>{w[action]}</button>)}</div>
 {session.state==='active'&&<form onSubmit={declare} className="space-y-3"><label className="block">{w.quantity}<input name="quantity" type="number" min={10**-(detail.unit?.decimal_places||0)} step={10**-(detail.unit?.decimal_places||0)} max="99999999999999" required className={box}/></label><label className="block">{w.note}<textarea name="note" maxLength={2000} className={box}/></label><label className="block">{w.photo}<input type="file" accept="image/jpeg,image/png" multiple disabled={busy||preparingPhoto} onChange={e=>{pick(Array.from(e.target.files));e.target.value='';}} className={box}/></label><p className="text-sm">{w.photoHelp} ({photos.length}/3)</p>{preparingPhoto&&<p role="status">{w.preparingPhoto}</p>}{photos.length>0&&<button type="button" disabled={preparingPhoto} className="underline" onClick={()=>setPhotos([])}>{w.removePhotos}</button>}<button className={button} disabled={busy||!!sessionBlocker('record_progress')||preparingPhoto}>{w.save}</button>{sessionBlocker('record_progress')&&<p role="status">{blockerMessage(sessionBlocker('record_progress'))}</p>}{localDeclarations.length>0&&<p role="status" className="rounded-xl border border-amber-300 bg-amber-50 p-3">{w.localPending}: <strong>{localQuantity} {detail.unit?.symbol}</strong> · {w.local}</p>}</form>}</>}
 {progress&&<><p className="text-sm text-slate-600">{w.serverTotals}</p><h3 className="font-bold">{progress.totals.scope==='own'?w.ownScope:w.orderScope}</h3><div className="grid grid-cols-3 gap-2">{['declared','approved','rejected'].map(k=><div key={k} className="rounded-xl bg-white p-3"><span className="block text-sm">{w[k]}</span><strong>{progress.totals[k]} {detail.unit?.symbol}</strong></div>)}</div>{progress.items.map(row=><div key={row.id} className="space-y-2 rounded-xl border bg-white p-3"><p>{row.declared_quantity} {detail.unit?.symbol} · {row.review_status==='pending'?w.pendingReview:w[row.review_status]}</p><p>{row.note}</p><p className="text-sm text-slate-600">{w.captured}: {time(row.device_captured_at)} · {w.received}: {time(row.recorded_at)}</p>{row.approved_quantity!==null&&<p>{w.approved}: {row.approved_quantity} · {row.review_note}</p>}
 {list?.settings.enabled&&row.review_status==='pending'&&execution?.items.find(s=>s.id===row.session_id)?.actor_id===user&&<label className="block rounded-xl border border-emerald-200 p-3">{w.attachExisting}<input type="file" accept="image/jpeg,image/png" disabled={busy||preparingPhoto||!!actionBlocker('attach_photo',{id:'__new_photo__',progress_id:row.id},order.id)} className={box} onChange={e=>{const file=e.target.files?.[0];e.target.value='';void attachExisting(row,file);}}/></label>}
 <button className="underline" onClick={()=>showPhotos(row)}>{w.viewPhoto}</button>{photoLinks[row.id]?.length===0&&<p>{w.noPhotos}</p>}{photoLinks[row.id]?.map(p=><a key={p.id} href={p.url} target="_blank" rel="noreferrer" className="block underline">{w.viewPhoto} · {p.id.slice(0,8)}<img src={p.url} alt={w.viewPhoto} loading="lazy" className="mt-2 max-h-72 rounded-lg object-contain"/></a>)}
 {manager&&row.review_status==='pending'&&execution?.items.find(s=>s.id===row.session_id)?.actor_id!==user&&<form className="grid gap-2 sm:grid-cols-2" onSubmit={e=>review(e,row)}><label>{w.approved}<input name="approved" type="number" min="0" max={row.declared_quantity} step="any" defaultValue={row.declared_quantity} required className={box}/></label><label>{w.reason}<input name="reason" maxLength={2000} className={box}/></label><select name="status" aria-label={w.review} className={box}><option value="approved">{w.approve}</option><option value="rejected">{w.reject}</option></select><button className={button} disabled={busy||stale||!navigator.onLine||!!actionBlocker('review_progress',{id:row.id,work_order_id:order.id,expected_version:row.version},order.id)}>{w.review}</button></form>}</div>)}{progress.next_cursor&&<button className={button} onClick={async()=>{try{const page=await api(null,{mode:'progress_device',id:order.id,cursor:progress.next_cursor});if(current())setProgress(p=>({...page,items:[...p.items,...page.items]}));}catch{setMessage(w.error);}}}>{w.more}</button>}</>}
 </article>}
 </section>;
}

