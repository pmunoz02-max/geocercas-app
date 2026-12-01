//7K-D-A foundation;7K-D-B exposes explicit review/confirmation only. No automatic execution.
import {candidateQuery,candidateResponse,encodeCandidateCursor} from '../../lib/automation-occurrence-candidates.js';
import {occurrenceCommand,occurrenceReceipt} from '../../lib/automation-occurrences.js';
import {uuid,instant} from '../../lib/automation-primitives.js';
import {automationOccurrenceClient} from './automationOccurrenceClient';
const fail=(message='storage')=>{throw Error(message);};
const exact=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const id=v=>uuid(v)&&v===v.toLowerCase(),copy=v=>JSON.parse(JSON.stringify(v)),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const sameDocument=(a,b)=>a===b||!!a&&!!b&&typeof a==='object'&&typeof b==='object'&&Array.isArray(a)===Array.isArray(b)&&Object.keys(a).length===Object.keys(b).length&&Object.keys(a).every(k=>Object.hasOwn(b,k)&&sameDocument(a[k],b[k]));
export const occurrenceBatchKey=(org,user)=>'geofield-occurrence-batch-v1:'+JSON.stringify([org,user]);
export const occurrenceCandidateKey=x=>x.recurrence_id+':'+x.local_date;
function selection(v,org,user){
 if(!exact(v,['query','page'])||!exact(v.query,['org','limit','cursor'])||v.query.org!==org)fail();
 const q=candidateQuery({org_id:org,limit:String(v.query.limit),...(v.query.cursor?{cursor:encodeCandidateCursor(v.query.cursor)}:{})});
 candidateResponse(v.page,q,user);return q;
}
export function validateOccurrenceBatch(v,org,user){try{
 if(!exact(v,['schema_version','id','org_id','user_id','created_at','selection','items'])||v.schema_version!==1||v.org_id!==org||v.user_id!==user||![org,user,v.id].every(id)||instant(v.created_at).text!==v.created_at||!Array.isArray(v.items)||v.items.length<1||v.items.length>5||JSON.stringify(v).length>500000)fail();
 selection(v.selection,org,user);const slots=new Map(v.selection.page.items.map(x=>[occurrenceCandidateKey(x),x])),operations=new Set(),dates=new Set(),occurrences=new Set(),schedules=new Set();let previous=-1;
 for(const item of v.items){
  if(!exact(item,['operation_id','command','status','attempts','receipt'])||!id(item.operation_id)||operations.has(item.operation_id)||item.operation_id===v.id||!['queued','uncertain','missing','confirmed'].includes(item.status)||!Number.isInteger(item.attempts)||item.attempts<0||item.attempts>3)fail();
  const c=occurrenceCommand(item.command),key=c.recurrence_id+':'+c.local_date,x=slots.get(key),index=v.selection.page.items.findIndex(r=>occurrenceCandidateKey(r)===key);
  if(!same(c,item.command)||!x||dates.has(key)||index<=previous||c.expected_version!==x.recurrence_version||c.expected_due_at!==x.due_at)fail();
  if(item.status==='queued'?item.attempts!==0||item.receipt!==null:item.attempts===0)fail();
  if(item.status==='confirmed'){
   const r=occurrenceReceipt(item.receipt,org,user,{operation:item.operation_id,command:c});
   if(r.recurrence_snapshot.template_job_id!==x.template_job_id||r.recurrence_snapshot.request_sha256!==x.request_sha256||r.recurrence_snapshot.time_zone!==x.time_zone||r.recurrence_snapshot.local_time!==x.local_time||r.occurrence.expires_at!==x.expires_at)fail();
   if(occurrences.has(r.occurrence.id)||schedules.has(r.occurrence.schedule_id))fail();occurrences.add(r.occurrence.id);schedules.add(r.occurrence.schedule_id);
  }else if(item.receipt!==null)fail();
  operations.add(item.operation_id);dates.add(key);previous=index;
 }return copy(v);
 }catch{fail();}}
export function createOccurrenceBatch({org,user,query,page,selected,randomUUID=()=>crypto.randomUUID(),createdAt=()=>new Date().toISOString()}){
 try{
  const s={query,page};selection(s,org,user);
  if(!Array.isArray(selected)||selected.length<1||selected.length>5||new Set(selected).size!==selected.length||selected.some(k=>typeof k!=='string'||!page.items.some(x=>occurrenceCandidateKey(x)===k)))fail();
  const chosen=new Set(selected),v={schema_version:1,id:randomUUID(),org_id:org,user_id:user,created_at:instant(createdAt()).text,selection:copy(s),items:page.items.filter(x=>chosen.has(occurrenceCandidateKey(x))).map(x=>({operation_id:randomUUID(),command:occurrenceCommand({action:'materialize',recurrence_id:x.recurrence_id,expected_version:x.recurrence_version,local_date:x.local_date,expected_due_at:x.due_at}),status:'queued',attempts:0,receipt:null}))};
  return validateOccurrenceBatch(v,org,user);
 }catch{fail('invalid_selection');}}
export function readOccurrenceBatch(org,user){try{
 const raw=localStorage.getItem(occurrenceBatchKey(org,user));if(raw===null)return null;if(raw.length>500000)fail();return validateOccurrenceBatch(JSON.parse(raw),org,user);
 }catch{fail();}}
