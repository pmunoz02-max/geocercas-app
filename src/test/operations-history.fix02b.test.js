import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {IDBFactory,IDBKeyRange} from 'fake-indexeddb';
import {normalizeHistoricalOperation} from '../lib/operationsHistory';
import {classifyOperationDependencies} from '../lib/operationsDependencies';
import {OPERATIONS_DB,acknowledgeOperation,archiveOperationsOrder,markOperation} from '../lib/operationsOffline';
import {operationsReceipt} from './operationsReceiptFixture';
import {historicalOrg as org,historicalUser as user,historicalScope as scope,historicalUnitConflicts,historicalProgressWithEvidence,testUuid as uuid} from './operationsHistoricalConflictsFixture';

let memoryDB;
beforeEach(()=>{
 memoryDB=new IDBFactory();vi.stubGlobal('indexedDB',memoryDB);vi.stubGlobal('IDBKeyRange',IDBKeyRange);
 vi.stubGlobal('fetch',vi.fn(()=>{throw Error('FIX-02B forbids network access');}));
});
afterEach(()=>{expect(fetch).not.toHaveBeenCalled();vi.unstubAllGlobals();vi.restoreAllMocks();});
const fixture=()=>historicalUnitConflicts()[0];
const codes=normalized=>normalized.issues.map(issue=>issue.code);
function deepFreeze(value){if(value&&typeof value==='object'){for(const item of Object.values(value))deepFreeze(item);Object.freeze(value);}return value;}
async function open(){return new Promise((resolve,reject)=>{const r=memoryDB.open(OPERATIONS_DB,1);r.onupgradeneeded=()=>r.result.createObjectStore('records',{keyPath:'key'});r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});}
async function seed(rows){const db=await open();try{await new Promise((resolve,reject)=>{const t=db.transaction('records','readwrite');for(const row of rows)t.objectStore('records').put(structuredClone(row));t.oncomplete=resolve;t.onerror=()=>reject(t.error);});}finally{db.close();}}
async function all(){const db=await open();try{return await new Promise((resolve,reject)=>{const r=db.transaction('records','readonly').objectStore('records').getAll();r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});}finally{db.close();}}

const cases=historicalUnitConflicts().map(row=>[row.body.data.code,row]);
describe('FIX-02B pure non-destructive historical normalization',()=>{
 it.each(cases)('%s: retains exact historical data and reuses FIX-01 classification',(_code,row)=>{
  const before=structuredClone(row);deepFreeze(row);
  const result=normalizeHistoricalOperation(row);
  expect(result).toMatchObject({scope,orgId:org,userId:user,operationId:row.body.operation_id,identityValid:true,knownAction:true,status:'normalized',canArchive:true});
  expect(result.original).toEqual(before);expect(result.original).not.toBe(row);
  expect(result.classification).toEqual(classifyOperationDependencies(row));
  expect(normalizeHistoricalOperation(row)).toEqual(result);expect(row).toEqual(before);
  result.original.body.data.label='Detached';expect(row).toEqual(before);
 });
 it.each(cases)('%s: recovers missing identity/UUID exclusively from a full canonical key',(_code,fixture)=>{
  const row=structuredClone(fixture);delete row.scope;delete row.body.org_id;delete row.body.operation_id;const before=structuredClone(row);
  const n=normalizeHistoricalOperation(row);
  expect(n).toMatchObject({scope,orgId:org,userId:user,operationId:fixture.body.operation_id,canArchive:true});
  expect(n.provenance.operationId).toEqual([{field:'key.operation_id',value:fixture.body.operation_id}]);
  expect(codes(n)).toContain('missing_field');expect(n.original).toEqual(before);expect(row).toEqual(before);
  expect(n.original.body).not.toHaveProperty('operation_id');expect(n.original).not.toHaveProperty('scope');
 });
 it('recovers explicit historical aliases without using the current UI or response',()=>{
  const row=fixture(),operation=row.body.operation_id;row.key='old-storage-key';delete row.scope;delete row.body.org_id;delete row.body.operation_id;
  Object.assign(row,{org_id:org,user_id:user,operation_id:operation});
  expect(normalizeHistoricalOperation(row)).toMatchObject({scope,orgId:org,userId:user,operationId:operation,canArchive:true});
 });
 it('accepts an opaque legacy suffix only when the operation UUID has another consistent source',()=>{
  const row=fixture();row.key=scope+':legacy:old-slot';
  expect(normalizeHistoricalOperation(row)).toMatchObject({canArchive:true,operationId:row.body.operation_id});
  delete row.body.operation_id;
  expect(normalizeHistoricalOperation(row)).toMatchObject({canArchive:false,operationId:null,status:'quarantined'});
 });
 it('preserves photos, revision, HTTP status, timestamps and all original diagnostics',()=>{
  const row=historicalProgressWithEvidence(),before=structuredClone(row),n=normalizeHistoricalOperation(row);
  expect(n.canArchive).toBe(true);expect(n.original).toEqual(before);expect(row).toEqual(before);
 });
 it('does not invent a missing revision or copy an entity/response UUID into operation identity',()=>{
  const row=fixture();delete row.revision;delete row.body.operation_id;row.key='old-slot';row.response={ok:true,operation_id:uuid(900)};
  const n=normalizeHistoricalOperation(row);
  expect(n.canArchive).toBe(false);expect(n.operationId).toBeNull();expect(n.original).not.toHaveProperty('revision');
  expect(codes(n)).toContain('unresolved_operation');
 });
 const ambiguous=[
  ['body org conflicts with scope',r=>{r.body.org_id=uuid(901);}],
  ['body user conflicts with scope',r=>{r.body.user_id=uuid(902);}],
  ['actor alias conflicts with scope',r=>{r.actorId=uuid(903);}],
  ['key scope conflicts with stored scope',r=>{r.key=org+':'+uuid(904)+':op:'+r.body.operation_id;}],
  ['key UUID conflicts with body UUID',r=>{r.key=scope+':op:'+uuid(905);}],
  ['top-level UUID conflicts with body UUID',r=>{r.operation_id=uuid(906);}],
  ['malformed explicit UUID is not silently replaced by key',r=>{r.body.operation_id='not-a-uuid';}],
  ['malformed scope is not repaired by surrounding metadata',r=>{r.scope=scope+':extra';}],
 ];
 it.each(ambiguous)('quarantines %s without mutating evidence',(_label,edit)=>{
  const row=fixture();edit(row);const before=structuredClone(row),n=normalizeHistoricalOperation(row);
  expect(n.status).toBe('quarantined');expect(n.canArchive).toBe(false);expect(n.issues.some(i=>i.severity==='error')).toBe(true);
  expect(n.original).toEqual(before);expect(row).toEqual(before);
 });
 it('detects an unknown action without pretending it has a known contract',()=>{
  const row=fixture();row.body.action='future_action';
  const n=normalizeHistoricalOperation(row);expect(n).toMatchObject({knownAction:false,status:'quarantined',canArchive:false});
  expect(codes(n)).toContain('unknown_action');expect(n.classification.kind).toBe('unknown');
 });
 it.each([null,{}, {key:'old-slot',type:'operation',body:{action:'create_unit'}}])('keeps incomplete identity quarantined: %j',row=>{
  const n=normalizeHistoricalOperation(row);expect(n.canArchive).toBe(false);expect(n.identityValid).toBe(false);expect(n.status).toBe('quarantined');
 });
});

