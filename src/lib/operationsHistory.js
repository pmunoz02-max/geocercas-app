import {operationRecordReceiptValid} from './operationsReceipts';
import {classifyOperationDependencies,operationRequiresProducer} from './operationsDependencies';

const object=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
const uuid=value=>typeof value==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
const token=value=>typeof value==='string'&&value.length>0&&value===value.trim()&&!/[\s:]/.test(value);
const present=value=>value!==undefined&&value!==null;
const unique=values=>[...new Set(values)];

/**
 * Pure diagnostic view of an IndexedDB record; never repairs the stored payload.
 * Identity sources are local structural evidence, not proof of server confirmation.
 * No active UI context, response, entity ID or selected order supplies identity.
 */
export function normalizeHistoricalOperation(input){
 const original=structuredClone(input),row=object(original)?original:{},body=object(row.body)?row.body:{};
 const issues=[],provenance={orgId:[],userId:[],operationId:[],scope:[]};
 const issue=(code,field,severity='warning')=>issues.push({code,field,severity});
 const add=(kind,value,field,validate=token)=>{
  if(!present(value))return;
  if(!validate(value)){issue('invalid_field',field,'error');return;}
  provenance[kind].push({field,value});
 };
 const addScope=(value,field)=>{
  if(!present(value))return;
  const parts=typeof value==='string'?value.split(':'):[];
  if(parts.length!==2||!parts.every(token)){issue('invalid_scope',field,'error');return;}
  provenance.scope.push({field,value});
  add('orgId',parts[0],field+'.org');add('userId',parts[1],field+'.user');
 };
 if(!object(original))issue('invalid_record','record','error');
 if(!object(row.body))issue('missing_body','body','error');
 for(const field of ['scope','key'])if(!present(row[field]))issue('missing_field',field);
 for(const field of ['org_id','operation_id','action','data'])if(!present(body[field]))issue('missing_field','body.'+field);
 addScope(row.scope,'scope');
 for(const field of ['orgId','org_id'])add('orgId',row[field],field);
 for(const field of ['userId','user_id','actorId','actor_id'])add('userId',row[field],field);
 add('orgId',body.org_id,'body.org_id');
 for(const field of ['user_id','actor_id'])add('userId',body[field],'body.'+field);
 add('operationId',body.operation_id,'body.operation_id',uuid);
 add('operationId',row.operation_id,'operation_id',uuid);
 if(present(row.key)){
  if(typeof row.key!=='string'||!row.key.length)issue('invalid_key','key','error');
  else{
   const parsed=/^([^:]+):([^:]+):(op|legacy):(.+)$/.exec(row.key);
   if(parsed){
    addScope(parsed[1]+':'+parsed[2],'key');
    if(parsed[3]==='op'||uuid(parsed[4]))add('operationId',parsed[4],'key.operation_id',uuid);
    else issue('opaque_legacy_key','key');
   }else if(row.key.includes(':op:')||row.key.includes(':legacy:'))issue('invalid_key','key','error');
   else issue('opaque_legacy_key','key');
  }
 }
 const values=Object.fromEntries(Object.entries(provenance).map(([kind,items])=>[kind,unique(items.map(item=>item.value))]));
 for(const [kind,items] of Object.entries(values))if(items.length>1)issue('contradictory_'+kind,kind,'error');
 const one=kind=>values[kind].length===1?values[kind][0]:null;
 const orgId=one('orgId'),userId=one('userId'),operationId=one('operationId');
 const scope=orgId&&userId?orgId+':'+userId:null;
 if(scope&&!values.scope.includes(scope))values.scope.push(scope);
 const invalidIdentity=issues.some(item=>item.severity==='error'&&item.field!=='operationId'&&item.field!=='body.operation_id'&&item.field!=='key.operation_id');
 const identityValid=!!orgId&&!!userId&&!invalidIdentity;
 if(!orgId)issue('unresolved_org','orgId','error');
 if(!userId)issue('unresolved_user','userId','error');
 if(!operationId)issue('unresolved_operation','operationId','error');
 if(present(body.data)&&!object(body.data))issue('invalid_field','body.data','error');
 // Enrich only a detached classification view after all identity claims agree.
 const view=identityValid?{...row,scope,body:{...body,org_id:orgId,...(operationId?{operation_id:operationId}:{})}}:row;
 const classification=classifyOperationDependencies(view);
 if(!classification.known)issue(typeof body.action==='string'?'unknown_action':'missing_action','body.action','error');
 if(!['operation','archive'].includes(row.type))issue('unsupported_record_type','type','error');
 const quarantined=issues.some(item=>item.severity==='error');
 return {original,scope:identityValid?scope:null,orgId:identityValid?orgId:null,userId:identityValid?userId:null,operationId,
  identityValid,knownAction:classification.known,classification,issues,provenance,
  claims:{scopes:values.scope,operationIds:values.operationId},status:quarantined?'quarantined':'normalized',
  canArchive:!quarantined&&identityValid&&!!operationId&&typeof row.key==='string'&&row.key.length>0};
}

