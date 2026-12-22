import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {IDBFactory} from 'fake-indexeddb';
import {archivedPrerequisiteBlocker} from '../lib/operationsHistory';
import {archiveOperationsOrder,queueOperation,enqueueOperation,flushOperations,records} from '../lib/operationsOffline';
import {operationsReceipt} from './operationsReceiptFixture';
import {historicalScope as scope,historicalUser as user,historicalUnitConflicts,dependentOrder,testUuid as uuid} from './operationsHistoricalConflictsFixture';
beforeEach(()=>{vi.stubGlobal('indexedDB',new IDBFactory());vi.stubGlobal('navigator',{});vi.stubGlobal('fetch',vi.fn(()=>{throw Error('network forbidden');}));});
afterEach(()=>{expect(fetch).not.toHaveBeenCalled();vi.unstubAllGlobals();});
const parent=()=>({...historicalUnitConflicts()[0],type:'archive',state:'archived'});
it('requires exact unit identity, not matching code/name',()=>{
 const row=parent(),child=dependentOrder(row.body.data.id,100),before=structuredClone(row);
 expect(archivedPrerequisiteBlocker([row],child,scope)?.code).toBe('prerequisite_unconfirmed');
 const other={...row,body:{...row.body,operation_id:uuid(300),data:{...row.body.data,id:uuid(301)}}};other.response=operationsReceipt(other.body,user);
 expect(archivedPrerequisiteBlocker([row,other],child,scope)).not.toBeNull();expect(row).toEqual(before);
});
it.each([false,true])('only verified receipt releases archived prerequisite: %s',valid=>{
 const row=parent();row.response=valid?operationsReceipt(row.body,user):{ok:true};
 expect(!!archivedPrerequisiteBlocker([row],dependentOrder(row.body.data.id,100),scope)).toBe(!valid);
});
it('archive of rename does not imply missing crew creation',()=>{
 const row=parent();row.body={...row.body,action:'save_crew',data:{id:uuid(20),name:'Crew',expected_version:2}};
 const child={org_id:row.body.org_id,operation_id:uuid(21),action:'bind_participant_crew',data:{id:uuid(22),crew_id:uuid(20)}};
 expect(archivedPrerequisiteBlocker([row],child,scope)).toBeNull();
});
it('isolates foreign users and organizations',()=>{
 const row=parent(),child=dependentOrder(row.body.data.id,100);
 for(const foreign of [scope.replace(user,uuid(98)),uuid(99)+':'+user])expect(archivedPrerequisiteBlocker([row],child,foreign)).toBeNull();
});
it('recovers legacy UUID without rewriting evidence',()=>{
 const row=parent(),child=dependentOrder(row.body.data.id,100);delete row.body.operation_id;
 const before=structuredClone(row);expect(archivedPrerequisiteBlocker([row],child,scope)).not.toBeNull();expect(row).toEqual(before);
});
it('enqueue checks archives atomically while independent work continues',async()=>{
 const body=parent().body;await queueOperation(scope,body);await archiveOperationsOrder(scope,body.operation_id);
 const child=dependentOrder(body.data.id,100),independent=dependentOrder(uuid(999),200);
 expect((await enqueueOperation(scope,child)).blocker.code).toBe('prerequisite_unconfirmed');
 expect((await enqueueOperation(scope,independent)).queued).toBe(true);
 const api=vi.fn(async body=>operationsReceipt(body,user));await flushOperations(scope,api);
 expect(api.mock.calls.map(([body])=>body.operation_id)).toEqual([independent.operation_id]);
});
it('archive while independent dispatch waits does not release queued dependent',async()=>{
 const body=parent().body,first=dependentOrder(uuid(999),200),child=dependentOrder(body.data.id,100);
 await queueOperation(scope,first);await queueOperation(scope,body);const saved=await queueOperation(scope,child);
 const api=vi.fn(async request=>{if(request.operation_id===first.operation_id)await archiveOperationsOrder(scope,body.operation_id);return operationsReceipt(request,user);});
 await flushOperations(scope,api);expect(api.mock.calls.map(([body])=>body.operation_id)).toEqual([first.operation_id]);
 expect((await records(scope)).find(row=>row.key===saved.key)).toEqual(saved);
});

it('contradictory legacy identity cannot release a recognizable prerequisite',()=>{
 const row=parent(),child=dependentOrder(row.body.data.id,100);row.body.org_id=uuid(999);
 expect(archivedPrerequisiteBlocker([row],child,scope)?.code).toBe('prerequisite_unconfirmed');
});