function requireBrowser(){if(window.AndroidBridge||window.Android)fail('forbidden');if(!navigator.locks?.request)fail();}
async function locked(org,user,fn){
 requireBrowser();if(!id(org)||!id(user))fail();
 return navigator.locks.request(occurrenceBatchKey(org,user),{ifAvailable:true},async lock=>{if(!lock)fail('batch_busy');return fn();});
}
function put(org,user,expected,next){
 const key=occurrenceBatchKey(org,user),current=readOccurrenceBatch(org,user);
 if(!same(current,expected))fail('storage_conflict');const value=validateOccurrenceBatch(next,org,user),raw=JSON.stringify(value);
 try{localStorage.setItem(key,raw);if(localStorage.getItem(key)!==raw)fail();}catch{fail();}return value;
}
export async function saveOccurrenceBatch(plan){const p=validateOccurrenceBatch(plan,plan.org_id,plan.user_id);return locked(p.org_id,p.user_id,()=>{
 const current=readOccurrenceBatch(p.org_id,p.user_id);if(current){if(!same(current,p))fail('storage_conflict');return current;}
 if(p.items.some(x=>x.status!=='queued'))fail();return put(p.org_id,p.user_id,null,p);
 });}
// Archive is an explicit local action. A verified copy is saved before releasing the active slot.
export async function archiveOccurrenceBatch(org,user,batchId){return locked(org,user,()=>{
 const plan=readOccurrenceBatch(org,user);if(!plan||plan.id!==batchId)fail('storage_conflict');
 const key=occurrenceBatchKey(org,user),archive=key+':archive:'+plan.id,raw=JSON.stringify(plan),prior=localStorage.getItem(archive);
 if(prior!==null&&prior!==raw)fail('storage_conflict');
 localStorage.setItem(archive,raw);if(localStorage.getItem(archive)!==raw)fail();
 if(!same(readOccurrenceBatch(org,user),plan))fail('storage_conflict');
 localStorage.removeItem(key);if(localStorage.getItem(key)!==null)fail();return plan;
 });}
function checkContext(signal){if(signal?.aborted)throw Object.assign(Error('aborted'),{name:'AbortError'});if(navigator.onLine===false)fail('offline');}
async function network(start,signal){
 checkContext(signal);const c=new AbortController();let timer,rejectAbort;
 const stop=()=>{c.abort();rejectAbort?.(Object.assign(Error('aborted'),{name:'AbortError'}));};signal?.addEventListener('abort',stop,{once:true});
 try{return await Promise.race([Promise.resolve().then(()=>{checkContext(signal);return start(c.signal);}),new Promise((_,reject)=>{rejectAbort=reject;}),new Promise((_,reject)=>{timer=setTimeout(()=>{reject(Error('uncertain_result'));c.abort();},35000);})]);}
 finally{clearTimeout(timer);signal?.removeEventListener('abort',stop);c.abort();}
}
// Each call requires a user action. send processes queued entries only; recover never POSTs;
// retry is one explicit same-UUID POST after a missing receipt. No automatic retries.
export async function runOccurrenceBatch(org,user,batchId,{action,operationId=null,signal,api=automationOccurrenceClient(org,user)}={}){
 if(!['send','recover','retry'].includes(action)||(action==='retry'?!id(operationId):operationId!==null))fail('invalid_action');
 return locked(org,user,async()=>{
  let plan=readOccurrenceBatch(org,user);if(!plan||plan.id!==batchId)fail('storage_conflict');
  const result=stopped=>({plan,stopped,complete:plan.items.every(x=>x.status==='confirmed')});
  if(action==='retry'&&!plan.items.some(x=>x.operation_id===operationId&&x.status==='missing'))fail('needs_recovery');
  const update=(index,fields)=>{const next=copy(plan);Object.assign(next.items[index],fields);plan=put(org,user,plan,next);};
  for(let index=0;index<plan.items.length;index++){
   checkContext(signal);const item=plan.items[index];if(item.status==='confirmed'&&action!=='recover')continue;
   if(action==='recover'&&item.status==='queued')continue;
   if(action==='retry'&&item.operation_id!==operationId)continue;
   if(action==='send'&&item.status!=='queued')return result('needs_recovery');
   if(action!=='recover'&&item.attempts>=3)return result('attempt_limit');
   let receipt;
   // Validate the durable state again while holding the lock, before any network side effect.
   if(!same(readOccurrenceBatch(org,user),plan))fail('storage_conflict');
   if(action!=='recover')update(index,{status:'uncertain',attempts:item.attempts+1,receipt:null});
   try{
    receipt=await network(s=>action==='recover'?api.operation(item.operation_id,s):api.write(item.operation_id,item.command,s),signal);
    checkContext(signal);
    occurrenceReceipt(receipt,org,user,{operation:item.operation_id,command:item.command});
    if(item.status==='confirmed'){if(!sameDocument(receipt,item.receipt))fail('invalid_source');continue;}
    update(index,{status:'confirmed',receipt});
   }catch(e){
    if(action==='recover'&&e.status===404){if(item.status==='confirmed')return result('receipt_unavailable');update(index,{status:'missing',receipt:null});continue;}
    // A denied retry does not prove a previous uncertain attempt never committed.
    return result(e.name==='AbortError'?'aborted':e.status===401||e.status===403?'forbidden':e.status===409?'conflict':e.status===422?'rejected':e.message==='storage_conflict'?'storage_conflict':'uncertain');
   }
   if(action==='retry')break;
  }
  return result(null);
 });
}
