import {serializeOperationExport} from '../lib/operationsExport';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {IDBFactory} from 'fake-indexeddb';
import {Blob as NodeBlob} from 'node:buffer';
import {appendLocalArchiveDecision} from '../lib/operationsHistory';
import {operationRecordReceiptValid} from '../lib/operationsReceipts';
import {OPERATIONS_DB,archiveOperationsOrder,archiveRejectedOperationPhoto,acknowledgeOperation,acknowledgePhoto,markOperation,exportOperation,readOperationExport,records} from '../lib/operationsOffline';
import {operationsReceipt} from './operationsReceiptFixture';
import {historicalScope as scope,historicalUser as user,historicalOrg as org,historicalUnitConflicts,historicalProgressWithEvidence,testUuid as uuid} from './operationsHistoricalConflictsFixture';
let memory;
beforeEach(()=>{memory=new IDBFactory();vi.stubGlobal('indexedDB',memory);vi.stubGlobal('Blob',NodeBlob);vi.stubGlobal('navigator',{});vi.stubGlobal('fetch',vi.fn(()=>{throw Error('no network');}));});
afterEach(()=>{expect(fetch).not.toHaveBeenCalled();vi.unstubAllGlobals();});
async function seed(rows){const db=await new Promise((resolve,reject)=>{const r=memory.open(OPERATIONS_DB,1);r.onupgradeneeded=()=>r.result.createObjectStore('records',{keyPath:'key'});r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});try{await new Promise((resolve,reject)=>{const t=db.transaction('records','readwrite');for(const row of rows)t.objectStore('records').put(row);t.oncomplete=resolve;t.onerror=()=>reject(t.error);});}finally{db.close();}}
const fixture=()=>historicalUnitConflicts()[0];
const options={decisionId:uuid(800),reason:'Reviewed duplicate catalogue request locally'};
it.each(historicalUnitConflicts().map(row=>[row.body.data.code,row]))('%s: records exact before/after, local identity, UTC and reason atomically',async(_code,row)=>{
 await seed([row]);const result=await archiveOperationsOrder(scope,row.body.operation_id,options),history=result.localHistory,decision=history.decisions[0];
 expect(history.originalRecord).toEqual(row);expect(history.decisions).toHaveLength(1);
 expect(decision).toMatchObject({id:options.decisionId,operationId:row.body.operation_id,scope,orgId:org,userId:user,reason:options.reason,origin:'local',confirmsServer:false,timeSource:'device_clock',before:{state:row.state,revision:row.revision,type:'operation'},after:{state:'archived',revision:result.revision,type:'archive'}});
 expect(new Date(decision.at).toISOString()).toBe(decision.at);expect(decision.at).toBe(result.archived_at);
 expect(result.body).toEqual(row.body);expect(result.photos).toEqual(row.photos);expect(result.error).toBe(row.error);expect(operationRecordReceiptValid(result)).toBe(false);expect(await records(scope)).toEqual([result]);
});
it('pure builder does not mutate the source or use a server confirmation',()=>{
 const row=fixture(),before=structuredClone(row),result={...row,type:'archive',state:'archived',revision:uuid(801)};
 const next=appendLocalArchiveDecision(row,result,{scope,id:uuid(802),at:'2026-12-21T00:00:00.000Z',reason:'manual'});
 expect(row).toEqual(before);expect(result).not.toHaveProperty('localHistory');expect(next.localHistory.originalRecord).toEqual(before);expect(next.localHistory.decisions[0].confirmsServer).toBe(false);
});
it('repeated clicks and retries append only one decision, also with stale expectedRevision',async()=>{
 const row=fixture();await seed([row]);const first=await archiveOperationsOrder(scope,row.body.operation_id,{...options,expectedRevision:row.revision});
 expect(await archiveOperationsOrder(scope,row.body.operation_id,{...options,expectedRevision:row.revision})).toEqual(first);
 expect(await archiveOperationsOrder(scope,row.body.operation_id)).toEqual(first);expect(first.localHistory.decisions).toHaveLength(1);
});
it('concurrent tabs cannot lose audit entries or archive one operation twice',async()=>{
 const row=fixture();await seed([row]);const results=await Promise.all([archiveOperationsOrder(scope,row.body.operation_id,{reason:'Tab A'}),archiveOperationsOrder(scope,row.body.operation_id,{reason:'Tab B'})]);
 expect(results[0]).toEqual(results[1]);expect(results[0].localHistory.decisions).toHaveLength(1);expect(await records(scope)).toEqual([results[0]]);
});
it('rejects stale expected revision without writing a decision',async()=>{
 const row=fixture();await seed([row]);expect(await archiveOperationsOrder(scope,row.body.operation_id,{...options,expectedRevision:uuid(999)})).toBeNull();expect(await records(scope)).toEqual([row]);
});
it('prevents decision identifier reuse for another operation',async()=>{
 const rows=historicalUnitConflicts();await seed(rows);await archiveOperationsOrder(scope,rows[0].body.operation_id,options);
 expect(await archiveOperationsOrder(scope,rows[1].body.operation_id,options)).toBeNull();expect((await records(scope)).find(row=>row.key===rows[1].key)).toEqual(rows[1]);
});
it('preserves missing legacy state/revision and original UUID fields without backfilling',async()=>{
 const row=fixture();delete row.state;delete row.revision;delete row.body.operation_id;delete row.body.org_id;delete row.scope;await seed([row]);
 const result=await archiveOperationsOrder(scope,fixture().body.operation_id,options),decision=result.localHistory.decisions[0];
 expect(result.localHistory.originalRecord).toEqual(row);expect(decision.before).toEqual({type:'operation'});expect(result).not.toHaveProperty('previous_revision');expect(result.body).not.toHaveProperty('operation_id');expect(result).not.toHaveProperty('scope');expect(decision.operationId).toBe(fixture().body.operation_id);
});
it('does not invent a decision or original snapshot for a previously archived legacy row',async()=>{
 const row={...fixture(),type:'archive',state:'archived'};delete row.archived_at;await seed([row]);
 expect(await archiveOperationsOrder(scope,row.body.operation_id)).toEqual(row);expect((await records(scope))[0]).not.toHaveProperty('localHistory');
});
it('refuses contradictory identity and foreign scope without mutating history',async()=>{
 const row=fixture();await seed([row]);expect(await archiveOperationsOrder(org+':'+uuid(999),row.body.operation_id,options)).toBeNull();
 await seed([{...row,body:{...row.body,actor_id:uuid(999)}}]);const before=await records(scope);expect(await archiveOperationsOrder(scope,row.body.operation_id,options)).toBeNull();expect(await records(scope)).toEqual(before);
});
it('transaction rolls back when an unknown pre-existing history field cannot be preserved as a valid log',async()=>{
 const row={...fixture(),localHistory:{unknown:'do not overwrite'}};await seed([row]);await expect(archiveOperationsOrder(scope,row.body.operation_id,options)).rejects.toThrow('invalid_local_history');expect(await records(scope)).toEqual([row]);
});
it('preserves prior decisions and the first snapshot across concurrent photo archives then operation archive',async()=>{
 const row=historicalProgressWithEvidence(),second={...row.photos[0],id:uuid(820),operation_id:uuid(821)};row.photos.push(second);row.photoErrors[second.id]={status:422,code:'second_rejection'};await seed([row]);
 await Promise.all(row.photos.map(photo=>archiveRejectedOperationPhoto(scope,row.body.operation_id,photo.id)));
 const afterPhotos=(await records(scope))[0];expect(afterPhotos.localHistory.decisions).toHaveLength(2);expect(new Set(afterPhotos.localHistory.decisions.map(d=>d.id)).size).toBe(2);expect(afterPhotos.localHistory.originalRecord).toEqual(row);
 expect(await archiveRejectedOperationPhoto(scope,row.body.operation_id,row.photos[0].operation_id)).toEqual(afterPhotos);
 const result=await archiveOperationsOrder(scope,row.body.operation_id,options);expect(result.localHistory.decisions).toHaveLength(3);expect(result.localHistory.decisions.slice(0,2)).toEqual(afterPhotos.localHistory.decisions);expect(result.localHistory.originalRecord).toEqual(row);
 expect(result.archivedPhotos).toHaveLength(2);expect(result.localHistory.decisions.slice(0,2).map(d=>d.photoId).sort()).toEqual(row.photos.map(p=>p.id).sort());
});
it('late parent acknowledgements and errors cannot overwrite an archived operation or its audit',async()=>{
 const row=historicalProgressWithEvidence();await seed([row]);const result=await archiveOperationsOrder(scope,row.body.operation_id,options);
 await acknowledgeOperation(row,operationsReceipt(row.body,user));await markOperation(row,'denied','late error',403);expect(await records(scope)).toEqual([result]);
});
it('late photo acknowledgements do not delete archived bytes or decisions',async()=>{
 const row=historicalProgressWithEvidence();row.response=operationsReceipt(row.body,user);row.state='photos';await seed([row]);const result=await archiveRejectedOperationPhoto(scope,row.body.operation_id,row.photos[0].id);
 await acknowledgePhoto(row,row.photos[0].id,{ok:true});expect(await records(scope)).toEqual([result]);expect(result.localHistory.originalRecord).toEqual(row);
});
it('versioned export roundtrips original binary photos and every local decision',async()=>{
 const row=historicalProgressWithEvidence();row.photos[0].raw=new Uint8Array([0,128,255]);row.photos[0].file=new NodeBlob(['original photo'],{type:'image/png'});row.future={untouched:undefined};await seed([row]);
 const result=await archiveOperationsOrder(scope,row.body.operation_id,options),text=await exportOperation(row,scope),restored=readOperationExport(text);
 expect(await serializeOperationExport(restored)).toBe(text);expect(restored.localHistory.decisions).toEqual(result.localHistory.decisions);const {photos:originalPhotos,...originalFields}=row,{photos:restoredPhotos,...restoredFields}=restored.localHistory.originalRecord;expect(restoredFields).toEqual(originalFields);expect([...restored.localHistory.originalRecord.photos[0].raw]).toEqual([0,128,255]);expect(await restored.localHistory.originalRecord.photos[0].file.text()).toBe('original photo');
 expect(JSON.parse(text).localHistory.decisions[0].id).toBe(options.decisionId);
});
it.each([{reason:''},{reason:'   '},{decisionId:'not-a-uuid'}])('invalid intent does not mutate storage: %j',async intent=>{
 const row=fixture();await seed([row]);await expect(archiveOperationsOrder(scope,row.body.operation_id,intent)).rejects.toThrow();expect(await records(scope)).toEqual([row]);
});

it('standalone rejected photo archive has its own local decision and fences late receipt',async()=>{
 const row=fixture();row.body={...row.body,action:'attach_photo',data:{id:uuid(840),progress_id:uuid(841),photo:{base64:'cGhvdG8=',type:'image/png'}}};row.error='invalid_photo';row.error_status=422;await seed([row]);
 const result=await archiveRejectedOperationPhoto(scope,row.body.operation_id,row.body.data.id,options);
 expect(result.localHistory.originalRecord).toEqual(row);expect(result.localHistory.decisions[0]).toMatchObject({kind:'archive_photo',photoId:uuid(840),reason:options.reason,before:{revision:row.revision},after:{revision:result.revision},confirmsServer:false});
 await acknowledgeOperation(row,{ok:true});expect(await records(scope)).toEqual([result]);expect(await archiveRejectedOperationPhoto(scope,row.body.operation_id,row.body.operation_id,options)).toEqual(result);
});
