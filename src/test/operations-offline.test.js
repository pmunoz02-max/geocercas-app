import {beforeEach,describe,it,expect} from 'vitest';
import {indexedDB,IDBKeyRange} from 'fake-indexeddb';
import {records,queueOperation,flushOperations,cachedOperations,acknowledgeOperation,markOperation,operationsScope,projectOperationsSession,archiveOperationsOrder,operationsSyncDetails} from '../lib/operationsOffline';
import {operationsWords} from '../lib/operationsWords';
import {operationsReceipt} from './operationsReceiptFixture';
const org='11111111-1111-4111-8111-111111111111',scope=org+':user-a',other=org+':user-b';
const body=(version=1)=>({org_id:org,operation_id:crypto.randomUUID(),action:'record_progress',data:{id:crypto.randomUUID(),session_id:'session',work_order_id:'order',expected_version:version,quantity:2}});
beforeEach(async()=>{globalThis.indexedDB=indexedDB;globalThis.IDBKeyRange=IDBKeyRange;await new Promise((resolve,reject)=>{const r=indexedDB.deleteDatabase('geofield-operations-v1');r.onsuccess=resolve;r.onerror=()=>reject(r.error);});});
describe('Operations durable offline queue',()=>{
 it('keeps bytes and UUIDs across module reload, isolated by identity',async()=>{const b=body(),photo={id:'p',operation_id:'po',photo:{base64:'bytes'}};await queueOperation(scope,b,[photo]);const reopened=await import('../lib/operationsOffline');expect((await reopened.records(scope))[0].photos).toEqual([photo]);expect((await records(scope))[0].body.operation_id).toBe(b.operation_id);expect(await records(other)).toEqual([]);});
 it('rejects changed organization and missing identity',async()=>{expect(()=>operationsScope(org,null)).toThrow();await expect(queueOperation(scope,{...body(),org_id:'other'})).rejects.toThrow('identity_changed');});
 it('retains an identical body after ambiguous network failure',async()=>{const b=body();await queueOperation(scope,b);await expect(flushOperations(scope,async()=>{throw Error('timeout');})).rejects.toThrow();expect((await records(scope))[0].body).toEqual(b);await flushOperations(scope,async sent=>{expect(sent).toEqual(b);return operationsReceipt(sent);});expect((await records(scope)).filter(x=>x.type==='operation')).toHaveLength(0);});
 it('sends version chains in order and atomically stores acknowledged version',async()=>{await queueOperation(scope,body(2));await queueOperation(scope,body(1));const sent=[];await flushOperations(scope,async b=>{sent.push(b.data.expected_version);return operationsReceipt(b);});expect(sent).toEqual([1,2]);expect((await cachedOperations(scope,'session:order')).version).toBe(3);});
 it('never regresses a newer acknowledged session on replay',async()=>{const a=await queueOperation(scope,body(1)),b=await queueOperation(scope,body(2));await acknowledgeOperation(b,operationsReceipt(b.body));await acknowledgeOperation(a,operationsReceipt(a.body));expect((await cachedOperations(scope,'session:order')).version).toBe(3);});
 it('preserves photos on partial upload and does not redeclare the progress',async()=>{const b=body();await queueOperation(scope,b,[{id:'p1',operation_id:'o1',photo:{base64:Buffer.from('1').toString('base64')}},{id:'p2',operation_id:'o2',photo:{base64:Buffer.from('2').toString('base64')}}]);let uploads=0;await expect(flushOperations(scope,async sent=>{if(sent.action==='attach_photo'&&++uploads===2)throw Error('timeout');return operationsReceipt(sent);})).rejects.toThrow();let row=(await records(scope)).find(x=>x.type==='operation');expect(row.state).toBe('photos');expect(row.photos.map(x=>x.id)).toEqual(['p2']);const calls=[];await flushOperations(scope,async sent=>{calls.push(sent);return operationsReceipt(sent);});expect(calls).toHaveLength(1);expect(calls[0].operation_id).toBe('o2');expect((await records(scope)).filter(x=>x.type==='operation')).toHaveLength(0);});
 it.each([403,409,422])('quarantines %s without changing quantities or versions',async status=>{const b=body();await queueOperation(scope,b);await expect(flushOperations(scope,async()=>{throw Object.assign(Error('blocked'),{status,code:'conflict'});})).rejects.toThrow();const row=(await records(scope))[0];expect(row.body).toEqual(b);expect(row.state).toBe(status===409?'conflict':'denied');let called=false;await flushOperations(scope,async()=>{called=true;});expect(called).toBe(false);});
 it('does not acknowledge or upload photos after an identity change',async()=>{await queueOperation(scope,body(),[{id:'p',operation_id:'po',photo:{}}]);let active=true;await flushOperations(scope,async()=>{active=false;return {ok:true};},()=>active);expect((await records(scope))[0].state).toBe('pending');expect(await records(other)).toEqual([]);});
 it('preserves quota/storage errors rather than pretending success',async()=>{const saved=globalThis.indexedDB;globalThis.indexedDB={open(){throw Error('QuotaExceededError');}};try{await expect(queueOperation(scope,body())).rejects.toThrow('Quota');}finally{globalThis.indexedDB=saved;}});
 it('maintains identical ES/EN/FR UI keys',()=>{for(const lang of ['en','fr'])expect(Object.keys(operationsWords[lang]).sort()).toEqual(Object.keys(operationsWords.es).sort());});
 it('derives synchronization from persisted rows and every failure without hiding permanent conflicts',()=>{
  const pending={type:'operation',state:'pending'},conflict={type:'operation',state:'conflict'},transient=Object.assign(Error('retry_later'),{status:503}),permanent=Object.assign(Error('request_failed'),{status:409});
  expect(operationsSyncDetails({after:[pending,conflict],failure:transient})).toMatchObject({state:'partial',conflict:true,pending:true,transient:true,permanent:false});
  expect(operationsSyncDetails({after:[pending],failure:{errors:[transient,permanent]}})).toMatchObject({state:'partial',conflict:true,pending:true,transient:true,permanent:true});
  expect(operationsSyncDetails({after:[conflict]})).toMatchObject({state:'conflict',conflict:true,pending:false});
  expect(operationsSyncDetails({after:[pending]})).toMatchObject({state:'pending',conflict:false,pending:true});
  expect(operationsSyncDetails({after:[]})).toMatchObject({state:'complete',conflict:false,pending:false});
  expect(operationsSyncDetails({after:[],refreshed:false})).toMatchObject({state:'partial'});
  const photo={id:'photo'},confirmedBody=body(),row={scope,body:confirmedBody,response:operationsReceipt(confirmedBody),type:'operation',state:'photos',photos:[photo],photoErrors:{photo:{status:503,code:'retry_later'}}};
  expect(operationsSyncDetails({after:[row]})).toMatchObject({state:'pending',conflict:false,pending:true});
  expect(operationsSyncDetails({after:[{...row,photoErrors:{photo:{code:'retry_later'}}}]})).toMatchObject({state:'pending',conflict:false,pending:true});
  expect(operationsSyncDetails({after:[{...row,photoErrors:{photo:{status:409,code:'operation_conflict'}}}]})).toMatchObject({state:'conflict',conflict:true,pending:false});
 });
 it('projects an offline start, declaration, pause, resume and finish without confirming them',async()=>{
  const actions=[['start',{id:'session',work_order_id:'order',participant_id:'person'}],['record_progress',{id:'entry',session_id:'session',work_order_id:'order',expected_version:1,quantity:2}],['pause',{id:'session',work_order_id:'order',expected_version:2}],['resume',{id:'session',work_order_id:'order',expected_version:3}],['finish',{id:'session',work_order_id:'order',expected_version:4}]];
  for(const [action,data] of actions)await queueOperation(scope,{org_id:org,operation_id:crypto.randomUUID(),action,data:{...data,captured_at:new Date().toISOString()}});
  const rows=(await records(scope)).filter(x=>x.type==='operation');const projected=projectOperationsSession(null,rows,'user-a','order');expect(projected).toMatchObject({state:'completed',version:5,device_pending:true});expect(projectOperationsSession(null,rows,'user-a','another-order')).toBeNull();
  const calls=[];await flushOperations(scope,async b=>{calls.push(b.action);return operationsReceipt(b);});expect(calls).toEqual(actions.map(a=>a[0]));
 });
 it('does not count already-confirmed transitions twice after an ambiguous response',()=>{const confirmed={id:'session',version:2,state:'paused'};const rows=[{state:'pending',body:{action:'pause',data:{id:'session',work_order_id:'order',expected_version:1}}}];expect(projectOperationsSession(confirmed,rows,'user-a','order')).toEqual(confirmed);});

 it('archives only exact UUIDs, never automatically archiving dependents or another order',async()=>{const a=body(),b=body(2),other={...body(),data:{...body().data,work_order_id:'other-order'}};await queueOperation(scope,a,[{id:'photo',photo:{base64:'retained'}}]);await queueOperation(scope,b);await queueOperation(scope,other);expect(await archiveOperationsOrder(scope,'order')).toBeNull();await archiveOperationsOrder(scope,'order',a.operation_id);let all=await records(scope);expect(all.filter(x=>x.type==='archive')).toHaveLength(1);expect(all.find(x=>x.body.operation_id===a.operation_id).photos[0].photo.base64).toBe('retained');expect(all.find(x=>x.body.operation_id===b.operation_id).type).toBe('operation');expect(all.find(x=>x.body.operation_id===other.operation_id).type).toBe('operation');await archiveOperationsOrder(scope,b.operation_id);all=await records(scope);expect(all.filter(x=>x.type==='archive')).toHaveLength(2);expect(all.find(x=>x.body.operation_id===other.operation_id).type).toBe('operation');});

 it('archives only the selected administrative request when no order is attached',async()=>{const a={...body(),action:'configure',data:{enabled:true}},b={...body(),action:'create_unit',data:{id:'unit'}};await queueOperation(scope,a);await queueOperation(scope,b);await archiveOperationsOrder(scope,undefined,a.operation_id);const all=await records(scope);expect(all.find(r=>r.body.operation_id===a.operation_id).type).toBe('archive');expect(all.find(r=>r.body.operation_id===b.operation_id).type).toBe('operation');});

 it('archives a historical save_order without order metadata and fences late acknowledgments',async()=>{
  const operation=crypto.randomUUID(),order=crypto.randomUUID(),photo={id:'photo',operation_id:crypto.randomUUID(),photo:{base64:'evidence'}};
  const save={org_id:org,operation_id:operation,action:'save_order',data:{id:order,title:'Historical',unit_id:'unit'}},dependent={...body(),data:{...body().data,work_order_id:order}};
  const row=await queueOperation(scope,save,[photo]);await queueOperation(scope,dependent);
  expect(row.orderId).toBeUndefined();await markOperation(row,'conflict','request_failed');
  const archived=await archiveOperationsOrder(scope,operation);
  expect(archived).toMatchObject({key:row.key,scope,type:'archive',state:'archived',body:save,photos:[photo],error:'request_failed',previous_revision:row.revision});
  expect(archived.revision).not.toBe(row.revision);
  expect(await archiveOperationsOrder(scope,operation)).toEqual(archived);
  await acknowledgeOperation(row,{ok:true});
  const all=await records(scope);
  expect(all.find(r=>r.body.operation_id===operation)).toEqual(archived);
  expect(all.find(r=>r.body.operation_id===dependent.operation_id).type).toBe('operation');
 });

 it('isolates identical operation UUIDs by organization and user',async()=>{
  const operation=crypto.randomUUID(),otherOrg='22222222-2222-4222-8222-222222222222',scopes=[scope,other,otherOrg+':user-a'];
  for(const value of scopes)await queueOperation(value,{org_id:value.split(':')[0],operation_id:operation,action:'configure',data:{enabled:true}});
  await archiveOperationsOrder(scope,operation);
  expect((await records(scope))[0].type).toBe('archive');
  expect((await records(other))[0].type).toBe('operation');
  expect((await records(otherOrg+':user-a'))[0].type).toBe('operation');
 });

 it('finds a historical exact UUID under a legacy key without archiving another row',async()=>{
  const operation=crypto.randomUUID(),otherOperation=crypto.randomUUID();
  await queueOperation(scope,{org_id:org,operation_id:otherOperation,action:'create_unit',data:{id:'other'}});
  await new Promise((resolve,reject)=>{const open=indexedDB.open('geofield-operations-v1',1);open.onsuccess=()=>{const db=open.result,tx=db.transaction('records','readwrite');tx.objectStore('records').put({key:scope+':legacy:'+operation,scope,type:'operation',state:'conflict',revision:'old',body:{org_id:org,operation_id:operation,action:'save_order',data:{id:'order'}},photos:[]});tx.oncomplete=()=>{db.close();resolve();};tx.onerror=()=>{db.close();reject(tx.error);};};open.onerror=()=>reject(open.error);});
  const archived=await archiveOperationsOrder(scope,operation);
  expect(archived).toMatchObject({key:scope+':legacy:'+operation,type:'archive',body:{operation_id:operation},previous_revision:'old'});
  expect((await records(scope)).find(r=>r.body.operation_id===otherOperation).type).toBe('operation');
 });

});
