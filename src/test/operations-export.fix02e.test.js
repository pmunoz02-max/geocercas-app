import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {Blob as NodeBlob,File as NodeFile} from 'node:buffer';
import {IDBFactory} from 'fake-indexeddb';
import {serializeOperationExport,readOperationExport,OPERATIONS_EXPORT_FORMAT} from '../lib/operationsExport';
import {OPERATIONS_DB,exportOperation,archiveOperationsOrder,queueOperation,records} from '../lib/operationsOffline';
import {historicalScope as scope,historicalUser as user,historicalUnitConflicts,historicalProgressWithEvidence,testUuid as uuid} from './operationsHistoricalConflictsFixture';
let memory;
beforeEach(()=>{memory=new IDBFactory();vi.stubGlobal('indexedDB',memory);vi.stubGlobal('Blob',NodeBlob);vi.stubGlobal('File',NodeFile);vi.stubGlobal('fetch',vi.fn(()=>{throw Error('network forbidden');}));});
afterEach(()=>{expect(fetch).not.toHaveBeenCalled();vi.unstubAllGlobals();});
async function open(){return new Promise((resolve,reject)=>{const r=memory.open(OPERATIONS_DB,1);r.onupgradeneeded=()=>r.result.createObjectStore('records',{keyPath:'key'});r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});}
async function seed(row){const db=await open();try{await new Promise((resolve,reject)=>{const tx=db.transaction('records','readwrite');tx.objectStore('records').put(row);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);});}finally{db.close();}}
const fixture=()=>historicalUnitConflicts()[0];
const envelope=value=>value.__geofield_operations_export;
it.each(historicalUnitConflicts().map(row=>[row.body.data.code,row]))('%s: latest persisted record roundtrips with all original fields',async(_code,row)=>{
 row.unknown={future:'preserved'};await seed(row);const json=await exportOperation(row,scope),parsed=JSON.parse(json);
 expect(parsed).toMatchObject(row);expect(envelope(parsed)).toMatchObject({format:OPERATIONS_EXPORT_FORMAT,version:1,source:'persisted'});
 expect(readOperationExport(json)).toEqual(row);expect(await records(scope)).toEqual([row]);
});
it('preserves absent versus explicitly undefined legacy fields',async()=>{
 const row=fixture();delete row.scope;delete row.body.org_id;delete row.body.operation_id;delete row.revision;row.error_status=undefined;row.future=undefined;
 await seed(row);const restored=readOperationExport(await exportOperation(row,scope));expect(restored).toEqual(row);
 for(const key of ['scope','revision'])expect(Object.hasOwn(restored,key)).toBe(false);
 expect(Object.hasOwn(restored,'future')).toBe(true);expect(Object.hasOwn(restored,'error_status')).toBe(true);
});
it('preserves archived metadata, response, unknown fields and complete photo diagnostics',async()=>{
 const row=historicalProgressWithEvidence();row.response={ok:false,diagnostic:'original'};row.unknown={future:1};await seed(row);
 const archived=await archiveOperationsOrder(scope,row.body.operation_id);expect(readOperationExport(await exportOperation(row,scope))).toEqual(archived);
});
it('reads previous unversioned exports without filling missing fields',()=>{
 const legacy={scope,body:fixture().body,photos:[],state:'conflict',error:'original'};
 const restored=readOperationExport(JSON.stringify(legacy));expect(restored).toEqual(legacy);expect(restored).not.toHaveProperty('revision');expect(restored).not.toHaveProperty('key');
});
it('one-argument legacy API labels detached evidence and never pretends it is persisted',async()=>{
 const row=fixture(),text=await exportOperation(row);expect(envelope(JSON.parse(text)).source).toBe('detached_legacy');expect(readOperationExport(text)).toEqual(row);
 await expect(exportOperation(row,scope)).rejects.toThrow('operation_not_found');
});
it('rejects organization/user mismatch and contradictory persisted identity',async()=>{
 const row=fixture();await seed(row);
 for(const foreign of [scope.replace(user,uuid(98)),uuid(99)+':'+user])await expect(exportOperation(row,foreign)).rejects.toThrow('identity_changed');
 await seed({...row,scope:scope.replace(user,uuid(98))});await expect(exportOperation(row,scope)).rejects.toThrow('identity_changed');
});
it('rejects replacement of an opaque legacy key by a different operation UUID',async()=>{
 const row={...fixture(),key:'opaque-legacy-key'};await seed({...row,body:{...row.body,operation_id:uuid(99)}});
 await expect(exportOperation(row,scope)).rejects.toThrow('identity_changed');
});
it('re-reads a stale caller after another tab updates revision, diagnostics and photos',async()=>{
 const stale=fixture();await seed(stale);const latest={...stale,revision:uuid(20),photos:historicalProgressWithEvidence().photos,error_status:422,newDiagnostic:'other tab'};await seed(latest);
 expect(readOperationExport(await exportOperation(stale,scope))).toEqual(latest);expect(stale).toEqual(fixture());
});
it('concurrent archive/export returns one complete transactional snapshot',async()=>{
 const row=await queueOperation(scope,fixture().body),[archived,text]=await Promise.all([archiveOperationsOrder(scope,row.body.operation_id),exportOperation(row,scope)]);
 const snapshot=readOperationExport(text);expect([row,archived]).toContainEqual(snapshot);expect((await records(scope))[0]).toEqual(archived);
});
it('roundtrips ArrayBuffer and offset views with exact bytes and shared buffer identity',async()=>{
 const buffer=Uint8Array.from([0,255,128,1,2,3,4,5]).buffer;
 const row={...fixture(),photos:[{buffer,view:new Uint8Array(buffer,2,3),dataView:new DataView(buffer,1,5)}]};
 const restored=readOperationExport(await serializeOperationExport(row)),photo=restored.photos[0];
 expect([...new Uint8Array(photo.buffer)]).toEqual([0,255,128,1,2,3,4,5]);expect(photo.view.buffer).toBe(photo.buffer);expect(photo.view.byteOffset).toBe(2);expect([...photo.view]).toEqual([128,1,2]);expect(photo.dataView.buffer).toBe(photo.buffer);expect(photo.dataView.byteLength).toBe(5);
});
it('roundtrips Blob and File bytes, MIME, name and lastModified',async()=>{
 const data=Uint8Array.from([0,255,0,128,10]),row={...fixture(),photos:[new NodeBlob([data],{type:'image/png'}),new NodeFile([data],'evidence.png',{type:'image/png',lastModified:1234})]};
 const restored=readOperationExport(await serializeOperationExport(row));
 for(const item of restored.photos){expect([...new Uint8Array(await item.arrayBuffer())]).toEqual([...data]);expect(item.type).toBe('image/png');expect(item.size).toBe(5);}
 expect(restored.photos[1].name).toBe('evidence.png');expect(restored.photos[1].lastModified).toBe(1234);
});
it('exports persisted binary photos without converting them to empty objects',async()=>{
 const row={...fixture(),photos:[{bytes:Uint8Array.from([0,254,255]),blob:new NodeBlob(['binary'],{type:'image/jpeg'})}]};await seed(row);
 const restored=readOperationExport(await exportOperation(row,scope));expect([...restored.photos[0].bytes]).toEqual([0,254,255]);expect(await restored.photos[0].blob.text()).toBe('binary');
});
it('preserves cycles, aliases, map/set, dates, large integers, sparse arrays and special numbers',async()=>{
 const sparse=new Array(3);sparse[1]=undefined;const unknown={big:123456789012345678901234567890n,nan:NaN,negativeZero:-0,infinity:Infinity,date:new Date('2026-01-01'),sparse};unknown.self=unknown;unknown.map=new Map([['same',unknown]]);unknown.set=new Set([unknown]);
 const row={...fixture(),unknown,alias:unknown};const restored=readOperationExport(await serializeOperationExport(row));
 expect(restored.unknown).toEqual(unknown);expect(restored.alias).toBe(restored.unknown);expect(restored.unknown.self).toBe(restored.unknown);expect(restored.unknown.map.get('same')).toBe(restored.unknown);expect(restored.unknown.set.has(restored.unknown)).toBe(true);expect(Object.hasOwn(restored.unknown.sparse,0)).toBe(false);expect(Object.hasOwn(restored.unknown.sparse,1)).toBe(true);
});
it('preserves unknown fields that collide with envelope metadata and prototype names',async()=>{
 const row=fixture();row.__geofield_operations_export={original:'unknown field'};Object.defineProperty(row,'__proto__',{value:{original:'preserved'},enumerable:true});
 const restored=readOperationExport(await serializeOperationExport(row));expect(restored).toEqual(row);expect(Object.hasOwn(restored,'__proto__')).toBe(true);expect({}.original).toBeUndefined();
});
it('rejects unsupported version and corrupted binary lengths/base64',async()=>{
 const parsed=JSON.parse(await serializeOperationExport({...fixture(),bytes:new Uint8Array([255]).buffer}));
 const wrongVersion=structuredClone(parsed);envelope(wrongVersion).version=99;expect(()=>readOperationExport(wrongVersion)).toThrow();
 const buffer=envelope(parsed).graph.nodes.find(node=>node.t==='buffer');buffer.length=5;expect(()=>readOperationExport(parsed)).toThrow();buffer.length=1;buffer.data='!!!!';expect(()=>readOperationExport(parsed)).toThrow();
});
it('preserves base64 photo strings byte-for-byte without inventing diagnoses',async()=>{
 const row=historicalProgressWithEvidence();const restored=readOperationExport(await serializeOperationExport(row));expect(restored.photos).toEqual(row.photos);expect(restored.photoErrors).toEqual(row.photoErrors);
 expect(readOperationExport(await serializeOperationExport(fixture()))).not.toHaveProperty('error_status');
});

it('legacy JSON duplicates shared photo diagnostics while reversible reader preserves aliases',async()=>{
 const row=fixture(),error={status:409,code:'original'};row.photoErrors={photo:error};row.archivedPhotos=[{id:'photo',error}];
 const json=await serializeOperationExport(row),plain=JSON.parse(json),restored=readOperationExport(json);
 expect(plain.archivedPhotos[0].error).toEqual(error);expect(plain.photoErrors.photo).toEqual(error);expect(restored.archivedPhotos[0].error).toBe(restored.photoErrors.photo);
});
it.each(['',null,42])('rejects an explicitly invalid active scope: %s',async active=>{
 await expect(exportOperation(fixture(),active)).rejects.toThrow('identity_required');
});
