import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {IDBFactory} from 'fake-indexeddb';
import {operationRecordReceiptValid,validateOperationRecordReceipt} from '../lib/operationsReceipts';
import {normalizeHistoricalOperation,archivedPrerequisiteBlocker} from '../lib/operationsHistory';
import {operationQueueBlocker} from '../lib/operationsDependencies';
import {queueOperation,markOperation,acknowledgeOperation,archiveOperationsOrder,enqueueOperation,flushOperations,records,projectOperationsSession} from '../lib/operationsOffline';
import {operationsReceipt} from './operationsReceiptFixture';
import {historicalScope as scope,historicalUser as user,historicalUnitConflicts,dependentOrder,testUuid as uuid} from './operationsHistoricalConflictsFixture';
beforeEach(()=>{vi.stubGlobal('indexedDB',new IDBFactory());vi.stubGlobal('navigator',{});vi.stubGlobal('fetch',vi.fn(()=>{throw Error('network forbidden');}));});
afterEach(()=>{expect(fetch).not.toHaveBeenCalled();vi.unstubAllGlobals();});
const fixture=()=>historicalUnitConflicts()[0];
it.each(historicalUnitConflicts().map(row=>[row.body.data.code,row]))('%s: truthy invalid response never confirms historical producer',(_code,row)=>{
 row.response={ok:true};const before=structuredClone(row),child=dependentOrder(row.body.data.id,100);
 expect(operationRecordReceiptValid(row)).toBe(false);expect(operationQueueBlocker([row],child,{scope})).not.toBeNull();
 expect(archivedPrerequisiteBlocker([{...row,type:'archive'}],child,scope)).not.toBeNull();
 normalizeHistoricalOperation(row);expect(row).toEqual(before);
});
it.each(['uuid','org','user','version','action'])('rejects receipt mismatch: %s',field=>{
 const row=fixture();row.body={...row.body,action:'save_order',data:dependentOrder(uuid(50),100).data};row.response=operationsReceipt(row.body,user);
 if(field==='uuid')row.response.operation_id=uuid(999);
 if(field==='org')row.response.data.org_id=uuid(999);
 if(field==='user')row.actor_id=uuid(999);
 if(field==='version')row.response.data.version=99;
 if(field==='action')row.body.action='publish';
 expect(operationRecordReceiptValid(row)).toBe(false);
});
it('recovers legacy identity for receipt checks without changing payload or UUID',()=>{
 const row=fixture();row.response=operationsReceipt(row.body,user);delete row.body.operation_id;delete row.body.org_id;delete row.scope;
 const before=structuredClone(row);expect(operationRecordReceiptValid(row)).toBe(true);expect(row).toEqual(before);
 row.scope='foreign:user';expect(operationRecordReceiptValid(row)).toBe(false);
});
it('photos state alone is not confirmation, while valid receipt releases dependencies',()=>{
 const row={...fixture(),state:'photos'},child=dependentOrder(fixture().body.data.id,100);
 expect(operationQueueBlocker([row],child,{scope})).not.toBeNull();
 row.response=operationsReceipt(row.body,user);expect(operationRecordReceiptValid(row)).toBe(true);expect(operationQueueBlocker([row],child,{scope})).toBeNull();
});
it('sync checker never returns an async photo verification as truthy confirmation',()=>{
 const row=fixture();row.body.action='attach_photo';row.response={ok:true};expect(operationRecordReceiptValid(row)).toBe(false);
});
it('invalid acknowledgement preserves complete durable evidence and independent dispatch',async()=>{
 const row=fixture(),saved=await queueOperation(scope,row.body,[{id:uuid(60),photo:{base64:'evidence'}}]);
 await expect(acknowledgeOperation(saved,{ok:true})).rejects.toMatchObject({code:'invalid_response'});
 expect((await records(scope)).find(item=>item.key===saved.key)).toEqual(saved);
 await markOperation(saved,'conflict','original_diagnostic',409);
 const child=dependentOrder(saved.body.data.id,100);expect((await enqueueOperation(scope,child)).queued).toBe(false);
 const independent=dependentOrder(uuid(999),200);await enqueueOperation(scope,independent);
 const api=vi.fn(async body=>operationsReceipt(body,user));await flushOperations(scope,api);expect(api.mock.calls.map(([body])=>body.operation_id)).toEqual([independent.operation_id]);
 const archived=await archiveOperationsOrder(scope,row.body.operation_id);expect(operationRecordReceiptValid(archived)).toBe(false);expect(archived.photos).toEqual(saved.photos);
});
it('reconciliation projects an unconfirmed photos-state session instead of silently dropping it',()=>{
 const row=fixture();row.state='photos';row.response={ok:true};row.body={...row.body,action:'start',data:{id:uuid(70),work_order_id:uuid(71),participant_id:uuid(72)}};
 expect(projectOperationsSession(null,[row],user,uuid(71))).toMatchObject({id:uuid(70),device_pending:true});
 row.response=operationsReceipt(row.body,user);expect(operationRecordReceiptValid(row)).toBe(true);expect(projectOperationsSession(null,[row],user,uuid(71))).toBeNull();
});
