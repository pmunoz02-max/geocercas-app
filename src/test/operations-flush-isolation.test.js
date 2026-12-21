import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {indexedDB,IDBKeyRange} from 'fake-indexeddb';
import {acknowledgeOperation,archiveOperationsOrder,archiveRejectedOperationPhoto,exportOperation,flushOperations,markOperation,queueOperation,records} from '../lib/operationsOffline';
import {operationsReceipt} from './operationsReceiptFixture';

const uuid=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const org=uuid(1),user=uuid(2),scope=org+':'+user;
const activity=uuid(10),kg=uuid(11),otherUnit=uuid(12),session=uuid(13),crewA=uuid(14),crewB=uuid(15),person=uuid(16);
const operation=(n,action,data)=>({org_id:org,operation_id:uuid(n),action,data});
const unit=()=>operation(100,'create_unit',{id:kg,code:'kg',label:'Kilograms',symbol:'kg',dimension:'mass',decimal_places:2});
const order=(n,id,unitId)=>operation(n,'save_order',{id:uuid(id),title:'Independent order',activity_id:activity,unit_id:unitId,target_quantity:2});
const progress=(n,id,version)=>operation(n,'record_progress',{id:uuid(id),session_id:session,work_order_id:uuid(30),expected_version:version,quantity:2});
const conflict=(code='version_conflict')=>Object.assign(Error(code),{status:409,code});
const response=body=>operationsReceipt(body,user);
const find=(rows,body)=>rows.find(row=>row.type==='operation'&&row.body.operation_id===body.operation_id);

async function flush(api){
 try{await flushOperations(scope,api);}
 catch(error){if(error?.status!==409&&!(error?.errors?.length&&error.errors.every(item=>item?.status===409)))throw error;}
}
async function flushStatus(api,status){
 try{await flushOperations(scope,api);}
 catch(error){if(error?.status!==status)throw error;}
}
const sentIds=api=>api.mock.calls.map(call=>call[0].operation_id);
const acknowledged=body=>response(body);

async function quarantine(body,code='request_failed'){
 const row=await queueOperation(scope,body);
 await markOperation(row,'conflict',code);
 return find(await records(scope),body);
}

function expectPreserved(actual,before){
 expect(actual).toMatchObject({key:before.key,scope:before.scope,body:before.body,photos:before.photos,revision:before.revision,created:before.created});
}

beforeEach(async()=>{
 globalThis.indexedDB=indexedDB;
 globalThis.IDBKeyRange=IDBKeyRange;
 await new Promise((resolve,reject)=>{const request=indexedDB.deleteDatabase('geofield-operations-v1');request.onsuccess=resolve;request.onerror=()=>reject(request.error);});
 let now=1700000000000;
 vi.spyOn(Date,'now').mockImplementation(()=>now++);
});

afterEach(()=>{vi.restoreAllMocks();});