describe('HIST-04 exact-UUID archival using normalized identities',()=>{
 it.each(cases)('%s: archives a key-recoverable UUID while preserving the original legacy body',async(_code,fixture)=>{
  const row=structuredClone(fixture);delete row.body.operation_id;await seed([row]);
  const archived=await archiveOperationsOrder(scope,fixture.body.operation_id);
  expect(archived).toMatchObject({key:row.key,scope,body:row.body,photos:row.photos,error:row.error,created:row.created,previous_revision:row.revision,type:'archive',state:'archived'});
  expect(archived.body).not.toHaveProperty('operation_id');expect(archived.revision).not.toBe(row.revision);
  if(row.error_status!==undefined)expect(archived.error_status).toBe(row.error_status);
  expect(await archiveOperationsOrder(scope,fixture.body.operation_id)).toEqual(archived);expect(await all()).toEqual([archived]);
 });
 it('archives a key-only identity without filling or rewriting missing original fields',async()=>{
  const row=fixture(),operation=row.body.operation_id;delete row.scope;delete row.body.org_id;delete row.body.operation_id;await seed([row]);
  const archived=await archiveOperationsOrder(scope,operation);
  expect(archived).toMatchObject({key:row.key,body:row.body,photos:row.photos,previous_revision:row.revision});
  expect(archived).not.toHaveProperty('scope');expect(archived.body).not.toHaveProperty('org_id');
 });
 it('quarantines duplicate canonical/legacy aliases instead of choosing the first',async()=>{
  const row=fixture(),alias={...row,key:scope+':legacy:'+row.body.operation_id};await seed([row,alias]);const before=await all();
  expect(await archiveOperationsOrder(scope,row.body.operation_id)).toBeNull();expect(await all()).toEqual(before);
 });
 it('refuses contradictory UUID claims even when one matches the requested UUID',async()=>{
  const row=fixture();row.key=scope+':op:'+uuid(910);await seed([row]);const before=await all();
  expect(await archiveOperationsOrder(scope,row.body.operation_id)).toBeNull();expect(await archiveOperationsOrder(scope,uuid(910))).toBeNull();
  expect(await all()).toEqual(before);
 });
 it.each(['organization','user'])('same UUID in another %s is preserved exactly',async(dimension)=>{
  const row=fixture(),otherOrg=dimension==='organization'?uuid(920):org,otherUser=dimension==='user'?uuid(921):user,otherScope=otherOrg+':'+otherUser;
  const other={...row,key:otherScope+':op:'+row.body.operation_id,scope:otherScope,body:{...row.body,org_id:otherOrg}};
  await seed([row,other]);await archiveOperationsOrder(scope,row.body.operation_id);
  expect((await all()).find(r=>r.key===other.key)).toEqual(other);
 });
 it('quarantines contradictory actor and unknown action records without changing stored evidence',async()=>{
  for(const edit of [r=>{r.body.actor_id=uuid(930);},r=>{r.body.action='future_action';}]){
   const row=fixture();edit(row);await seed([row]);const before=await all();
   expect(await archiveOperationsOrder(scope,row.body.operation_id)).toBeNull();expect(await all()).toEqual(before);
  }
 });
 it('retains photo bytes/diagnostics and fences late acknowledgments and errors',async()=>{
  const row=historicalProgressWithEvidence();await seed([row]);
  const archived=await archiveOperationsOrder(scope,row.body.operation_id);
  expect(archived).toMatchObject({body:row.body,photos:row.photos,photoErrors:row.photoErrors,error_status:409,previous_revision:row.revision});
  await acknowledgeOperation(row,operationsReceipt(row.body,user));await markOperation(row,'denied','late_failure',403);
  expect(await all()).toEqual([archived]);
 });
});
