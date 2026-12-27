import {normalizeHistoricalOperation} from './operationsHistory';
import {operationRequiresProducer,operationDependsOn,participantOrdersForScope,classifyOperationDependencies} from './operationsDependencies';
import {operationDiagnosticView} from './operationsReconciliationQuery';
import {records,exportOperation,archiveOperationsOrder} from './operationsOffline';
import {readReconciliationRecord} from './operationsReconciliationStore';
import {serializeOperationExport,readOperationExport} from './operationsExport';
const blockedReasons=new Set(['invalid_response','record_changed','identity_changed','authentication_required','forbidden','not_available','web_session_required','historical_identity_or_payload_mismatch']);
const fail=code=>{const error=Error(code);error.code=code;throw error;};
function identity(record,scope){const normalized=normalizeHistoricalOperation(record);if(normalized.status!=='normalized'||normalized.scope!==scope||!normalized.canArchive)fail('resolution_identity');return normalized;}
export function operationResolutionPlan(record,scope,diagnostic,rows=[]){
 let normalized;try{normalized=identity(record,scope);}catch{return {eligible:false,reason:'resolution_identity',required:[],related:[],uncertain:true};}
 const view=operationDiagnosticView(diagnostic,record,scope);
 const bound=(diagnostic?.operationId===undefined||diagnostic.operationId===normalized.operationId)&&(!Object.hasOwn(diagnostic||{},'revision')||diagnostic.revision===record.revision);
 const eligible=bound&&record.type==='operation'&&['conflict','denied'].includes(record.state)&&!blockedReasons.has(view.reason)&&diagnostic?.scope===scope;
 const context={scope,participantOrders:participantOrdersForScope(rows,{scope},scope)},required=[],related=[];let uncertain=false;
 const classified=n=>classifyOperationDependencies({...n.original,scope,body:{...n.original.body,org_id:n.orgId,operation_id:n.operationId}},context);
 const producer=classified(normalized);
 for(const row of rows){
  if(row?.type!=='operation')continue;
  const candidate=normalizeHistoricalOperation(row);
  if(candidate.scope!==scope){if(candidate.claims.scopes.includes(scope))uncertain=true;continue;}
  if(candidate.operationId===normalized.operationId)continue;
  if(candidate.status!=='normalized'){uncertain=true;continue;}
  if(operationRequiresProducer(classified(candidate),producer))required.push(candidate.operationId);
  else if(operationDependsOn(row,record,context))related.push(candidate.operationId);
 }
 return {eligible,reason:record.type==='archive'?'resolution_archived':eligible?null:'resolution_unavailable',status:view.status,diagnosticReason:view.reason,operationId:normalized.operationId,required:[...new Set(required)].sort(),related:[...new Set(related)].sort(),uncertain,photos:Array.isArray(record.photos)?record.photos.length:0};
}
const signature=plan=>JSON.stringify([plan.required,plan.related,plan.uncertain]);
/** Explicit local disposition only. No retry, acknowledgment, remote writer or import capability. */
export function createOperationResolution({record,scope,diagnostic,readRecord=readReconciliationRecord,readRows=records,exportRecord=exportOperation,archiveRecord=archiveOperationsOrder}={}){
 const selected=structuredClone(record),normalized=identity(selected,scope);
 let active=true,working=false,prepared=null;
 const current=()=>{if(!active)fail('resolution_cancelled');};
 const snapshot=async()=>{
  current();const persisted=await readRecord(selected.key);current();
  if(!persisted)fail('resolution_changed');
  const next=identity(persisted,scope);
  if(next.operationId!==normalized.operationId||persisted.key!==selected.key||persisted.type!==selected.type||persisted.state!==selected.state||persisted.revision!==selected.revision)fail('resolution_changed');
  const initial=await serializeOperationExport(selected),now=await serializeOperationExport(persisted);current();
  if(initial!==now)fail('resolution_changed');
  return persisted;
 };
 async function exportEvidence(){
  if(working)fail('resolution_busy');working=true;
  try{
   const row=await snapshot(),rows=await readRows(scope);current();const plan=operationResolutionPlan(row,scope,diagnostic,rows);
   if(!plan.eligible)fail(plan.reason||'resolution_unavailable');
   const text=await exportRecord(row,scope);current();
   if(await serializeOperationExport(readOperationExport(text))!==await serializeOperationExport(row))fail('resolution_changed');
   prepared={text,plan,revision:row.revision};return {text,plan};
  }finally{working=false;}
 }
 async function archive({uuid,reason,accepted=false}={}){
  if(working)fail('resolution_busy');if(!prepared)fail('resolution_export_required');
  if(uuid!==normalized.operationId||accepted!==true||typeof reason!=='string'||!reason.trim()||reason.length>500)fail('resolution_confirmation');
  working=true;
  try{
   const row=await snapshot(),rows=await readRows(scope);current();const plan=operationResolutionPlan(row,scope,diagnostic,rows);
   if(!plan.eligible)fail(plan.reason||'resolution_unavailable');
   if(signature(plan)!==signature(prepared.plan))fail('resolution_dependencies_changed');
   if(await exportRecord(row,scope)!==prepared.text)fail('resolution_changed');current();
   const decisionReason=JSON.stringify({source:'FIX-06_assisted_local_archive',diagnostic:plan.status,diagnosticReason:/^[a-z][a-z0-9_]{0,80}$/.test(plan.diagnosticReason||'')?plan.diagnosticReason:null,exportedBeforeArchive:true,confirmsServer:false,canDispatch:false,manualReason:reason});
   const decisionId=crypto.randomUUID();
   const archived=await archiveRecord(scope,normalized.operationId,{expectedRevision:prepared.revision,decisionId,reason:decisionReason});
   if(!archived)fail('resolution_changed');
   if(!archived.localHistory?.decisions?.some(item=>item.id===decisionId))fail('resolution_already_done');
   prepared=null;return archived;
  }finally{working=false;}
 }
 return {exportEvidence,archive,cancel(){active=false;prepared=null;}};
}
