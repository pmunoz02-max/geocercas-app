import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {IDBFactory,IDBKeyRange} from 'fake-indexeddb';
import {OPERATIONS_DB,acknowledgeOperation,archiveOperationsOrder,enqueueOperation,exportOperation,flushOperations,queueOperation,records} from '../lib/operationsOffline';
import {classifyOperationDependencies,operationQueueBlocker} from '../lib/operationsDependencies';
import {operationsReceiptValid} from '../lib/operationsReceipts';
import {operationsReceipt} from './operationsReceiptFixture';
import {dependentOrder,historicalOrg as org,historicalUser as user,historicalScope as scope,historicalUnitConflicts,historicalProgressWithEvidence,testUuid as uuid} from './operationsHistoricalConflictsFixture';

// Deliberately RED safety contracts are labelled REGRESSION. Do not use it.fails,
// skip or todo: until functional fixes exist, the runner must report these failures.
// Positive controls distinguish proven protections from unproven data-loss risks.
let memoryDB;
beforeEach(()=>{
 memoryDB=new IDBFactory();
 vi.stubGlobal('indexedDB',memoryDB);
 vi.stubGlobal('IDBKeyRange',IDBKeyRange);
 vi.stubGlobal('navigator',{onLine:false});
 vi.stubGlobal('fetch',vi.fn(()=>{throw Error('FIX-02A forbids network access');}));
});
afterEach(()=>{expect(globalThis.fetch).not.toHaveBeenCalled();vi.unstubAllGlobals();vi.restoreAllMocks();});

