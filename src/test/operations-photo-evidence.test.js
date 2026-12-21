import {beforeEach,describe,expect,it,vi} from 'vitest';
import {indexedDB,IDBKeyRange} from 'fake-indexeddb';
import {acknowledgeOperation,acknowledgePhoto,archiveRejectedOperationPhoto,exportOperation,flushOperations,markOperation,operationPhotoEvidence,queueOperation,records} from '../lib/operationsOffline';
import {operationsReceipt} from './operationsReceiptFixture';

const uuid=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const org=uuid(1),user=uuid(2),scope=org+':'+user;
const body=(n=1)=>({org_id:org,operation_id:uuid(n),action:'record_progress',data:{id:uuid(n+10),session_id:'session',work_order_id:'order',expected_version:1,quantity:2}});
const photo=(n)=>({id:uuid(n),operation_id:uuid(n+100),photo:{base64:Buffer.from('bytes-'+n).toString('base64'),type:'image/png'}});
const failure=(status,code)=>Object.assign(Error(code),{status,code});
const find=async operation=>(await records(scope)).find(row=>row.body?.operation_id===operation);

beforeEach(async()=>{globalThis.indexedDB=indexedDB;globalThis.IDBKeyRange=IDBKeyRange;await new Promise((resolve,reject)=>{const request=indexedDB.deleteDatabase('geofield-operations-v1');request.onsuccess=resolve;request.onerror=()=>reject(request.error);});});

describe('Operations rejected photo evidence',()=>{
 it('archives only a rejected nested photo and retains its bytes, UUIDs and diagnosis without deleting the parent',async()=>{
  const parent=body(),first=photo(30),second=photo(31);
  const row=await queueOperation(scope,parent,[first,second]);
  const api=vi.fn(async sent=>{if(sent.operation_id===first.operation_id)throw failure(409,'operation_conflict');if(sent.operation_id===second.operation_id)throw failure(503,'retry_later');return operationsReceipt(sent,user);});
  await expect(flushOperations(scope,api)).rejects.toMatchObject({status:409});
  expect(await archiveRejectedOperationPhoto(scope,parent.operation_id,second.id)).toBeNull();
  const archived=await archiveRejectedOperationPhoto(scope,parent.operation_id,first.id);
  expect(archived).toMatchObject({key:row.key,scope,type:'operation',state:'photos',body:parent,photos:[second],response:{session:{version:2}},archivedPhotos:[{...first,error:{status:409,code:'operation_conflict'}}]});
  expect(archived.revision).toBe(row.revision);
  expect(archived.photoErrors[first.id]).toMatchObject({status:409,code:'operation_conflict'});
  expect(await archiveRejectedOperationPhoto(scope,parent.operation_id,first.operation_id)).toEqual(archived);
  await acknowledgePhoto(archived,first.id);
  expect((await find(parent.operation_id)).photoErrors[first.id]).toMatchObject({status:409,code:'operation_conflict'});
  const retry=vi.fn(async sent=>operationsReceipt(sent,user));
  await flushOperations(scope,retry);
  expect(retry.mock.calls.map(call=>call[0].operation_id)).toEqual([second.operation_id]);
  const retained=await find(parent.operation_id);
  expect(retained).toMatchObject({type:'operation',state:'photos',photos:[],body:parent});
  const exported=JSON.parse(await exportOperation(retained));
  expect(exported).toMatchObject({body:parent,photos:[],archivedPhotos:[{id:first.id,operation_id:first.operation_id,photo:first.photo,error:{status:409,code:'operation_conflict'}}],photoErrors:{[first.id]:{status:409,code:'operation_conflict'}},response:{session:{version:2}}});
  await flushOperations(scope,retry);
  expect(retry).toHaveBeenCalledTimes(1);
 });

 it('recognizes a legacy first-photo rejection and leaves other photos pending',async()=>{
  const parent=body(),first=photo(30),second=photo(31),row=await queueOperation(scope,parent,[first,second]);
  await acknowledgeOperation(row,operationsReceipt(parent,user));
  await markOperation(row,'conflict','request_failed');
  expect(operationPhotoEvidence(await find(parent.operation_id))).toMatchObject([{status:'rejected',id:first.id,error:{status:409,code:'request_failed',legacy:true}},{status:'pending',id:second.id}]);
  const archived=await archiveRejectedOperationPhoto(scope,parent.operation_id,first.id);
  expect(archived).toMatchObject({type:'operation',state:'photos',photos:[second],archivedPhotos:[{id:first.id,error:{status:409,code:'request_failed'}}]});
  const api=vi.fn(async sent=>operationsReceipt(sent,user));
  await flushOperations(scope,api);
  expect(api.mock.calls.map(call=>call[0].operation_id)).toEqual([second.operation_id]);
  expect((await find(parent.operation_id)).archivedPhotos[0].photo).toEqual(first.photo);
 });

 it('archives a rejected standalone attachment without archiving its progress operation',async()=>{
  const progress=body(),attachment={org_id:org,operation_id:uuid(2),action:'attach_photo',data:{id:uuid(30),progress_id:progress.data.id,photo:{base64:'standalone',type:'image/png'}}};
  await queueOperation(scope,progress);
  const row=await queueOperation(scope,attachment);await markOperation(row,'denied','invalid_photo',422);
  expect(operationPhotoEvidence(await find(attachment.operation_id))).toMatchObject([{id:attachment.data.id,status:'rejected',error:{status:422,code:'invalid_photo'}}]);
  const archived=await archiveRejectedOperationPhoto(scope,attachment.operation_id,attachment.data.id);
  expect(archived).toMatchObject({type:'archive',state:'archived',body:attachment,photoErrors:{[attachment.data.id]:{status:422,code:'invalid_photo'}}});
  expect(await archiveRejectedOperationPhoto(scope,attachment.operation_id,attachment.operation_id)).toEqual(archived);
  expect(await find(progress.operation_id)).toMatchObject({type:'operation',state:'pending'});
  expect(JSON.parse(await exportOperation(archived))).toMatchObject({body:attachment,photoErrors:{[attachment.data.id]:{status:422,code:'invalid_photo'}}});
 });

 it('does not archive pending evidence or another scope',async()=>{
  const parent=body(),first=photo(30),row=await queueOperation(scope,parent,[first]);
  expect(await archiveRejectedOperationPhoto(scope,parent.operation_id,first.id)).toBeNull();
  expect(await find(parent.operation_id)).toEqual(row);
  await acknowledgeOperation(row,operationsReceipt(parent,user));await markOperation(row,'conflict','request_failed');
  expect(await archiveRejectedOperationPhoto(org+':'+uuid(3),parent.operation_id,first.id)).toBeNull();
  expect((await find(parent.operation_id)).photos).toEqual([first]);
 });
});
