import {operationRecordReceiptValid} from './operationsReceipts';
const knownActions=new Set(['configure','create_unit','save_order','set_participant','publish','cancel','archive','save_crew','set_crew_member','bind_participant_crew','start','pause','resume','finish','record_progress','review_progress','attach_photo']);
const sessionTransitions=new Set(['pause','resume','finish']);
const orderActions=new Set(['save_order','set_participant','publish','cancel','archive']);

const object=value=>value&&typeof value==='object'&&!Array.isArray(value)?value:{};
const id=value=>typeof value==='string'&&value.trim()?value:null;
const version=value=>typeof value==='number'&&Number.isSafeInteger(value)&&value>=0?value:null;
const resource=(type,id)=>id?{type,id}:null;
const unique=items=>{const seen=new Set();return items.filter(item=>{if(!item)return false;const key=operationDependencyKey(item);if(seen.has(key))return false;seen.add(key);return true;});};
const includes=(items,item)=>!!item&&items.some(value=>value.type===item.type&&value.id===item.id);
const intersects=(left,right)=>left.some(item=>includes(right,item));

export function operationDependencyKey(item){
 return item?.type&&item.id!==null&&item.id!==undefined?JSON.stringify([item.type,item.id]):null;
}

function scopeParts(scope){
 if(!scope)return {};
 const separator=scope.indexOf(':');
 return separator<0?{opaque:true}:separator===0||separator===scope.length-1?{invalid:true}:{org:scope.slice(0,separator),user:scope.slice(separator+1)};
}

function keyScope(key){
 if(!key)return null;
 const marker=key.lastIndexOf(':op:')>=0?':op:':':legacy:';
 const index=key.lastIndexOf(marker);
 return index>0?id(key.slice(0,index)):null;
}

function identity(input,context={}){
 const row=object(input),body=object(row.body||input),historical=!!row.body||row.type==='operation',ctx=object(context);
 const rowScope=id(row.scope),storedScope=keyScope(id(row.key)),contextScope=id(ctx.scope);
 const rowOrg=[id(body.org_id),id(row.orgId),id(row.org_id)].filter(Boolean),rowUser=[id(body.user_id),id(body.actor_id),id(row.userId),id(row.user_id),id(row.actorId),id(row.actor_id)].filter(Boolean);
 const contextOrg=[id(ctx.orgId),id(ctx.org_id)].filter(Boolean),contextUser=[id(ctx.userId),id(ctx.user_id),id(ctx.actorId),id(ctx.actor_id)].filter(Boolean);
 const explicit=rowScope||storedScope,scope=explicit||(!historical?contextScope:null),parts=scopeParts(scope);
 const org=rowOrg[0]||parts.org||(!historical?contextOrg[0]:null)||null;
 const user=rowUser[0]||parts.user||(!historical?contextUser[0]:null)||null;
 const conflicting=values=>values.some(value=>value!==values[0]);
 const mismatch=!!(parts.invalid||(rowScope&&storedScope&&rowScope!==storedScope&&!scopeParts(storedScope).opaque)||conflicting(rowOrg)||conflicting(rowUser)||
  (parts.org&&org&&parts.org!==org)||(parts.user&&user&&parts.user!==user)||
  (!historical&&contextScope&&scope&&contextScope!==scope)||
  (!historical&&contextOrg.some(value=>org&&value!==org))||(!historical&&contextUser.some(value=>user&&value!==user)));
 return {scope:scope||(org&&user?org+':'+user:null),org,user,mismatch,valid:!mismatch&&!!org&&!!user};
}

function organization(row,body,context){
 const value=identity(row.body?row:body,context);
 return {org:value.org,scope:value.scope,identityMismatch:value.mismatch};
}

function operationId(row,body){
 const key=id(row.key);
 return id(body.operation_id)||id(row.operation_id)||(key?.includes(':op:')?id(key.slice(key.lastIndexOf(':op:')+4)):null);
}

function contextScope(context,target){
 const ctx=object(context),scope=id(ctx.scope),org=id(ctx.orgId)||id(ctx.org_id),user=id(ctx.userId)||id(ctx.user_id),derived=org&&user?org+':'+user:null;
 const value=scope||derived,parts=scopeParts(value);
 return !!value&&value===target&&!parts.invalid&&!parts.opaque&&!!parts.org&&!!parts.user&&(!org||org===parts.org)&&(!user||user===parts.user);
}

export function validatedDependencyContext(context,scope){
 const ctx=object(context),target=id(scope),parts=scopeParts(target),result={};
 if(target&&parts.org&&parts.user)Object.assign(result,{scope:target,orgId:parts.org,userId:parts.user});
 if(contextScope(ctx,target)&&id(ctx.orderId))result.orderId=id(ctx.orderId);
 return result;
}