describe('flushOperations conflict isolation regressions',()=>{
 it('dispatches an independent save_order after the historical kg conflict without resending either request',async()=>{
  const kgBody=unit(),orderBody=order(101,31,otherUnit);
  const historical=await quarantine(kgBody);
  const queued=await queueOperation(scope,orderBody);
  const api=vi.fn(async body=>response(body));

  await flush(api);

  const remaining=await records(scope);
  expectPreserved(find(remaining,kgBody),historical);
  expect(find(remaining,kgBody)).toMatchObject({state:'conflict',error:'request_failed'});
  expect(JSON.parse(await exportOperation(find(remaining,kgBody)))).toMatchObject({body:kgBody,state:'conflict',error:'request_failed',photos:[]});
  expect(api.mock.calls).toEqual([[orderBody]]);
  expect(remaining).toHaveLength(1);
  expect(find(remaining,orderBody)).toBeUndefined();
  expect(queued.body.operation_id).toBe(orderBody.operation_id);

  await flush(api);
  expect(api.mock.calls).toEqual([[orderBody]]);
  expectPreserved(find(await records(scope),kgBody),historical);
 });

 it('does not dispatch a save_order that references the conflicted kg unit',async()=>{
  const kgBody=unit(),dependent=order(101,31,kg);
  const historical=await quarantine(kgBody);
  const queued=await queueOperation(scope,dependent);
  const api=vi.fn(async body=>response(body));

  await flush(api);
  await flush(api);

  expect(api).not.toHaveBeenCalled();
  const remaining=await records(scope);
  expect(remaining).toHaveLength(2);
  expectPreserved(find(remaining,kgBody),historical);
  expect(find(remaining,kgBody)).toMatchObject({state:'conflict',error:'request_failed'});
  expectPreserved(find(remaining,dependent),queued);
  expect(['pending','blocked_dependency']).toContain(find(remaining,dependent).state);
  expect(find(remaining,dependent).body.data.unit_id).toBe(kg);
 });

 it('preserves the failed session version and never sends a later version on a subsequent flush',async()=>{
  const parent=progress(101,31,1),dependent=progress(102,32,2);
  const photo={id:uuid(33),operation_id:uuid(103),photo:{base64:'retained-photo',type:'image/png'}};
  const parentRow=await queueOperation(scope,parent,[photo]);
  const dependentRow=await queueOperation(scope,dependent);
  const api=vi.fn(async body=>{if(body.operation_id===parent.operation_id)throw conflict();return response(body);});

  await flush(api);
  await flush(api);

  expect(api.mock.calls).toEqual([[parent]]);
  const remaining=await records(scope);
  expect(remaining).toHaveLength(2);
  expectPreserved(find(remaining,parent),parentRow);
  expect(find(remaining,parent)).toMatchObject({state:'conflict',error:'version_conflict',photos:[photo]});
  expectPreserved(find(remaining,dependent),dependentRow);
  expect(['pending','blocked_dependency']).toContain(find(remaining,dependent).state);
  expect(find(remaining,dependent).body.data.expected_version).toBe(2);
 });

 it('continues with another crew after a crew conflict while retaining the failed crew chain',async()=>{
  const failed=operation(101,'save_crew',{id:crewA,expected_version:2,name:'Alpha revised',active:true});
  const dependent=operation(102,'set_crew_member',{id:crewA,expected_version:3,personal_id:person,active:true});
  const independent=operation(103,'save_crew',{id:crewB,expected_version:0,name:'Beta',active:true});
  const failedRow=await queueOperation(scope,failed);
  const dependentRow=await queueOperation(scope,dependent);
  await queueOperation(scope,independent);
  const api=vi.fn(async body=>{if(body.operation_id===failed.operation_id)throw conflict();return response(body);});

  await flush(api);

  const remaining=await records(scope);
  expectPreserved(find(remaining,failed),failedRow);
  expect(find(remaining,failed)).toMatchObject({state:'conflict',error:'version_conflict'});
  expectPreserved(find(remaining,dependent),dependentRow);
  expect(['pending','blocked_dependency']).toContain(find(remaining,dependent).state);
  expect(api.mock.calls).toEqual([[failed],[independent]]);
  expect(remaining.filter(row=>row.type==='operation')).toHaveLength(2);
  expect(find(remaining,independent)).toBeUndefined();

  await flush(api);
  expect(api.mock.calls).toEqual([[failed],[independent]]);
  expectPreserved(find(await records(scope),dependent),dependentRow);
 });

 it('replays an ambiguous independent order with identical UUID and body, then acknowledges it only once',async()=>{
  const body=order(101,31,otherUnit),row=await queueOperation(scope,body);
  const api=vi.fn().mockRejectedValueOnce(Error('timeout')).mockImplementation(async sent=>response(sent));

  await expect(flushOperations(scope,api)).rejects.toThrow('timeout');
  const pending=find(await records(scope),body);
  expectPreserved(pending,row);
  expect(pending).toMatchObject({state:'pending',body});

  await flush(api);
  await flush(api);

  expect(api.mock.calls).toEqual([[body],[body]]);
  expect(api.mock.calls[0][0]).toEqual(api.mock.calls[1][0]);
  expect(api.mock.calls[1][0].operation_id).toBe(body.operation_id);
  expect(await records(scope)).toEqual([]);
 });

 it('continues independent work after a transient failure but waits for its dependent version',async()=>{
  const parent=order(100,31,otherUnit),dependent=operation(101,'publish',{id:parent.data.id,expected_version:1});
  const independent=operation(102,'save_crew',{id:crewB,expected_version:0,name:'Beta',active:true});
  const parentRow=await queueOperation(scope,parent),dependentRow=await queueOperation(scope,dependent);
  await queueOperation(scope,independent);
  let attempts=0;
  const api=vi.fn(async body=>{if(body.operation_id===parent.operation_id&&++attempts===1)throw Object.assign(Error('retry_later'),{status:503,code:'retry_later'});return response(body);});

  await expect(flushOperations(scope,api)).rejects.toMatchObject({status:503,code:'retry_later'});
  expect(api.mock.calls).toEqual([[parent],[independent]]);
  expectPreserved(find(await records(scope),parent),parentRow);
  expectPreserved(find(await records(scope),dependent),dependentRow);

  await flush(api);
  await flush(api);
  expect(api.mock.calls).toEqual([[parent],[independent],[parent],[dependent]]);
  expect((await records(scope)).filter(row=>row.type==='operation')).toEqual([]);
  expect((await records(scope)).find(row=>row.id==='crew:'+crewB)).toMatchObject({value:{id:crewB,version:1}});
 });

 it('reports every failure while prioritizing permanent conflicts over earlier transient errors',async()=>{
  const pending=order(101,31,otherUnit),permanent=unit();
  await queueOperation(scope,pending);await queueOperation(scope,permanent);
  const api=vi.fn(async body=>{if(body.operation_id===pending.operation_id)throw Object.assign(Error('retry_later'),{status:503,code:'retry_later'});throw Object.assign(Error('request_failed'),{status:409,code:'request_failed'});});
  const failure=await flushOperations(scope,api).catch(error=>error);
  expect(failure).toMatchObject({status:409,code:'request_failed',operation_id:permanent.operation_id});
  expect(failure.errors.map(error=>[error.status,error.operation_id])).toEqual([[503,pending.operation_id],[409,permanent.operation_id]]);
  expect(find(await records(scope),pending)).toMatchObject({state:'pending'});
  expect(find(await records(scope),permanent)).toMatchObject({state:'conflict'});
 });

 it('keeps a failed photo and does not block a later session version or another photo',async()=>{
  const parent=progress(100,31,1),next=progress(103,32,2);
  const photo1={id:uuid(33),operation_id:uuid(101),photo:{base64:Buffer.from('first').toString('base64')}},photo2={id:uuid(34),operation_id:uuid(102),photo:{base64:Buffer.from('second').toString('base64')}};
  const row=await queueOperation(scope,parent,[photo1,photo2]);
  await queueOperation(scope,next);
  const api=vi.fn(async body=>{if(body.operation_id===photo1.operation_id)throw conflict('operation_conflict');return response(body);});

  await flush(api);
  await flush(api);

  expect(api.mock.calls.map(call=>call[0].operation_id)).toEqual([parent.operation_id,photo1.operation_id,photo2.operation_id,next.operation_id]);
  const remaining=find(await records(scope),parent);
  expectPreserved(remaining,{...row,photos:[photo1]});
  expect(remaining).toMatchObject({state:'photos',photoErrors:{[photo1.id]:{status:409,code:'operation_conflict'}}});
  expect(find(await records(scope),next)).toBeUndefined();
 });

 it('recognizes a historical photo conflict without blocking a confirmed session version',async()=>{
  const parent=progress(100,31,1),next=progress(103,32,2);
  const photo1={id:uuid(33),operation_id:uuid(101),photo:{base64:Buffer.from('first').toString('base64')}},photo2={id:uuid(34),operation_id:uuid(102),photo:{base64:Buffer.from('second').toString('base64')}};
  const row=await queueOperation(scope,parent,[photo1,photo2]);
  await acknowledgeOperation(row,response(parent));
  await markOperation(row,'conflict','request_failed');
  await queueOperation(scope,next);
  const api=vi.fn(async body=>response(body));

  await flush(api);
  await flush(api);

  expect(api.mock.calls.map(call=>call[0].operation_id)).toEqual([photo2.operation_id,next.operation_id]);
  const remaining=find(await records(scope),parent);
  expectPreserved(remaining,{...row,photos:[photo1]});
  expect(remaining).toMatchObject({state:'conflict',error:'request_failed'});
 });

 it('keeps unknown historical actions as a conservative barrier only for later rows',async()=>{
  const earlier=order(100,31,otherUnit),unknown=operation(101,'future_action',{id:uuid(32)}),later=order(102,33,otherUnit);
  await queueOperation(scope,earlier);
  const historical=await quarantine(unknown);
  await queueOperation(scope,later);
  const api=vi.fn(async body=>response(body));

  await flush(api);
  await flush(api);

  expect(api.mock.calls).toEqual([[earlier]]);
  expectPreserved(find(await records(scope),unknown),historical);
  expect(find(await records(scope),later)).toMatchObject({state:'pending'});
 });

 it('retains Web Locks and does not acknowledge or continue after an identity change',async()=>{
  const first=order(100,31,otherUnit),later=order(101,32,otherUnit);
  const firstRow=await queueOperation(scope,first);
  await queueOperation(scope,later);
  const descriptor=Object.getOwnPropertyDescriptor(navigator,'locks');
  const request=vi.fn(async(_name,callback)=>callback());
  Object.defineProperty(navigator,'locks',{configurable:true,value:{request}});
  let current=true;
  const api=vi.fn(async()=>{current=false;return response(first);});
  try{
   await flushOperations(scope,api,()=>current);
   expect(request).toHaveBeenCalledTimes(1);
   expect(request.mock.calls[0][0]).toBe('operations:'+scope);
   expect(api.mock.calls).toEqual([[first]]);
   expectPreserved(find(await records(scope),first),firstRow);
   expect(find(await records(scope),later)).toMatchObject({state:'pending'});
  }finally{if(descriptor)Object.defineProperty(navigator,'locks',descriptor);else delete navigator.locks;}
 });

 it('dispatches a dependency before its dependent even if it was queued later',async()=>{
  const parent=order(101,31,otherUnit),dependent=operation(100,'publish',{id:parent.data.id,expected_version:1});
  await queueOperation(scope,dependent);
  await queueOperation(scope,parent);
  const api=vi.fn(async body=>response(body));

  await flush(api);

  expect(api.mock.calls).toEqual([[parent],[dependent]]);
  expect(await records(scope)).toEqual([]);
 });

 it('recovers the order for a historical crew binding from a queued participant',async()=>{
  const orderId=uuid(31),participant=uuid(32);
  const parent=operation(100,'set_participant',{id:orderId,expected_version:1,participant_id:participant,personal_id:person,active:true});
  const binding=operation(101,'bind_participant_crew',{id:participant,expected_version:2,crew_id:crewA});
  const publish=operation(102,'publish',{id:orderId,expected_version:3});
  await queueOperation(scope,parent);await queueOperation(scope,binding);await queueOperation(scope,publish);
  const api=vi.fn(async body=>response(body));

  await flush(api);

  expect(api.mock.calls).toEqual([[parent],[binding],[publish]]);
  expect(await records(scope)).toEqual([]);
 });

 it.each([{scope:'other-org:other-user',orderId:'wrong'},{scope,orderId:'wrong'}])('does not let a foreign or selection-only context block a historical binding: %j',async context=>{
  const wrong=operation(100,'publish',{id:'wrong',expected_version:2});
  const binding=operation(101,'bind_participant_crew',{id:'participant',crew_id:'crew',expected_version:2});
  const wrongRow=await queueOperation(scope,wrong);await markOperation(wrongRow,'conflict','version_conflict',409);
  await queueOperation(scope,binding);
  const api=vi.fn(async body=>response(body));
  await flushOperations(scope,api,()=>true,context);
  expect(api.mock.calls).toEqual([[binding]]);
  expect(find(await records(scope),wrong)).toMatchObject({state:'conflict'});
  expect(find(await records(scope),binding)).toBeUndefined();
 });

 it('dispatches interleaved orders, sessions and crews in their own dependency/version order',async()=>{
  const orderA=order(100,31,otherUnit),participantA=operation(101,'set_participant',{id:orderA.data.id,expected_version:1,participant_id:uuid(41),personal_id:person,active:true}),publishA=operation(102,'publish',{id:orderA.data.id,expected_version:2});
  const startB=operation(103,'start',{id:uuid(51),work_order_id:uuid(32),participant_id:uuid(42)}),progressB=operation(104,'record_progress',{id:uuid(61),session_id:uuid(51),work_order_id:uuid(32),expected_version:1,quantity:2}),pauseB=operation(105,'pause',{id:uuid(51),work_order_id:uuid(32),expected_version:2});
  const startC=operation(106,'start',{id:uuid(52),work_order_id:uuid(33),participant_id:uuid(43)}),progressC=operation(107,'record_progress',{id:uuid(62),session_id:uuid(52),work_order_id:uuid(33),expected_version:1,quantity:3});
  const crew=operation(108,'save_crew',{id:crewA,expected_version:0,name:'Alpha',active:true}),member=operation(109,'set_crew_member',{id:crewA,expected_version:1,personal_id:person,active:true}),otherCrew=operation(110,'save_crew',{id:crewB,expected_version:0,name:'Beta',active:true});
  for(const value of [publishA,pauseB,progressC,member,otherCrew,progressB,startC,startB,participantA,crew,orderA])await queueOperation(scope,value);
  const api=vi.fn(async body=>acknowledged(body));
  await flush(api);
  const sent=sentIds(api),index=value=>sent.indexOf(value.operation_id);
  expect(new Set(sent).size).toBe(11);
  expect(index(orderA)).toBeLessThan(index(participantA));expect(index(participantA)).toBeLessThan(index(publishA));
  expect(index(startB)).toBeLessThan(index(progressB));expect(index(progressB)).toBeLessThan(index(pauseB));
  expect(index(startC)).toBeLessThan(index(progressC));expect(index(crew)).toBeLessThan(index(member));
  expect(index(otherCrew)).toBeGreaterThanOrEqual(0);expect((await records(scope)).filter(r=>r.type==='operation')).toEqual([]);
  expect(new Set((await records(scope)).filter(r=>r.type==='cache'&&r.id?.startsWith('session:')).map(r=>r.value.id))).toEqual(new Set([uuid(51),uuid(52)]));
 });

 it('does not deadlock a participant creation and a start that references it',async()=>{
  const orderId=uuid(31),participant=uuid(41),sessionId=uuid(51);
  const parent=operation(100,'set_participant',{id:orderId,expected_version:1,participant_id:participant,personal_id:person,active:true});
  const start=operation(101,'start',{id:sessionId,work_order_id:orderId,participant_id:participant});
  const independent=operation(102,'save_crew',{id:crewB,expected_version:0,name:'Independent',active:true});
  await queueOperation(scope,parent);await queueOperation(scope,start);await queueOperation(scope,independent);
  const api=vi.fn(async body=>acknowledged(body));
  await flush(api);await flush(api);
  if(!sentIds(api).includes(start.operation_id))expect((await records(scope)).filter(r=>r.type==='operation').map(r=>[r.body.operation_id,r.state])).toEqual(expect.arrayContaining([[parent.operation_id,'pending'],[start.operation_id,'pending']]));
  expect(sentIds(api)).toEqual([parent.operation_id,start.operation_id,independent.operation_id]);
  expect((await records(scope)).filter(r=>r.type==='operation')).toEqual([]);
 });

 it('does not deadlock order creation/publication and a start for that order',async()=>{
  const orderId=uuid(31),participant=uuid(41),sessionId=uuid(51);
  const parent=order(100,31,otherUnit),assign=operation(101,'set_participant',{id:orderId,expected_version:1,participant_id:participant,personal_id:person,active:true}),publish=operation(102,'publish',{id:orderId,expected_version:2}),start=operation(103,'start',{id:sessionId,work_order_id:orderId,participant_id:participant});
  await queueOperation(scope,parent);await queueOperation(scope,assign);await queueOperation(scope,publish);await queueOperation(scope,start);
  const api=vi.fn(async body=>acknowledged(body));
  await flush(api);await flush(api);
  if(!sentIds(api).length)expect((await records(scope)).filter(r=>r.type==='operation').map(r=>r.state)).toEqual(['pending','pending','pending','pending']);
  expect(sentIds(api)).toEqual([parent.operation_id,assign.operation_id,publish.operation_id,start.operation_id]);
  expect((await records(scope)).filter(r=>r.type==='operation')).toEqual([]);
 });

 it('keeps a failed order chain quarantined while independent orders and crews continue',async()=>{
  const orderId=uuid(31),participant=uuid(41);
  const parent=order(100,31,otherUnit),assign=operation(101,'set_participant',{id:orderId,expected_version:1,participant_id:participant,personal_id:person,active:true}),publish=operation(102,'publish',{id:orderId,expected_version:2});
  const independentOrder=order(103,32,otherUnit),independentCrew=operation(104,'save_crew',{id:crewB,expected_version:0,name:'Independent',active:true});
  const parentRow=await queueOperation(scope,parent),assignRow=await queueOperation(scope,assign),publishRow=await queueOperation(scope,publish);await queueOperation(scope,independentOrder);await queueOperation(scope,independentCrew);
  const api=vi.fn(async body=>{if(body.operation_id===parent.operation_id)throw conflict('request_failed');return acknowledged(body);});
  await flush(api);await flush(api);
  expect(sentIds(api)).toEqual([parent.operation_id,independentOrder.operation_id,independentCrew.operation_id]);
  const all=await records(scope);
  expectPreserved(find(all,parent),parentRow);expect(find(all,parent)).toMatchObject({state:'conflict',error:'request_failed'});
  expectPreserved(find(all,assign),assignRow);expectPreserved(find(all,publish),publishRow);
 });

 it('releases a dependent after explicit parent archive without archiving it or losing its UUID',async()=>{
  const parent=order(100,31,otherUnit),dependent=operation(101,'publish',{id:parent.data.id,expected_version:1}),independent=operation(102,'save_crew',{id:crewB,expected_version:0,name:'Independent',active:true});
  const parentRow=await queueOperation(scope,parent),dependentRow=await queueOperation(scope,dependent);await queueOperation(scope,independent);
  await markOperation(parentRow,'conflict','request_failed');
  const first=vi.fn(async body=>acknowledged(body));await flush(first);
  expect(sentIds(first)).toEqual([independent.operation_id]);expect((await records(scope)).find(r=>r.body?.operation_id===dependent.operation_id).type).toBe('operation');
  await archiveOperationsOrder(scope,parent.operation_id);
  const second=vi.fn(async body=>{if(body.operation_id===dependent.operation_id)throw Object.assign(Error('not_found'),{status:404,code:'not_found'});return acknowledged(body);});
  await flushStatus(second,404);
  expect(sentIds(second)).toEqual([dependent.operation_id]);
  const all=await records(scope);
  expect(all.find(r=>r.body?.operation_id===parent.operation_id)).toMatchObject({type:'archive',state:'archived',body:parent});
  expectPreserved(all.find(r=>r.body?.operation_id===dependent.operation_id),dependentRow);
  expect(all.find(r=>r.body?.operation_id===dependent.operation_id)).toMatchObject({type:'operation',state:'denied',error:'not_found'});
 });

 it('keeps rejected historical photos isolated while versions and independent entities continue',async()=>{
  const parent=progress(100,31,1),next=progress(101,32,2),independent=operation(102,'save_crew',{id:crewB,expected_version:0,name:'Independent',active:true});
  const rejected={id:uuid(71),operation_id:uuid(103),photo:{base64:Buffer.from('rejected').toString('base64')}},pending={id:uuid(72),operation_id:uuid(104),photo:{base64:Buffer.from('pending').toString('base64')}};
  const row=await queueOperation(scope,parent,[rejected,pending]);await acknowledgeOperation(row,response(parent));await markOperation(row,'conflict','request_failed');
  await queueOperation(scope,next);await queueOperation(scope,independent);
  const api=vi.fn(async body=>{if(body.operation_id===pending.operation_id)throw Object.assign(Error('retry_later'),{status:503,code:'retry_later'});return acknowledged(body);});
  await flushStatus(api,503);
  expect(sentIds(api)).toEqual([pending.operation_id,next.operation_id,independent.operation_id]);
  const retained=(await records(scope)).find(r=>r.body?.operation_id===parent.operation_id);
  expect(retained.photos).toEqual([rejected,pending]);expect(retained.state).toBe('conflict');
  await archiveRejectedOperationPhoto(scope,parent.operation_id,rejected.id);
  const retry=vi.fn(async body=>acknowledged(body));await flush(retry);
  expect(sentIds(retry)).toEqual([pending.operation_id]);
  const archived=(await records(scope)).find(r=>r.body?.operation_id===parent.operation_id);
  expect(archived).toMatchObject({type:'operation',state:'photos',photos:[],archivedPhotos:[{id:rejected.id,photo:rejected.photo}]});
 });
});