// Only the private in-memory IDBFactory is used, including legacy fixture seeding.
async function storeRows(rows){
 const db=await new Promise((resolve,reject)=>{const r=memoryDB.open(OPERATIONS_DB,1);r.onupgradeneeded=()=>r.result.createObjectStore('records',{keyPath:'key'});r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
 try{await new Promise((resolve,reject)=>{const t=db.transaction('records','readwrite');for(const row of rows)t.objectStore('records').put(structuredClone(row));t.oncomplete=resolve;t.onerror=()=>reject(t.error);});}finally{db.close();}
}
async function allRows(){
 const db=await new Promise((resolve,reject)=>{const r=memoryDB.open(OPERATIONS_DB,1);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
 try{return await new Promise((resolve,reject)=>{const r=db.transaction('records','readonly').objectStore('records').getAll();r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});}finally{db.close();}
}
const context={scope,orgId:org,userId:user};
const byOperation=(rows,id)=>rows.find(row=>row.body?.operation_id===id);
const callIds=api=>api.mock.calls.map(([body])=>body.operation_id);
const failure=(status,code)=>Object.assign(Error(code),{status,code});
const cases=historicalUnitConflicts().map(row=>[row.body.data.code,row]);

// 1. A parent archive must not pretend an unconfirmed prerequisite was fulfilled.
describe('FIX-02A: archived unconfirmed producers',()=>{
 it.each(cases)('[REGRESSION] %s: retain dependent prerequisites after producer archive',async(_code,fixture)=>{
  const originals=historicalUnitConflicts();await storeRows(originals);
  const dependent=dependentOrder(fixture.body.data.id,100),independent=dependentOrder(uuid(999),200);
  const queued=await queueOperation(scope,dependent);await queueOperation(scope,independent);
  const api=vi.fn(async body=>{if(body.operation_id===dependent.operation_id)throw failure(404,'not_found');return operationsReceipt(body,user);});
  await flushOperations(scope,api);
  expect(callIds(api)).toEqual([independent.operation_id]);
  expect(byOperation(await records(scope),dependent.operation_id)).toEqual(queued);
  for(const row of originals)expect(byOperation(await records(scope),row.body.operation_id)).toEqual(row);
  const archived=await archiveOperationsOrder(scope,fixture.body.operation_id);
  expect(archived).toMatchObject({key:fixture.key,scope,body:fixture.body,photos:fixture.photos,error:fixture.error,created:fixture.created,type:'archive',state:'archived',previous_revision:fixture.revision});
  expect(archived.revision).not.toBe(fixture.revision);
  const sibling=originals.find(row=>row.key!==fixture.key);
  expect(byOperation(await records(scope),sibling.body.operation_id)).toEqual(sibling);
  api.mockClear();
  await flushOperations(scope,api).catch(error=>{expect(error).toMatchObject({status:404,code:'not_found'});});
  const after=byOperation(await records(scope),dependent.operation_id);
  expect(after).toMatchObject({key:queued.key,scope,body:queued.body,photos:queued.photos,revision:queued.revision});
  expect.soft(callIds(api),'archiving is not server confirmation of the missing unit').toEqual([]);
  expect.soft(after.state,'dependent must remain safely unsent, not acquire a secondary 404').toBe('pending');
 });
 it('[REGRESSION] a non-unit order producer also retains its unsatisfied publication prerequisite after archive',async()=>{
  const body=dependentOrder(uuid(910),900),parent=await queueOperation(scope,body);
  const historical={...parent,state:'conflict',error:'version_conflict',error_status:409};
  await storeRows([historical]);
  const publication={org_id:org,operation_id:uuid(902),action:'publish',data:{id:body.data.id,expected_version:1}};
  const dependent=await queueOperation(scope,publication);
  const api=vi.fn(async()=>{throw failure(404,'not_found');});
  await flushOperations(scope,api);expect(api).not.toHaveBeenCalled();
  const archived=await archiveOperationsOrder(scope,body.operation_id);
  expect(archived).toMatchObject({body:historical.body,photos:historical.photos,error:'version_conflict',error_status:409,previous_revision:historical.revision});
  await flushOperations(scope,api).catch(error=>{expect(error).toMatchObject({status:404,code:'not_found'});});
  const remaining=byOperation(await records(scope),publication.operation_id);
  expect(remaining).toMatchObject({key:dependent.key,scope,body:publication,photos:dependent.photos,revision:dependent.revision});
  expect.soft(api,'archived creation is not an existing server-side order').not.toHaveBeenCalled();
  expect.soft(remaining.state).toBe('pending');
 });
 it('CONTROL: archiving a synthetic progress preserves its full photo and diagnostic evidence',async()=>{
  const row=historicalProgressWithEvidence();await storeRows([row]);
  const archived=await archiveOperationsOrder(scope,row.body.operation_id);
  expect(archived).toMatchObject({key:row.key,scope,body:row.body,photos:row.photos,photoErrors:row.photoErrors,error:row.error,error_status:409,created:row.created,previous_revision:row.revision});
  expect((await records(scope))[0]).toEqual(archived);
 });
});

// 2. A portable historical export must not lose the recorded diagnostic metadata.
describe('FIX-02A: historical export completeness',()=>{
 it.each(cases)('[REGRESSION] %s: export historical identity, revision, dates and HTTP diagnosis',async(_code,row)=>{
  await storeRows([row]);const before=await allRows();
  const exported=JSON.parse(await exportOperation(row));
  expect(exported).toMatchObject({scope,body:row.body,photos:row.photos,state:row.state,error:row.error});
  expect(await allRows()).toEqual(before);
  const metadata={key:row.key,type:row.type,revision:row.revision,created:row.created};
  if(Object.hasOwn(row,'error_status'))metadata.error_status=row.error_status;
  expect(exported).toMatchObject(metadata);
 });
 it('[REGRESSION] export an archived progress without losing archive metadata or rejection status',async()=>{
  const row=historicalProgressWithEvidence();await storeRows([row]);
  const archived=await archiveOperationsOrder(scope,row.body.operation_id),before=await allRows();
  const exported=JSON.parse(await exportOperation(archived));
  expect(exported).toMatchObject({scope,body:row.body,photos:row.photos,photoErrors:row.photoErrors,error:row.error});
  expect(await allRows()).toEqual(before);
  expect(exported).toMatchObject({key:archived.key,created:row.created,revision:archived.revision,previous_revision:row.revision,archived_at:archived.archived_at,error_status:409});
 });
 it('CONTROL: kg does not gain an invented HTTP status and photo bytes are retained in current exports',async()=>{
  const [kg]=historicalUnitConflicts(),photoRow=historicalProgressWithEvidence();
  const kgExport=JSON.parse(await exportOperation(kg)),photoExport=JSON.parse(await exportOperation(photoRow));
  expect(kgExport).not.toHaveProperty('error_status');
  expect(photoExport.photos).toEqual(photoRow.photos);expect(photoExport.photoErrors).toEqual(photoRow.photoErrors);
  expect(historicalUnitConflicts()[0]).toEqual(kg);
 });
});

// 3. A truthy response alone is not a valid acknowledgment.
describe('FIX-02A: invalid historical receipts',()=>{
 it.each(cases)('[REGRESSION] %s: invalid response must not bypass a failed dependency at enqueue',async(_code,fixture)=>{
  // Corrupted legacy response variant; the real kg/tm fixtures themselves have no response.
  const row={...fixture,response:{ok:true}};await storeRows([row]);const before=await allRows();
  expect(operationsReceiptValid(row.body,row.response,{userId:user})).toBe(false);
  const dependent=dependentOrder(row.body.data.id,300);
  const blocker=operationQueueBlocker([row],dependent,context);
  const result=await enqueueOperation(scope,dependent,[],undefined,context);
  expect(byOperation(await records(scope),row.body.operation_id)).toEqual(before[0]);
  expect.soft(blocker,'truthy but invalid receipt cannot satisfy a prerequisite').not.toBeNull();
  expect.soft(result.queued,'do not enqueue dependent behind a falsely acknowledged producer').toBe(false);
 });
 it('CONTROL: invalid receipt does not delete a parent or send its photos during flush',async()=>{
  const row={...historicalProgressWithEvidence(),state:'photos',response:{ok:true}};
  await storeRows([row]);const before=await allRows();
  const api=vi.fn(async()=>({ok:true}));
  await expect(flushOperations(scope,api)).rejects.toMatchObject({code:'invalid_response',status:503});
  expect(api.mock.calls).toEqual([[row.body]]);
  expect(await allRows()).toEqual(before);
 });
 it('CONTROL: direct invalid acknowledgment conserves UUID, body, photos and diagnostics',async()=>{
  const row=historicalProgressWithEvidence();await storeRows([row]);const before=await allRows();
  await expect(acknowledgeOperation(row,{ok:true})).rejects.toMatchObject({code:'invalid_response'});
  expect(await allRows()).toEqual(before);
 });
 it.each(cases)('CONTROL %s: a receipt for another operation or organization never acknowledges the original',async(_code,row)=>{
  await storeRows([row]);const before=await allRows(),receipt=operationsReceipt(row.body,user);
  for(const invalid of [{...receipt,operation_id:uuid(920)},{...receipt,data:{...receipt.data,org_id:uuid(921)}}]){
   expect(operationsReceiptValid(row.body,invalid,{userId:user})).toBe(false);
   await expect(acknowledgeOperation(row,invalid)).rejects.toMatchObject({code:'invalid_response'});
   expect(await allRows()).toEqual(before);
  }
 });
 it('CONTROL: a matching valid unit receipt permits a dependent without rewriting either body',async()=>{
  const [fixture]=historicalUnitConflicts();const row={...fixture,state:'photos',response:operationsReceipt(fixture.body,user)};
  await storeRows([row]);const original=structuredClone(row),dependent=dependentOrder(row.body.data.id,400),request=structuredClone(dependent);
  expect(operationsReceiptValid(row.body,row.response,{userId:user})).toBe(true);
  expect(operationQueueBlocker([row],dependent,context)).toBeNull();
  expect((await enqueueOperation(scope,dependent,[],undefined,context)).queued).toBe(true);
  expect(byOperation(await records(scope),row.body.operation_id)).toEqual(original);expect(dependent).toEqual(request);
 });
});

// 4. Recoverable legacy metadata is not permission to invent identity or alter payloads.
describe('FIX-02A: legacy identity and scope',()=>{
 it.each(cases)('CONTROL %s: recover identity and operation UUID from a canonical legacy key without mutation',(_code,fixture)=>{
  const row=structuredClone(fixture);delete row.scope;delete row.body.org_id;delete row.body.operation_id;
  const before=structuredClone(row),classified=classifyOperationDependencies(row);
  expect(classified).toMatchObject({identityValid:true,scope,orgId:org,userId:user,operationId:fixture.body.operation_id});
  expect(row).toEqual(before);
 });
 it('[REGRESSION] an exact key-recoverable operation UUID remains archivable without rewriting its legacy body',async()=>{
  const [fixture]=historicalUnitConflicts(),row=structuredClone(fixture);delete row.body.operation_id;
  await storeRows([row]);const before=await allRows();
  expect(classifyOperationDependencies(row).operationId).toBe(fixture.body.operation_id);
  const archived=await archiveOperationsOrder(scope,fixture.body.operation_id);
  if(archived)expect(archived).toMatchObject({key:row.key,scope,body:row.body,photos:row.photos,error:row.error});
  else expect(await allRows()).toEqual(before);
  expect(archived,'known scope and exact key UUID should not make the historical operation inaccessible').not.toBeNull();
 });
 it('CONTROL: contradictory org/key identity is not inferred from the current UI context or archived',async()=>{
  const [fixture]=historicalUnitConflicts(),row={...fixture,body:{...fixture.body,org_id:uuid(800)}};
  const before=structuredClone(row);await storeRows([row]);
  expect(classifyOperationDependencies(row,context)).toMatchObject({identityValid:false,kind:'unknown'});
  expect(await archiveOperationsOrder(scope,row.body.operation_id)).toBeNull();expect(await allRows()).toEqual([before]);
 });
 it('CONTROL: missing historical identity is not borrowed from the active user',()=>{
  const row={type:'operation',state:'conflict',body:{action:'create_unit',operation_id:uuid(820),data:{id:uuid(821),code:'legacy'}}},before=structuredClone(row);
  expect(classifyOperationDependencies(row,context).identityValid).toBe(false);expect(row).toEqual(before);
 });
 it.each(['organization','user'])('CONTROL: same UUID in another %s is neither blocked nor archived by this scope',async(dimension)=>{
  const [row]=historicalUnitConflicts(),foreignOrg=dimension==='organization'?uuid(830):org,foreignUser=dimension==='user'?uuid(831):user,foreignScope=foreignOrg+':'+foreignUser;
  const foreign={...row,scope:foreignScope,key:foreignScope+':op:'+row.body.operation_id,body:{...row.body,org_id:foreignOrg}};
  await storeRows([row,foreign]);const snapshot=structuredClone(foreign),candidate=dependentOrder(row.body.data.id,850);
  candidate.org_id=foreignOrg;
  expect(operationQueueBlocker([row],candidate,{scope:foreignScope,orgId:foreignOrg,userId:foreignUser})).toBeNull();
  await archiveOperationsOrder(scope,row.body.operation_id);
  expect(await records(foreignScope)).toEqual([snapshot]);
 });
});