function contextOrderId(row,context){
 const target=identity(row,context).scope;
 return !row.body&&row.type!=='operation'&&contextScope(context,target)?id(context.orderId):null;
}

function mappingOrder(value,target){
 if(typeof value==='string')return id(value);
 if(!value||typeof value!=='object'||Array.isArray(value))return null;
 const order=id(value.orderId)||id(value.order_id)||id(value.id),scope=id(value.scope),org=id(value.orgId)||id(value.org_id),user=id(value.userId)||id(value.user_id),parts=scopeParts(target);
 if(!order||(scope&&scope!==target)||(org&&org!==parts.org)||(user&&user!==parts.user))return null;
 return order;
}

export function participantOrdersForScope(rows,context={},scope){
 const target=id(scope),ctx=object(context),result=new Map();
 if(!target||!scopeParts(target).org||!scopeParts(target).user)return result;
 const source=ctx.participantOrders;
 const sourceScope=source&&!(source instanceof Map)&&!Array.isArray(source)&&typeof source==='object'?source:null;
 const sourceIdentity=sourceScope&&(sourceScope.scope||sourceScope.orgId||sourceScope.org_id||sourceScope.userId||sourceScope.user_id);
 const external=ctx.scope||ctx.orgId||ctx.org_id||ctx.userId||ctx.user_id?contextScope(ctx,target)&&(!sourceIdentity||contextScope(sourceScope,target)):!!sourceIdentity&&contextScope(sourceScope,target);
 if(external&&(source instanceof Map||sourceScope)){
  const entries=source instanceof Map?source.entries():sourceScope.entries instanceof Map?sourceScope.entries.entries():sourceScope.entries&&typeof sourceScope.entries==='object'?Object.entries(sourceScope.entries):Object.entries(sourceScope);
  for(const [participant,value] of entries){if(!sourceScope||!['scope','orgId','org_id','userId','user_id','entries'].includes(participant)){const person=id(participant),order=mappingOrder(value,target);if(person&&order)result.set(person,order);}}
 }
 const evidence=new Map(),ambiguous=new Set();
 for(const row of Array.isArray(rows)?rows:[]){
  const item=object(row),body=object(item.body),data=object(body.data),identityValue=identity(item);
  if((item.type&&item.type!=='operation')||body.action!=='set_participant'||!identityValue.valid||identityValue.scope!==target)continue;
  const participant=id(data.participant_id),order=id(data.id);
  if(!participant||!order||ambiguous.has(participant))continue;
  if(evidence.has(participant)&&evidence.get(participant)!==order){evidence.delete(participant);ambiguous.add(participant);continue;}
  evidence.set(participant,order);
 }
 for(const [participant,order] of evidence)result.set(participant,order);
 for(const participant of ambiguous)result.delete(participant);
 return result;
}

function participantOrder(row,data,context){
 const participant=id(data.id)||id(data.participant_id),explicit=id(data.work_order_id)||id(data.order_id),stored=id(row.orderId),target=identity(row,context).scope;
 const mapped=participant?participantOrdersForScope([],context,target).get(participant):null;
 if(explicit)return explicit;
 if(stored&&mapped&&stored!==mapped)return null;
 if(stored)return stored;
 if(mapped)return mapped;
 const response=object(row.response),responseOrder=id(response.order_id),responseData=object(response.data),rowOperation=operationId(row,object(row.body)),rowOrg=id(object(row.body).org_id)||scopeParts(target).org;
 if(operationRecordReceiptValid(row)&&responseOrder&&(!id(response.operation_id)||!rowOperation||response.operation_id===rowOperation)&&(!id(responseData.participant_id)||responseData.participant_id===participant)&&(!id(response.org_id)||response.org_id===rowOrg)&&(!id(response.scope)||response.scope===target))return responseOrder;
 return contextOrderId(row,context);
}

/**
 * Classifies a queued row or raw body without I/O or mutation. `chains` serialize
 * shared resources; `dependsOn` references prerequisites, `writes`/`creates`
 * identify producers, and `touches` records side effects (e.g. order status)
 * without making them prerequisites for later operations.
 * Version 0 is a dispatch sentinel for new orders/sessions, not a SQL field.
 */