/** Archived producers remain evidence of missing prerequisites, not queue work. */
export function archivedPrerequisiteBlocker(rows,candidate,scope){
 const normalized=rows.filter(row=>['operation','archive'].includes(row?.type)).map(normalizeHistoricalOperation);
 const left=classifyOperationDependencies(candidate,{scope});
 for(const prior of normalized){
  if(prior.original.type!=='archive'||!prior.claims.scopes.includes(scope))continue;
  // Even ambiguous history may identify a prerequisite. Never treat it as confirmed.
  const right=prior.status==='normalized'?prior.classification:classifyOperationDependencies({
   scope,type:'operation',orderId:prior.original.orderId,
   body:{action:prior.original.body?.action,data:prior.original.body?.data,org_id:scope.split(':')[0],operation_id:prior.operationId}
  });
  if(!operationRequiresProducer(left,right))continue;
  const confirmed=normalized.some(proof=>{
   if(proof.status!=='normalized'||proof.scope!==scope||!proof.original.response)return false;
   if(!operationRecordReceiptValid(proof.original))return false;
   const produces=operationRequiresProducer(left,proof.classification);
   // A receipt for a different prerequisite cannot release this edge.
   return produces&&right.creates.every(item=>proof.classification.creates.some(other=>item.type===other.type&&item.id===other.id))&&
    (right.creates.length>0||proof.operationId===prior.operationId);
  });
  if(!confirmed)return {row:prior.original,reason:'archived',code:'prerequisite_unconfirmed'};
 }
 return null;
}

export const LOCAL_OPERATIONS_HISTORY_FORMAT='geofield.operations.local-history';
export const LOCAL_OPERATIONS_HISTORY_VERSION=1;
export function localArchiveOptions(value={}){
 if(!object(value))throw Error('invalid_archive_decision');
 const reason=Object.hasOwn(value,'reason')?value.reason:'manual_local_archive';
 if(typeof reason!=='string'||!reason.trim()||reason.length>2000)throw Error('invalid_archive_reason');
 if(Object.hasOwn(value,'decisionId')&&!uuid(value.decisionId))throw Error('invalid_archive_decision');
 return {...value,reason};
}
function validLocalHistory(value){
 return object(value)&&value.format===LOCAL_OPERATIONS_HISTORY_FORMAT&&value.version===LOCAL_OPERATIONS_HISTORY_VERSION&&
  object(value.originalRecord)&&Array.isArray(value.decisions)&&value.decisions.every(item=>object(item)&&uuid(item.id));
}
/** Pure append. The timestamp and identifier belong to this new local decision only. */
export function appendLocalArchiveDecision(row,result,{scope,id,at,reason,kind='archive_operation',photoId}={}){
 const normalized=normalizeHistoricalOperation(row);
 if(!normalized.canArchive||normalized.scope!==scope)throw Error('identity_changed');
 if(!uuid(id)||typeof reason!=='string'||!reason.trim()||!/^\d{4}-\d{2}-\d{2}T/.test(at)||!at.endsWith('Z')||!Number.isFinite(Date.parse(at)))throw Error('invalid_archive_decision');
 if(Object.hasOwn(row,'localHistory')&&!validLocalHistory(row.localHistory))throw Error('invalid_local_history');
 const history=row.localHistory;
 if(history?.decisions.some(item=>item.id===id))throw Error('decision_conflict');
 const state=value=>Object.fromEntries(['type','state','revision'].filter(key=>Object.hasOwn(value,key)).map(key=>[key,value[key]]));
 const decision={id,operationId:normalized.operationId,scope,orgId:normalized.orgId,userId:normalized.userId,
  at,reason,kind,origin:'local',timeSource:'device_clock',identityVerification:'consistent_persisted_claims',confirmsServer:false,before:state(row),after:state(result)};
 if(photoId!==undefined)decision.photoId=photoId;
 return {...result,localHistory:history?{...history,decisions:[...history.decisions,decision]}:{
  format:LOCAL_OPERATIONS_HISTORY_FORMAT,version:LOCAL_OPERATIONS_HISTORY_VERSION,originalRecord:structuredClone(row),decisions:[decision]
 }};
}
