import {describe,expect,it} from 'vitest';
import {classifyOperation,classifyOperationDependencies,operationDependencyKey,operationDependsOn,operationQueueBlocker,participantOrdersForScope} from '../lib/operationsDependencies';
import {classifyOperationDependencies as exportedClassifier} from '../lib/operationsOffline';

const org='org',scope=org+':user';
const ref=(type,id)=>({type,id});
const body=(action,data={},operationId=action)=>({org_id:org,operation_id:operationId,action,data});
let sequence=0;
const row=(action,data={},extra={})=>({scope,type:'operation',state:'pending',body:body(action,data,extra.operationId||`${action}:${++sequence}`),...extra});

describe('Operations dependency classification',()=>{
 it('classifies every supported action and exposes the same pure API from the offline module',()=>{
  expect(exportedClassifier).toBe(classifyOperationDependencies);
  expect(classifyOperation).toBe(classifyOperationDependencies);
  const actions={
   configure:{enabled:true,timezone:'UTC'},create_unit:{id:'unit',code:'kg'},save_order:{id:'order'},
   set_participant:{id:'order',participant_id:'participant'},publish:{id:'order'},cancel:{id:'order'},archive:{id:'order'},
   save_crew:{id:'crew',name:'Alpha',expected_version:0},set_crew_member:{id:'crew',personal_id:'person'},
   bind_participant_crew:{id:'participant',crew_id:'crew'},start:{id:'session',work_order_id:'order',participant_id:'participant'},
   pause:{id:'session',work_order_id:'order'},resume:{id:'session',work_order_id:'order'},finish:{id:'session',work_order_id:'order'},
   record_progress:{id:'progress',session_id:'session',work_order_id:'order'},review_progress:{id:'progress',work_order_id:'order'},
   attach_photo:{id:'photo',progress_id:'progress'}
  };
  for(const [action,data] of Object.entries(actions)){
   const result=classifyOperation(row(action,data));
   expect(result.known,action).toBe(true);
   expect(result.kind,action).not.toBe('unknown');
   expect(result.operationId,action).toBeTruthy();
   expect(result.requiresConfiguration,action).toBe(action!=='configure');
  }
 });

 it('does not mutate raw bodies, historical rows, photos or context',()=>{
  const data=body('record_progress',{id:'progress',session_id:'session',work_order_id:'order',expected_version:2});
  const historical={scope,type:'operation',state:'photos',body:data,photos:[{id:'photo',operation_id:'photo-operation',photo:{base64:'bytes'}}]};
  const context={participantOrders:new Map([['participant','order']])};
  const before=structuredClone(historical);
  Object.freeze(data.data);Object.freeze(data);Object.freeze(historical.photos[0].photo);Object.freeze(historical.photos[0]);Object.freeze(historical.photos);Object.freeze(historical);
  const result=classifyOperation(historical,context);
  expect(result.photos).toEqual([{id:'photo',operationId:'photo-operation'}]);
  expect(historical).toEqual(before);
  expect(context.participantOrders.get('participant')).toBe('order');
  expect(classifyOperation(data)).toMatchObject({chain:ref('session','session'),expectedVersion:2,version:2});
 });

 it('recovers historical scope and operation UUID from the IndexedDB key without trusting a conflict as a success',()=>{
  const historical={key:scope+':op:historical-uuid',scope,type:'operation',state:'conflict',error:'request_failed',body:{action:'create_unit',data:{id:'kg-id',code:'kg'}}};
  const result=classifyOperation(historical);
  expect(result).toMatchObject({operationId:'historical-uuid',scope,orgId:org,chain:ref('unit','kg-id'),known:true,conservative:false});
  expect(result.chains).toEqual([ref('unit','kg-id'),ref('unit-code','kg')]);
  expect(result.writes).toEqual([ref('unit','kg-id'),ref('unit-code','kg')]);
  expect(result.creates).toEqual([ref('unit','kg-id')]);
 });

 it('distinguishes an order that uses kg from an order that uses another unit',()=>{
  const historical=row('create_unit',{id:'kg-id',code:'kg'},{state:'conflict',error:'request_failed'});
  const dependent=row('save_order',{id:'order',unit_id:'kg-id',activity_id:'activity'});
  const independent=row('save_order',{id:'other-order',unit_id:'other-unit',activity_id:'activity'});
  expect(classifyOperation(dependent)).toMatchObject({chain:ref('order','order'),version:0,expectedVersion:null,creates:[ref('order','order')]});
  expect(classifyOperation(dependent).dependsOn).toEqual([ref('unit','kg-id'),ref('activity','activity')]);
  expect(operationDependsOn(dependent,historical)).toBe(true);
  expect(operationDependsOn(independent,historical)).toBe(false);
  expect(operationDependsOn(row('create_unit',{id:'new-id',code:'kg'}),historical)).toBe(true);
 });

 it('uses order IDs and versions for administrative mutations and optional references',()=>{
  const created=row('save_order',{id:'order',unit_id:'unit',activity_id:'activity',geofence_id:'geofence',planning_item_id:'planning'});
  const edited=row('save_order',{id:'order',expected_version:1});
  const participant=row('set_participant',{id:'order',participant_id:'participant',personal_id:'person',assignment_id:'assignment',expected_version:2});
  const publish=row('publish',{id:'order',expected_version:3});
  expect(classifyOperation(created).dependsOn).toEqual([ref('unit','unit'),ref('activity','activity'),ref('geofence','geofence'),ref('planning','planning')]);
  expect(classifyOperation(edited)).toMatchObject({chain:ref('order','order'),version:1,expectedVersion:1,creates:[]});
  expect(classifyOperation(participant).writes).toEqual([ref('order','order'),ref('participant','participant')]);
  expect(classifyOperation(participant).dependsOn).toEqual([ref('personal','person'),ref('assignment','assignment')]);
  expect(operationDependsOn(edited,created)).toBe(true);
  expect(operationDependsOn(participant,edited)).toBe(true);
  expect(operationDependsOn(publish,participant)).toBe(true);
  expect(operationDependsOn(created,publish)).toBe(false);
  expect(operationDependsOn(row('cancel',{id:'another-order',expected_version:3}),publish)).toBe(false);
  expect(operationDependsOn(row('archive',{id:'order',expected_version:4}),publish)).toBe(true);
 });

 it('uses crew IDs and names without conflating other crews',()=>{
  const alpha=row('save_crew',{id:'alpha',name:'  ALPHA ',expected_version:0});
  const member=row('set_crew_member',{id:'alpha',personal_id:'person',expected_version:1});
  const beta=row('save_crew',{id:'beta',name:'Beta',expected_version:0});
  const duplicateName=row('save_crew',{id:'another',name:'alpha',expected_version:0});
  expect(classifyOperation(alpha).chains).toEqual([ref('crew','alpha'),ref('crew-name','alpha')]);
  expect(classifyOperation(alpha).creates).toEqual([ref('crew','alpha')]);
  expect(classifyOperation(member).chain).toEqual(ref('crew','alpha'));
  expect(operationDependsOn(member,alpha)).toBe(true);
  expect(operationDependsOn(beta,alpha)).toBe(false);
  expect(operationDependsOn(duplicateName,alpha)).toBe(true);
 });

 it('resolves a historical crew binding from row or context and conservatively retains an unresolved participant',()=>{
  const binding=row('bind_participant_crew',{id:'participant',crew_id:'crew',expected_version:3});
  const publish=row('publish',{id:'order',expected_version:2});
  expect(classifyOperation(binding)).toMatchObject({chain:ref('participant','participant'),orderId:null,unresolved:['order']});
  expect(classifyOperation(binding).dependsOn).toEqual([ref('participant','participant'),ref('crew','crew')]);
  expect(operationDependsOn(binding,publish)).toBe(false);
  expect(operationDependsOn({...binding,orderId:'order'},publish)).toBe(true);
  expect(operationDependsOn({...binding,orderId:'wrong'},publish)).toBe(false);
  expect(operationDependsOn(binding,row('save_crew',{id:'crew',name:'Alpha',expected_version:0}))).toBe(true);
  expect(operationDependsOn(binding,row('create_unit',{id:'unit',code:'kg'}))).toBe(false);
  for(const context of [{scope,participantOrders:{participant:'order'}},{scope,participantOrders:new Map([['participant','order']])}]){
   expect(classifyOperation(binding,context)).toMatchObject({chain:ref('order','order'),orderId:'order',unresolved:[]});
  }
  expect(classifyOperation(body('bind_participant_crew',{id:'participant',crew_id:'crew'}),{scope,orderId:'order'})).toMatchObject({chain:ref('order','order'),orderId:'order'});
  expect(classifyOperation(binding,{orderId:'order'})).toMatchObject({chain:ref('participant','participant'),orderId:null,unresolved:['order']});
  expect(classifyOperation(binding,{scope,orderId:'order'})).toMatchObject({chain:ref('participant','participant'),orderId:null,unresolved:['order']});
  expect(classifyOperation(binding,{participantOrders:{participant:'order'}})).toMatchObject({chain:ref('participant','participant'),orderId:null,unresolved:['order']});
  expect(classifyOperation({...binding,orderId:'row-order'},{orderId:'context-order'}).orderId).toBe('row-order');
  expect(classifyOperation({...binding,body:body('bind_participant_crew',{id:'participant',work_order_id:'body-order'})},{orderId:'context-order'}).orderId).toBe('body-order');
  expect(classifyOperation({...binding,response:{order_id:'response-order'}}).orderId).toBeNull();
  const receipt={ok:true,operation_id:binding.body.operation_id,order_id:'response-order',order_version:4,data:{participant_id:'participant',membership_id:'membership',crew_name_snapshot:'Crew',org_id:binding.body.org_id}};
  expect(classifyOperation({...binding,response:receipt}).orderId).toBe('response-order');
 });

 it('orders starts, transitions and declarations by session version, not by progress or order ID',()=>{
  const start=row('start',{id:'session',work_order_id:'order',participant_id:'participant'});
  const declaration=row('record_progress',{id:'progress',session_id:'session',work_order_id:'order',expected_version:1});
  const pause=row('pause',{id:'session',work_order_id:'order',expected_version:2});
  const resume=row('resume',{id:'session',work_order_id:'order',expected_version:3});
  const finish=row('finish',{id:'session',work_order_id:'order',expected_version:4});
  expect(classifyOperation(start)).toMatchObject({chain:ref('session','session'),version:0,expectedVersion:null,creates:[ref('session','session')]});
  expect(classifyOperation(declaration)).toMatchObject({chain:ref('session','session'),creates:[ref('progress','progress')]});
  expect(operationDependsOn(declaration,start)).toBe(true);
  expect(operationDependsOn(pause,declaration)).toBe(true);
  expect(operationDependsOn(resume,pause)).toBe(true);
  expect(operationDependsOn(finish,resume)).toBe(true);
  expect(operationDependsOn(declaration,pause)).toBe(false);
  expect(operationDependsOn(row('record_progress',{id:'another-progress',session_id:'another-session',work_order_id:'order',expected_version:1}),start)).toBe(false);
  expect(operationDependsOn(row('start',{id:'another-session',work_order_id:'order',participant_id:'another-participant'}),start)).toBe(false);
  expect(classifyOperation({...declaration,sessionKey:'legacy-session',body:body('record_progress',{id:'progress',work_order_id:'order'})}).chain).toEqual(ref('session','legacy-session'));
  expect(classifyOperation(row('record_progress',{id:'progress',work_order_id:'order'}))).toMatchObject({known:true,kind:'unknown',conservative:true});
 });

 it('distinguishes progress reviews and photos from session versions',()=>{
  const progress=row('record_progress',{id:'progress',session_id:'session',work_order_id:'order',expected_version:1});
  const review=row('review_progress',{id:'progress',work_order_id:'order',expected_version:1});
  const photo=row('attach_photo',{id:'photo',progress_id:'progress'},{orderId:'order'});
  const anotherPhoto=row('attach_photo',{id:'another-photo',progress_id:'progress'});
  const otherProgress=row('review_progress',{id:'other-progress',work_order_id:'order',expected_version:1});
  expect(classifyOperation(review)).toMatchObject({chain:ref('progress','progress'),version:1});
  expect(operationDependsOn(review,progress)).toBe(true);
  expect(operationDependsOn(photo,progress)).toBe(true);
  expect(operationDependsOn(photo,review)).toBe(true);
  expect(operationDependsOn(anotherPhoto,photo)).toBe(false);
  expect(operationDependsOn(otherProgress,review)).toBe(false);
  expect(classifyOperation(photo)).toMatchObject({chain:ref('photo','photo'),orderId:'order',touches:[]});
 });

 it('models order writes versus order touches without blocking other sessions of the same order',()=>{
  const start=row('start',{id:'session',work_order_id:'order',participant_id:'participant'});
  const participant=row('set_participant',{id:'order',participant_id:'participant',expected_version:2});
  const otherStart=row('start',{id:'other-session',work_order_id:'order',participant_id:'other-participant'});
  const publish=row('publish',{id:'order',expected_version:3});
  expect(classifyOperation(start).touches).toEqual([ref('order','order')]);
  expect(classifyOperation(start).writes).toEqual([ref('session','session')]);
  expect(operationDependsOn(start,participant)).toBe(true);
  expect(operationDependsOn(publish,start)).toBe(false);
  expect(operationDependsOn(start,publish)).toBe(true);
  expect(operationDependsOn(otherStart,start)).toBe(false);
 });

 it('keeps administrative prerequisites ahead of start without creating reverse order edges',()=>{
  const created=row('save_order',{id:'order',unit_id:'unit',activity_id:'activity'});
  const participant=row('set_participant',{id:'order',participant_id:'participant',personal_id:'person',expected_version:1});
  const published=row('publish',{id:'order',expected_version:2});
  const start=row('start',{id:'session',work_order_id:'order',participant_id:'participant'});
  for(const prior of [created,participant,published]){
   expect(operationDependsOn(start,prior)).toBe(true);
   expect(operationDependsOn(prior,start)).toBe(false);
  }
  expect(operationQueueBlocker([start],published,{scope,orgId:org})).toBeNull();
  expect(operationQueueBlocker([published],start,{scope,orgId:org})).toMatchObject({row:published,reason:'pending'});
  expect(operationQueueBlocker([participant],start,{scope,orgId:org})).toMatchObject({row:participant,reason:'pending'});
 });

 it('treats configuration as an organization dependency only while a change is pending',()=>{
  const configure=row('configure',{enabled:true,timezone:'UTC'});
  const order=row('save_order',{id:'order',unit_id:'unit'});
  expect(classifyOperation(configure)).toMatchObject({kind:'configuration',chain:ref('configuration',org),conservative:true,requiresConfiguration:false});
  expect(operationDependsOn(order,configure)).toBe(true);
  expect(operationDependsOn(order,{...configure,state:'conflict'})).toBe(false);
  expect(operationDependsOn(order,{...configure,state:'denied'})).toBe(false);
  expect(operationDependsOn(row('configure',{enabled:false,timezone:'UTC'},{operationId:'new-config'}),{...configure,state:'conflict'})).toBe(false);
  expect(operationDependsOn(row('configure',{enabled:false,timezone:'UTC'},{operationId:'new-config'}),configure)).toBe(true);
 });

 it('quarantines unknown actions and missing primary IDs conservatively without crossing identity',()=>{
  const unknown=row('future_action',{id:'anything'});
  const known=row('save_order',{id:'order'});
  expect(classifyOperation(unknown)).toMatchObject({known:false,kind:'unknown',conservative:true,chain:ref('global',org)});
  expect(operationDependsOn(known,unknown)).toBe(true);
  expect(operationDependsOn(unknown,known)).toBe(true);
  expect(operationDependsOn({...known,scope:'org:other-user'},unknown)).toBe(false);
  expect(operationDependsOn({...known,scope:'other-org:user'},unknown)).toBe(false);
  expect(classifyOperation({...known,body:{...known.body,org_id:'other-org'}})).toMatchObject({known:true,kind:'unknown',conservative:true});
  expect(classifyOperation(row('save_order',{unit_id:'unit'}))).toMatchObject({known:true,kind:'unknown',conservative:true});
  expect(classifyOperation(row('save_order',{id:'order',expected_version:'2'}))).toMatchObject({kind:'unknown',conservative:true});
  expect(classifyOperation(row('create_unit',{id:'unit'}))).toMatchObject({kind:'entity',conservative:true});
 });

 it('uses stable keys and ignores archived/cache rows and identical operation IDs',()=>{
  expect(operationDependencyKey(ref('unit','a:b'))).toBe(JSON.stringify(['unit','a:b']));
  expect(operationDependencyKey(null)).toBeNull();
  const a=row('save_order',{id:'order'},{operationId:'same'});
  const replay={...a,key:'different',body:{...a.body}};
  expect(operationDependsOn(a,replay)).toBe(false);
  expect(operationDependsOn(row('publish',{id:'order'}),{...a,type:'archive'})).toBe(false);
  expect(operationDependsOn(row('publish',{id:'order'}),{...a,type:'cache'})).toBe(false);
 });

 it('does not infer a historical binding order from the current candidate selection',()=>{
  const historical=row('bind_participant_crew',{id:'participant',crew_id:'crew',expected_version:2},{state:'conflict'});
  const candidate=body('publish',{id:'selected-order',expected_version:3});
  expect(operationQueueBlocker([historical],candidate,{scope,orgId:org,orderId:'selected-order'})).toBeNull();
  expect(operationQueueBlocker([historical],candidate,{scope,orgId:org,orderId:'selected-order',participantOrders:{participant:'selected-order'}})).toMatchObject({row:historical,reason:'conflict'});
 });

 it('rejects shared resources and unknown barriers across organizations and users',()=>{
  const otherOrg='other-org',otherUser='other-user',unit={id:'unit',code:'kg'};
  const foreignOrg=row('create_unit',unit,{scope:otherOrg+':user',state:'conflict',body:{...body('create_unit',unit,'foreign-org'),org_id:otherOrg}});
  const foreignUser=row('create_unit',unit,{scope:org+':'+otherUser,state:'conflict',body:body('create_unit',unit,'foreign-user')});
  const valid=row('create_unit',unit,{state:'conflict'});
  const candidate=body('create_unit',{id:'new-unit',code:'kg'},'candidate');
  expect(operationQueueBlocker([foreignOrg,foreignUser],candidate,{scope,orgId:org})).toBeNull();
  expect(operationDependsOn(candidate,foreignOrg,{scope,orgId:org})).toBe(false);
  expect(operationDependsOn(candidate,foreignUser,{scope,orgId:org})).toBe(false);
  expect(operationQueueBlocker([foreignOrg,foreignUser,valid],candidate,{scope,orgId:org})).toMatchObject({row:valid,reason:'conflict'});
  const unknown=row('future_action',{id:'anything'},{scope:otherOrg+':user',state:'conflict',body:{...body('future_action',{id:'anything'},'unknown'),org_id:otherOrg}});
  expect(operationQueueBlocker([unknown],candidate,{scope,orgId:org})).toBeNull();
  expect(operationDependsOn(candidate,unknown,{scope,orgId:org})).toBe(false);
 });

 it('isolates historical keys, missing identities and contradictory scope fields',()=>{
  const prior={key:scope+':op:legacy',type:'operation',state:'conflict',body:{org_id:org,action:'create_unit',data:{id:'unit',code:'kg'}}};
  const candidate=body('create_unit',{id:'new-unit',code:'kg'},'candidate');
  expect(classifyOperation(prior)).toMatchObject({scope,orgId:org,userId:'user',identityValid:true});
  expect(operationDependsOn(candidate,prior,{scope,orgId:org})).toBe(true);
  expect(operationQueueBlocker([prior],candidate,{scope,orgId:org})).toMatchObject({row:prior,reason:'conflict'});
  expect(classifyOperation({...prior,scope,key:'legacy:op:legacy'}).identityValid).toBe(true);
  const missing={type:'operation',state:'conflict',body:{org_id:org,action:'create_unit',data:{id:'unit',code:'kg'}}};
  expect(classifyOperation(missing)).toMatchObject({known:true,orgId:org,userId:null,identityValid:false});
  expect(operationDependsOn(candidate,missing,{scope,orgId:org})).toBe(false);
  expect(operationQueueBlocker([missing],candidate,{scope,orgId:org})).toBeNull();
  const wrongOrg={...prior,scope,body:{...prior.body,org_id:'other-org'}};
  const wrongUser={...prior,scope,user_id:'other-user'};
  const wrongKey={...prior,scope:'other-org:other-user'};
  for(const row of [wrongOrg,wrongUser,wrongKey]){
   expect(classifyOperation(row).identityValid).toBe(false);
   expect(operationDependsOn(candidate,row,{scope,orgId:org})).toBe(false);
   expect(operationQueueBlocker([row],candidate,{scope,orgId:org})).toBeNull();
  }
 });

 it('validates raw candidate context and preserves same-user dependency and version blockers',()=>{
  const prior=row('save_crew',{id:'crew',name:'Alpha',expected_version:2},{state:'conflict'});
  const candidate={action:'set_crew_member',data:{id:'crew',personal_id:'person',expected_version:3}};
  expect(operationQueueBlocker([prior],candidate,{scope,orgId:org})).toMatchObject({row:prior,reason:'conflict'});
  expect(operationDependsOn(candidate,prior,{scope,orgId:org})).toBe(true);
  expect(operationQueueBlocker([prior],{...candidate,org_id:'other-org'},{scope,orgId:org})).toBeNull();
  expect(operationDependsOn({action:'future_action',data:{id:'x'},user_id:'other-user'},prior,{scope,orgId:org})).toBe(false);
  const pending=row('record_progress',{id:'entry',session_id:'session',work_order_id:'order',expected_version:2});
  const sameVersion=body('record_progress',{id:'next',session_id:'session',work_order_id:'order',expected_version:2},'next');
  const nextVersion=body('record_progress',{id:'next',session_id:'session',work_order_id:'order',expected_version:3},'next');
  expect(operationQueueBlocker([pending],sameVersion,{scope,orgId:org})).toMatchObject({row:pending,reason:'pending'});
  expect(operationQueueBlocker([pending],nextVersion,{scope,orgId:org})).toBeNull();
 });

 it('does not import participant mappings from another organization or user',()=>{
  const foreign=row('set_participant',{id:'foreign-order',participant_id:'participant',personal_id:'person'},{scope:'other-org:other-user',state:'pending',body:{...body('set_participant',{id:'foreign-order',participant_id:'participant',personal_id:'person'},'foreign'),org_id:'other-org'}});
  const candidate=body('bind_participant_crew',{id:'participant',crew_id:'crew',expected_version:2},'binding');
  expect(operationQueueBlocker([foreign],candidate,{scope,orgId:org,orderId:'current-order'})).toBeNull();
  const local=row('set_participant',{id:'current-order',participant_id:'participant',personal_id:'person'},{state:'conflict'});
  expect(operationQueueBlocker([local],candidate,{scope,orgId:org,orderId:'current-order'})).toMatchObject({row:local,reason:'conflict'});
 });

 it('requires a verifiable matching scope for external participant mappings',()=>{
  const binding=row('bind_participant_crew',{id:'participant',crew_id:'crew'});
  const mappings=[{participantOrders:{participant:'wrong'}},{scope:'other-org:user',participantOrders:{participant:'wrong'}},{scope:'org:other-user',participantOrders:{participant:'wrong'}},{scope,orgId:'other-org',participantOrders:{participant:'wrong'}},{scope,participantOrders:{participant:{orderId:'wrong',scope:'org:other-user'}}},{scope,participantOrders:{scope:'org:other-user',participant:'wrong'}}];
  for(const context of mappings)expect(classifyOperation(binding,context)).toMatchObject({chain:ref('participant','participant'),orderId:null,unresolved:['order']});
  expect(classifyOperation(binding,{scope,participantOrders:{participant:{orderId:'order',scope}}})).toMatchObject({chain:ref('order','order'),orderId:'order'});
  expect(classifyOperation(binding,{participantOrders:{scope,entries:{participant:'order'}}})).toMatchObject({chain:ref('order','order'),orderId:'order'});
  expect(classifyOperation({...binding,orderId:'wrong'},{scope,participantOrders:{participant:'order'}})).toMatchObject({chain:ref('participant','participant'),orderId:null,unresolved:['order']});
  expect(classifyOperation({...binding,response:{scope:'org:other-user',order_id:'wrong'}},{scope})).toMatchObject({chain:ref('participant','participant'),orderId:null,unresolved:['order']});
 });

 it('prefers same-scope queued evidence and ignores ambiguous participant associations',()=>{
  const local=row('set_participant',{id:'order',participant_id:'participant',personal_id:'person'});
  const conflicting=row('set_participant',{id:'other-order',participant_id:'participant',personal_id:'person'});
  const candidate=body('bind_participant_crew',{id:'participant',crew_id:'crew',expected_version:2},'binding');
  expect(operationQueueBlocker([local],candidate,{scope,participantOrders:{participant:'wrong'}})).toMatchObject({row:local,reason:'pending'});
  expect(participantOrdersForScope([local],{scope,participantOrders:{participant:'wrong'}},scope).get('participant')).toBe('order');
  expect(participantOrdersForScope([local,conflicting],{scope,participantOrders:{participant:'order'}},scope).has('participant')).toBe(false);
 });

 it('never assigns a foreign context order to a historical binding or a dependency',()=>{
  const binding=row('bind_participant_crew',{id:'participant',crew_id:'crew',expected_version:2},{state:'pending'});
  const foreign=row('publish',{id:'wrong',expected_version:2},{state:'conflict'});
  const context={scope:'other-org:other-user',orderId:'wrong'};
  expect(classifyOperation(binding,context)).toMatchObject({scope,chain:ref('participant','participant'),orderId:null,unresolved:['order']});
  expect(operationDependsOn(binding,foreign,context)).toBe(false);
  const verified=row('set_participant',{id:'order',participant_id:'participant',personal_id:'person'});
  expect(operationDependsOn(binding,verified,context)).toBe(true);
 });
});