export function classifyOperationDependencies(input,context={}){
 const row=object(input),body=object(row.body||input),data=object(body.data);
 const action=id(body.action),known=knownActions.has(action);
 const {org,scope,identityMismatch}=organization(row,body,object(context));
 const ctx=object(context);
 const identityValue=identity(row.body?row:body,ctx);
 const result={action,operationId:operationId(row,body),known,kind:'independent',scope,orgId:org,userId:identityValue.user,identityValid:identityValue.valid,chain:null,chains:[],dependsOn:[],writes:[],creates:[],touches:[],expectedVersion:version(data.expected_version),version:null,orderId:null,requiresConfiguration:known&&action!=='configure',conservative:false,unresolved:[],photos:[]};
 if(Array.isArray(row.photos))result.photos=row.photos.map(photo=>({id:id(object(photo).id),operationId:id(object(photo).operation_id)})).filter(photo=>photo.id||photo.operationId);
 const add=(field,type,value)=>{if(value)result[field].push(resource(type,value));};
 const chain=(type,value)=>add('chains',type,value);
 const dependency=(type,value)=>add('dependsOn',type,value);
 const write=(type,value)=>add('writes',type,value);
 const create=(type,value)=>{add('writes',type,value);add('creates',type,value);};
 const touch=(type,value)=>add('touches',type,value);
 const finish=()=>{for(const field of ['chains','dependsOn','writes','creates','touches'])result[field]=unique(result[field]);result.chain=result.chains[0]||null;return result;};
 const unknown=()=>{result.kind='unknown';result.conservative=true;chain('global',org||'*');return finish();};
 const required=value=>{if(!value)result.conservative=true;};
 const unresolved=(name,value)=>{if(!value)result.unresolved.push(name);};
 const order=id(data.work_order_id)||id(data.order_id)||id(row.orderId)||contextOrderId(row,ctx);
 result.orderId=order;
 result.version=result.expectedVersion;

 if(!known||identityMismatch)return unknown();
 if(data.expected_version!==undefined&&data.expected_version!==null&&result.expectedVersion===null)return unknown();
 if(action==='configure'){
  result.kind='configuration';result.conservative=true;chain('configuration',org||'*');write('configuration',org||'*');return finish();
 }
 if(action==='create_unit'){
  const unit=id(data.id),code=id(data.code);
  result.kind='entity';chain('unit',unit);chain('unit-code',code);create('unit',unit);write('unit-code',code);
  required(unit);required(code);if(!unit&&!code)return unknown();
  return finish();
 }
 if(action==='save_order'){
  const orderId=id(data.id);
  result.orderId=orderId;result.kind='chain';chain('order',orderId);
  if(result.expectedVersion===null){create('order',orderId);result.version=0;}else write('order',orderId);
  for(const [type,value] of [['unit',data.unit_id],['activity',data.activity_id],['geofence',data.geofence_id],['planning',data.planning_item_id]])dependency(type,id(value));
  required(orderId);unresolved('unit',id(data.unit_id));unresolved('activity',id(data.activity_id));if(!orderId)return unknown();
  return finish();
 }
 if(orderActions.has(action)){
  const orderId=id(data.id)||id(data.work_order_id)||id(row.orderId)||contextOrderId(row,ctx);
  result.orderId=orderId;result.kind='chain';chain('order',orderId);write('order',orderId);
  if(action==='set_participant'){
   write('participant',id(data.participant_id));dependency('personal',id(data.personal_id));dependency('assignment',id(data.assignment_id));unresolved('participant',id(data.participant_id));
  }
  required(orderId);if(!orderId)return unknown();
  return finish();
 }
 if(action==='save_crew'||action==='set_crew_member'){
  const crew=id(data.id),name=id(data.name);
  result.kind='chain';chain('crew',crew);write('crew',crew);
  if(action==='save_crew'){
   if(result.expectedVersion===0)create('crew',crew);
   const crewName=name?.trim().toLowerCase()||null;chain('crew-name',crewName);write('crew-name',crewName);
  }else{dependency('personal',id(data.personal_id));}
  required(crew);if(!crew)return unknown();
  return finish();
 }
 if(action==='bind_participant_crew'){
  const participant=id(data.id)||id(data.participant_id),orderId=participantOrder(row,data,ctx),crew=id(data.crew_id);
  result.orderId=orderId;result.kind='chain';
  if(orderId)chain('order',orderId);else{chain('participant',participant);result.unresolved.push('order');}
  chain('participant',participant);write('order',orderId);write('participant-crew',participant);
  dependency('participant',participant);dependency('crew',crew);
  required(participant);if(!participant)return unknown();
  return finish();
 }
 if(action==='start'||sessionTransitions.has(action)||action==='record_progress'){
  const session=action==='record_progress'?id(data.session_id)||id(row.sessionKey):id(data.id)||id(row.sessionKey)||id(data.session_id);
  const orderId=order;
  result.orderId=orderId;result.kind='chain';chain('session',session);touch('order',orderId);dependency('order',orderId);
  if(action==='start'){create('session',session);dependency('participant',id(data.participant_id));result.version=0;unresolved('participant',id(data.participant_id));}
  else{dependency('session',session);}
  if(action==='record_progress'){create('progress',id(data.id));required(id(data.id));}
  required(session);unresolved('order',orderId);if(!session)return unknown();
  return finish();
 }
 if(action==='review_progress'){
  const progress=id(data.id);
  result.kind='chain';chain('progress',progress);write('progress',progress);dependency('progress',progress);dependency('order',order);
  required(progress);unresolved('order',order);if(!progress)return unknown();
  return finish();
 }
 if(action==='attach_photo'){
  const photo=id(data.id),progress=id(data.progress_id);
  result.kind='chain';chain('photo',photo);create('photo',photo);dependency('progress',progress);
  required(photo);required(progress);if(!photo||!progress)return unknown();
  return finish();
 }
 return unknown();
}

export const classifyOperation=classifyOperationDependencies;

function isQueued(input){
 const row=object(input);
 return !row.type||row.type==='operation';
}

function sameScope(left,right){
 if(!left.identityValid||!right.identityValid)return false;
 if(left.scope&&right.scope&&left.scope!==right.scope)return false;
 return left.orgId===right.orgId&&left.userId===right.userId;
}

/** A candidate is considered as a predecessor; callers should pass earlier rows, not the whole queue. */
export function operationDependsOn(input,previous,context={}){
 if(!isQueued(input)||!isQueued(previous))return false;
 const row=object(input),prior=object(previous),left=classifyOperationDependencies(row,context),right=classifyOperationDependencies(prior,context);
 if(!sameScope(left,right))return false;
 if(left.operationId&&right.operationId&&left.operationId===right.operationId)return false;
 if(left.conservative&&left.kind==='unknown'||right.conservative&&right.kind==='unknown')return true;
 if(right.kind==='configuration'){
  if(['conflict','denied','archived'].includes(prior.state))return false;
  return left.requiresConfiguration||left.kind==='configuration';
 }
 if(left.unresolved.includes('order')&&left.action!=='bind_participant_crew'&&right.chains.some(item=>item.type==='order'))return true;
 const chain=left.chains.some(item=>includes(right.chains,item));
 if(chain){
  if(left.version!==null&&right.version!==null&&left.version<right.version)return false;
  return true;
 }
 return intersects(left.dependsOn,right.writes);
}

/** UI guard: failed dependencies block; pending chains only block equal versions or explicit prerequisites. */
export function operationQueueBlocker(rows,candidate,context={}){
 const ctx=object(context),candidateIdentity=classifyOperationDependencies(candidate,ctx);
 const participantOrders=participantOrdersForScope(rows,ctx,candidateIdentity.scope);
 const resolved={...validatedDependencyContext(ctx,candidateIdentity.scope),participantOrders},historicalContext={...resolved,orderId:null},left=classifyOperationDependencies(candidate,resolved);
 for(const row of Array.isArray(rows)?rows:[]){
  if(row.type&&row.type!=='operation')continue;
  if(operationRecordReceiptValid(row))continue;
  if(!['pending','photos','conflict','denied'].includes(row.state))continue;
  const right=classifyOperationDependencies(row,historicalContext);
  if(!sameScope(left,right))continue;
  if(left.operationId&&left.operationId===operationId(row,object(row.body)))continue;
  const shared=left.chains.some(item=>includes(right.chains,item));
  const startDuplicate=left.action==='start'&&right.action==='start'&&left.orderId&&left.orderId===right.orderId&&id(object(object(candidate.body||candidate).data).participant_id)&&id(object(object(candidate.body||candidate).data).participant_id)===id(object(row.body?.data).participant_id);
  const related=operationDependsOn(candidate,row,historicalContext)||intersects(left.dependsOn,right.writes);
  if(['conflict','denied'].includes(row.state)){
   if(shared||startDuplicate||related)return {row,reason:row.state};
  }else if(startDuplicate||(shared?(left.version===null||right.version===null||left.version===right.version):related)){
   return {row,reason:'pending'};
  }
 }
 return null;
}

/** Required existence/version edges, excluding serialization on names or equal versions. */
export function operationRequiresProducer(left,right){
 if(!sameScope(left,right)||left.operationId&&left.operationId===right.operationId)return false;
 const required=unique([...left.dependsOn,...left.chains.filter(item=>['order','session','crew','progress','participant'].includes(item.type))]);
 if(intersects(required,right.creates))return true;
 if(right.action==='set_participant'&&intersects(left.dependsOn,right.writes.filter(item=>item.type==='participant')))return true;
 return left.version!==null&&right.version!==null&&left.version>right.version&&intersects(left.chains,right.chains);
}
