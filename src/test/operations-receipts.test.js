import {beforeEach,describe,expect,it,vi} from 'vitest';
import {indexedDB,IDBKeyRange} from 'fake-indexeddb';
import {acknowledgeOperation,acknowledgePhoto,archiveOperationsOrder,archiveRejectedOperationPhoto,flushOperations,markOperation,queueOperation,records} from '../lib/operationsOffline';
import {operationsReceiptValid,validateOperationsReceipt} from '../lib/operationsReceipts';
import {operationsReceipt} from './operationsReceiptFixture';
import {createHash} from 'node:crypto';

const uuid=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const org=uuid(1),user=uuid(2),scope=org+':'+user,order=uuid(3),session=uuid(4),entry=uuid(5),photoId=uuid(6);
const body=(action,data,operation=uuid(10))=>({org_id:org,operation_id:operation,action,data});
const orderBody=body('save_order',{id:order,title:'Order',unit_id:uuid(7),activity_id:uuid(8),target_quantity:2});
const progressBody=body('record_progress',{id:entry,session_id:session,work_order_id:order,expected_version:1,quantity:2});
const photo={id:photoId,operation_id:uuid(11),photo:{base64:Buffer.from('evidence').toString('base64'),type:'image/png',attached_at:'2026-01-01T00:00:00.000Z'}};
const attachment={org_id:org,operation_id:photo.operation_id,action:'attach_photo',data:{id:photoId,progress_id:entry,photo:photo.photo}};
const receipt=(value,actor=user)=>operationsReceipt(value,actor);
const failure={code:'invalid_response',status:503};
const photoResponse=(request,changes={})=>{const response=receipt(request);return {ok:true,photo:{...response.photo,...changes}};};
const withHash=(request,hash)=>photoResponse(request,{sha256:hash,storage_path:request.org_id+'/'+request.data.progress_id+'/'+request.data.id+'/'+hash+'.png'});

beforeEach(async()=>{globalThis.indexedDB=indexedDB;globalThis.IDBKeyRange=IDBKeyRange;await new Promise((resolve,reject)=>{const request=indexedDB.deleteDatabase('geofield-operations-v1');request.onsuccess=resolve;request.onerror=()=>reject(request.error);});});
const stored=async()=>(await records(scope)).filter(row=>row.type==='operation');

describe('Operations response contracts',()=>{
 const contracts=[
  ['configure',{enabled:true,timezone:'UTC'}],
  ['create_unit',{id:uuid(7),code:'kg',label:'Kilograms',symbol:'kg',dimension:'mass',decimal_places:2}],
  ['save_order',orderBody.data],
  ['set_participant',{id:order,expected_version:1,participant_id:uuid(12),personal_id:uuid(13),active:true}],
  ['publish',{id:order,expected_version:1}],
  ['cancel',{id:order,expected_version:1}],
  ['archive',{id:order,expected_version:1}],
  ['save_crew',{id:uuid(14),expected_version:0,name:'Crew',active:true}],
  ['set_crew_member',{id:uuid(14),expected_version:1,personal_id:uuid(13),active:false}],
  ['bind_participant_crew',{id:uuid(12),expected_version:1,crew_id:uuid(14)}],
  ['bind_participant_crew',{id:uuid(12),expected_version:1,crew_id:null}],
  ['start',{id:session,work_order_id:order,participant_id:uuid(12)}],
  ['pause',{id:session,work_order_id:order,expected_version:1}],
  ['resume',{id:session,work_order_id:order,expected_version:2}],
  ['finish',{id:session,work_order_id:order,expected_version:3}],
  ['record_progress',progressBody.data],
  ['review_progress',{id:entry,work_order_id:order,expected_version:1,status:'approved',approved_quantity:2}],
  ['attach_photo',attachment.data]
 ];
 it.each(contracts)('accepts the real %s receipt and rejects empty or incomplete confirmations',async(action,data)=>{
  const request=body(action,data),response=receipt(request);
  expect(await validateOperationsReceipt(request,response,{userId:user})).toBe(response);
  expect(await operationsReceiptValid(request,{}, {userId:user})).toBe(false);
  expect(await operationsReceiptValid(request,{ok:true},{userId:user})).toBe(false);
  expect(await operationsReceiptValid(request,{...response,ok:false},{userId:user})).toBe(false);
  expect(await operationsReceiptValid(request,{...response,ok:undefined},{userId:user})).toBe(false);
 });

 it('requires core entity, operation and nested participant identities and versions',()=>{
  const save=receipt(orderBody);
  for(const value of [{...save,operation_id:uuid(99)},{...save,entity:'unit'},{...save,id:uuid(99)},{...save,data:{...save.data,id:uuid(99)}},{...save,data:{...save.data,org_id:uuid(99)}},{...save,data:{...save.data,status:'ready'}},{...save,data:{...save.data,version:2}}])expect(operationsReceiptValid(orderBody,value)).toBe(false);
  const participant=body('set_participant',{id:order,expected_version:2,participant_id:uuid(12),personal_id:uuid(13),active:true}),confirmed=receipt(participant);
  expect(operationsReceiptValid(participant,{...confirmed,data:{order:confirmed.data.order,participant:{...confirmed.data.participant,work_order_id:uuid(99)}}})).toBe(false);
  expect(operationsReceiptValid(participant,{...confirmed,data:{...confirmed.data,order:{...confirmed.data.order,version:2}}})).toBe(false);
  const unit=body('create_unit',{id:uuid(7),code:'kg'}),unitReceipt=receipt(unit);
  expect(operationsReceiptValid(unit,{...unitReceipt,data:{...unitReceipt.data,code:'other'}})).toBe(false);
 });

 it('requires crew versions, membership and binding identities while allowing explicit unbinding',()=>{
  const crew=body('save_crew',{id:uuid(14),expected_version:0,name:' Crew ',active:true}),confirmed=receipt(crew);
  expect(operationsReceiptValid(crew,confirmed)).toBe(true);
  expect(operationsReceiptValid(crew,{...confirmed,crew_version:2})).toBe(false);
  expect(operationsReceiptValid(crew,{...confirmed,data:{...confirmed.data,id:uuid(99)}})).toBe(false);
  const member=body('set_crew_member',{id:uuid(14),expected_version:1,personal_id:uuid(13),active:true}),memberReceipt=receipt(member);
  expect(operationsReceiptValid(member,{...memberReceipt,data:{...memberReceipt.data,crew_id:uuid(99)}})).toBe(false);
  expect(operationsReceiptValid(member,{...memberReceipt,data:{...memberReceipt.data,left_at:'2026-01-01T00:00:00.000Z'}})).toBe(false);
  const binding=body('bind_participant_crew',{id:uuid(12),expected_version:1,crew_id:uuid(14)}),bindingReceipt=receipt(binding);
  expect(operationsReceiptValid(binding,bindingReceipt,{orderId:order})).toBe(false);
  expect(operationsReceiptValid(binding,{...bindingReceipt,order_id:order},{orderId:order})).toBe(true);
  expect(operationsReceiptValid(binding,{...bindingReceipt,data:null})).toBe(false);
  const unbind=body('bind_participant_crew',{id:uuid(12),expected_version:1,crew_id:null});
  expect(operationsReceiptValid(unbind,receipt(unbind))).toBe(true);
  expect(operationsReceiptValid(unbind,{...receipt(unbind),data:{participant_id:uuid(12)}})).toBe(false);
 });

 it('requires execution order/session/progress identities, causal versions and device evidence',()=>{
  const confirmed=receipt(progressBody);
  for(const value of [{...confirmed,order:{...confirmed.order,id:uuid(99)}},{...confirmed,session:{...confirmed.session,id:uuid(99)}},{...confirmed,session:{...confirmed.session,version:1}},{...confirmed,progress:{...confirmed.progress,id:uuid(99)}},{...confirmed,progress:{...confirmed.progress,session_id:uuid(99)}},{...confirmed,progress:null}])expect(operationsReceiptValid(progressBody,value,{userId:user})).toBe(false);
  const start=body('start',{id:session,work_order_id:order,participant_id:uuid(12),captured_at:'2026-01-01T00:00:00.000Z'}),device=receipt(start);
  expect(operationsReceiptValid(start,device,{userId:user})).toBe(true);
  expect(operationsReceiptValid(start,{...device,progress:{id:entry}},{userId:user})).toBe(false);
  expect(operationsReceiptValid(start,{...device,device_capture:undefined},{userId:user})).toBe(false);
  expect(operationsReceiptValid(start,{...device,device_capture:{...device.device_capture,captured_at:'2026-01-01T00:00:01.000Z'}},{userId:user})).toBe(false);
  expect(operationsReceiptValid(start,{...device,device_capture:{...device.device_capture,verified:true}},{userId:user})).toBe(false);
  expect(operationsReceiptValid(start,{...device,session:{...device.session,actor_id:uuid(99)}},{userId:user})).toBe(false);
  expect(operationsReceiptValid(start,{...device,session:{...device.session,participant_id:uuid(99)}},{userId:user})).toBe(false);
  const review=body('review_progress',{id:entry,work_order_id:order,expected_version:1,status:'approved',approved_quantity:2}),reviewed=receipt(review);
  expect(operationsReceiptValid(review,reviewed)).toBe(true);
  expect(operationsReceiptValid(review,{...reviewed,progress:{...reviewed.progress,review_status:'rejected'}})).toBe(false);
  expect(operationsReceiptValid(review,{...reviewed,progress:{...reviewed.progress,version:1}})).toBe(false);
 });

 it('requires photo persistence, matching progress/org/MIME and a valid storage path',async()=>{
  const confirmed=receipt(attachment),photo=confirmed.photo;
  expect(await operationsReceiptValid(attachment,confirmed,{userId:user})).toBe(true);
  for(const value of [{...photo,id:uuid(99)},{...photo,progress_id:uuid(99)},{...photo,org_id:uuid(99)},{...photo,actor_id:uuid(99)},{...photo,sha256:'bad'},{...photo,storage_path:'wrong'},{...photo,mime_type:'image/jpeg'},{...photo,byte_size:0},{...photo,byte_size:2097153}])expect(await operationsReceiptValid(attachment,{ok:true,photo:value},{userId:user})).toBe(false);
  expect(await operationsReceiptValid(attachment,{ok:true,photo:{id:photoId}})).toBe(false);
  expect(await operationsReceiptValid(attachment,{ok:true,photo:null})).toBe(false);
 });

 it('verifies the SHA-256 and exact decoded byte size against the sent photo',async()=>{
  const hash=createHash('sha256').update(Buffer.from(photo.photo.base64,'base64')).digest('hex'),confirmed=photoResponse(attachment);
  expect(confirmed.photo.sha256).toBe(hash);
  expect(confirmed.photo.byte_size).toBe(Buffer.from(photo.photo.base64,'base64').length);
  expect(await operationsReceiptValid(attachment,confirmed,{userId:user})).toBe(true);
  expect(await operationsReceiptValid(attachment,withHash(attachment,'b'.repeat(64)),{userId:user})).toBe(false);
  expect(await operationsReceiptValid(attachment,photoResponse(attachment,{byte_size:confirmed.photo.byte_size+1}),{userId:user})).toBe(false);
  const noncanonical={...attachment,data:{...attachment.data,photo:{...photo.photo,base64:'AB=='}}};
  expect(await operationsReceiptValid(noncanonical,photoResponse(noncanonical),{userId:user})).toBe(false);
 });

 it('validates attached_at, received_at and all photo identities from the SQL receipt',async()=>{
  const confirmed=photoResponse(attachment),sameInstant='2026-01-01T01:00:00+01:00';
  expect(await operationsReceiptValid(attachment,photoResponse(attachment,{attached_at:sameInstant}),{userId:user})).toBe(true);
  for(const value of [
   {attached_at:undefined},{attached_at:'invalid'},{attached_at:'2026-01-01T00:00:01.000Z'},
   {received_at:undefined},{received_at:'invalid'},{attached_at:'2026-01-01T00:06:00.000Z'},
   {actor_id:undefined},{actor_id:''},{org_id:undefined},{org_id:''},{id:undefined},{progress_id:undefined}
  ])expect(await operationsReceiptValid(attachment,photoResponse(attachment,value),{userId:user})).toBe(false);
  expect(await operationsReceiptValid(attachment,photoResponse(attachment,{attached_at:'2026-01-01T00:05:00.000Z'}),{userId:user})).toBe(false);
  const boundary={...attachment,data:{...attachment.data,photo:{...photo.photo,attached_at:'2026-01-01T00:05:00.000Z'}}};
  expect(await operationsReceiptValid(boundary,photoResponse(boundary,{received_at:'2026-01-01T00:00:00.000Z'}),{userId:user})).toBe(true);
  const withoutLocalTimestamp={...attachment,data:{...attachment.data,photo:{...photo.photo,attached_at:undefined}}};
  expect(await operationsReceiptValid(withoutLocalTimestamp,photoResponse(withoutLocalTimestamp),{userId:user})).toBe(true);
  expect(confirmed.photo.received_at).toBeTruthy();
 });

 it('conservatively retains unknown action confirmations',()=>{
  const unknown=body('future_action',{id:order});
  expect(operationsReceiptValid(unknown,{ok:true,operation_id:unknown.operation_id})).toBe(false);
 });

 it('retains a parent UUID, body and photos on invalid receipts and replays identically',async()=>{
  const row=await queueOperation(scope,progressBody,[photo]);
  const api=vi.fn(async()=>({})).mockResolvedValueOnce({}).mockResolvedValueOnce({ok:true}).mockImplementation(async sent=>receipt(sent));
  for(let index=0;index<2;index++){
   await expect(flushOperations(scope,api)).rejects.toMatchObject(failure);
   expect(await stored()).toEqual([row]);
  }
  await flushOperations(scope,api);
  expect(api.mock.calls.map(call=>call[0])).toEqual([progressBody,progressBody,progressBody,attachment]);
  expect(await stored()).toEqual([]);
 });

 it('does not delete a core operation on an incomplete confirmation',async()=>{
  const row=await queueOperation(scope,orderBody);
  const api=vi.fn().mockResolvedValueOnce({ok:true,operation_id:orderBody.operation_id,id:order}).mockResolvedValueOnce(receipt(orderBody));
  await expect(flushOperations(scope,api)).rejects.toMatchObject(failure);
  expect(await stored()).toEqual([row]);
  await flushOperations(scope,api);
  expect(api.mock.calls.map(call=>call[0])).toEqual([orderBody,orderBody]);
  expect(await stored()).toEqual([]);
 });

 it('retains rejected photo bytes and parent confirmation on invalid attachment receipts',async()=>{
  const row=await queueOperation(scope,progressBody,[photo]);
  const api=vi.fn(async sent=>sent.action==='attach_photo'?{ok:true,photo:{id:photoId}}:receipt(sent));
  await expect(flushOperations(scope,api)).rejects.toMatchObject(failure);
  const retained=(await stored())[0];
  expect(retained).toMatchObject({key:row.key,scope,body:progressBody,photos:[photo],state:'photos',response:receipt(progressBody)});
  expect(retained.photoErrors?.[photo.id]).toBeUndefined();
  await expect(flushOperations(scope,api)).rejects.toMatchObject(failure);
  expect(api.mock.calls.map(call=>call[0])).toEqual([progressBody,attachment,attachment]);
  const valid=vi.fn(async sent=>receipt(sent));
  await flushOperations(scope,valid);
  expect(valid.mock.calls.map(call=>call[0])).toEqual([attachment]);
  expect(await stored()).toEqual([]);
 });

 it('never deletes through direct acknowledgments without a valid receipt',async()=>{
  const row=await queueOperation(scope,progressBody,[photo]);
  await expect(acknowledgeOperation(row,{ok:true})).rejects.toMatchObject(failure);
  expect(await stored()).toEqual([row]);
  await acknowledgeOperation(row,receipt(progressBody));
  const parent=(await stored())[0];
  await expect(acknowledgePhoto(parent,photo.id,{ok:true})).rejects.toMatchObject(failure);
  expect(await stored()).toEqual([parent]);
  await acknowledgePhoto(parent,photo.id,receipt(attachment));
  expect(await stored()).toEqual([]);
 });

 it('retries a standalone attachment after invalid and malformed photo confirmations',async()=>{
  const row=await queueOperation(scope,attachment);
  const api=vi.fn().mockResolvedValueOnce({ok:true}).mockResolvedValueOnce({ok:true,photo:{id:photoId,progress_id:entry,org_id:org}}).mockResolvedValueOnce(receipt(attachment));
  await expect(flushOperations(scope,api)).rejects.toMatchObject(failure);
  await expect(flushOperations(scope,api)).rejects.toMatchObject(failure);
  expect(await stored()).toEqual([row]);
  await flushOperations(scope,api);
  expect(api.mock.calls.map(call=>call[0])).toEqual([attachment,attachment,attachment]);
  expect(await stored()).toEqual([]);
 });

 it('preserves standalone evidence and identical UUID/body after wrong digest or size, then retries',async()=>{
  const row=await queueOperation(scope,attachment);
  const wrong=withHash(attachment,'b'.repeat(64)),wrongSize=photoResponse(attachment,{byte_size:100});
  const api=vi.fn().mockResolvedValueOnce(wrong).mockResolvedValueOnce(wrongSize).mockResolvedValueOnce(photoResponse(attachment));
  for(let index=0;index<2;index++){
   await expect(flushOperations(scope,api)).rejects.toMatchObject(failure);
   expect(await stored()).toEqual([row]);
  }
  await flushOperations(scope,api);
  expect(api.mock.calls.map(call=>call[0])).toEqual([attachment,attachment,attachment]);
  expect(await stored()).toEqual([]);
 });

 it('keeps a nested failed photo and parent intact while another valid photo can continue',async()=>{
  const second={id:uuid(20),operation_id:uuid(21),photo:{...photo.photo,base64:Buffer.from('second').toString('base64')}};
  const row=await queueOperation(scope,progressBody,[photo,second]);
  const api=vi.fn(async sent=>{if(sent.action!=='attach_photo')return receipt(sent);if(sent.data.id===photo.id)return withHash(sent,'b'.repeat(64));return receipt(sent);});
  await expect(flushOperations(scope,api)).rejects.toMatchObject(failure);
  const retained=(await stored())[0];
  expect(retained).toMatchObject({key:row.key,scope,body:progressBody,photos:[photo],state:'photos',response:receipt(progressBody)});
  expect(retained.photoErrors?.[photo.id]).toBeUndefined();
  const retry=vi.fn(async sent=>receipt(sent));
  await flushOperations(scope,retry);
  expect(retry.mock.calls.map(call=>call[0])).toEqual([attachment]);
  expect(await stored()).toEqual([]);
 });

 it('preserves the parent when a direct photo acknowledgment succeeds before parent confirmation',async()=>{
  const row=await queueOperation(scope,progressBody,[photo]);
  await acknowledgePhoto(row,photo.id,receipt(attachment));
  expect((await stored())[0]).toMatchObject({key:row.key,body:progressBody,state:'pending',photos:[]});
  await acknowledgeOperation(row,receipt(progressBody));
  expect(await stored()).toEqual([]);
 });

 it('keeps an unconfirmed parent after concurrent acknowledgments of multiple photos',async()=>{
  const second={id:uuid(20),operation_id:uuid(21),photo:{...photo.photo,base64:Buffer.from('second').toString('base64')}};
  const row=await queueOperation(scope,progressBody,[photo,second]);
  const secondBody={...attachment,operation_id:second.operation_id,data:{...attachment.data,id:second.id,photo:second.photo}};
  await Promise.all([acknowledgePhoto(row,photo.id,receipt(attachment)),acknowledgePhoto(row,second.id,receipt(secondBody))]);
  expect((await stored())[0]).toMatchObject({key:row.key,scope,body:progressBody,state:'pending',photos:[]});
  await acknowledgeOperation(row,receipt(progressBody));
  expect(await stored()).toEqual([]);
 });

 it('removes a confirmed parent only after the last of multiple photos is acknowledged',async()=>{
  const second={id:uuid(20),operation_id:uuid(21),photo:{...photo.photo,base64:Buffer.from('second').toString('base64')}};
  const row=await queueOperation(scope,progressBody,[photo,second]);
  await acknowledgeOperation(row,receipt(progressBody));
  const parent=(await stored())[0],secondBody={...attachment,operation_id:second.operation_id,data:{...attachment.data,id:second.id,photo:second.photo}};
  await acknowledgePhoto(parent,photo.id,receipt(attachment));
  expect((await stored())[0]).toMatchObject({key:row.key,body:progressBody,state:'photos',photos:[second],response:receipt(progressBody)});
  await acknowledgePhoto(parent,second.id,receipt(secondBody));
  expect(await stored()).toEqual([]);
 });

 it('preserves an invalid historical parent receipt and replays it after the last photo',async()=>{
  const row=await queueOperation(scope,progressBody,[photo]);
  await new Promise((resolve,reject)=>{const open=indexedDB.open('geofield-operations-v1',1);open.onsuccess=()=>{const db=open.result,tx=db.transaction('records','readwrite');tx.objectStore('records').put({...row,state:'photos',response:{ok:true}});tx.oncomplete=()=>{db.close();resolve();};tx.onerror=()=>{db.close();reject(tx.error);};};open.onerror=()=>reject(open.error);});
  await acknowledgePhoto(row,photo.id,receipt(attachment));
  expect((await stored())[0]).toMatchObject({key:row.key,body:progressBody,state:'photos',photos:[],response:{ok:true}});
  const api=vi.fn(async sent=>receipt(sent));
  await flushOperations(scope,api);
  expect(api.mock.calls.map(call=>call[0])).toEqual([progressBody]);
  expect(await stored()).toEqual([]);
 });

 it('preserves a historical legacy-key parent without a valid receipt',async()=>{
  const row=await queueOperation(scope,progressBody,[photo]),legacy={...row,key:scope+':legacy:'+row.body.operation_id,state:'photos',response:{ok:true}};
  await new Promise((resolve,reject)=>{const open=indexedDB.open('geofield-operations-v1',1);open.onsuccess=()=>{const db=open.result,tx=db.transaction('records','readwrite'),store=tx.objectStore('records');store.delete(row.key);store.put(legacy);tx.oncomplete=()=>{db.close();resolve();};tx.onerror=()=>{db.close();reject(tx.error);};};open.onerror=()=>reject(open.error);});
  await acknowledgePhoto(legacy,photo.id,receipt(attachment));
  expect((await stored())[0]).toMatchObject({key:legacy.key,scope,body:progressBody,state:'photos',photos:[],response:{ok:true}});
 });

 it('serializes a parent acknowledgment racing with the last photo without losing the parent',async()=>{
  const row=await queueOperation(scope,progressBody,[photo]);
  await Promise.all([acknowledgeOperation(row,receipt(progressBody)),acknowledgePhoto(row,photo.id,receipt(attachment))]);
  expect(await stored()).toEqual([]);
 });

 it('supports standalone photo acknowledgment by photo UUID or operation UUID without deleting another operation',async()=>{
  const parent=await queueOperation(scope,progressBody),row=await queueOperation(scope,attachment);
  await acknowledgePhoto(row,attachment.data.id,receipt(attachment));
  expect((await stored()).map(item=>item.body.operation_id)).toEqual([parent.body.operation_id]);
  const second={...attachment,operation_id:uuid(22),data:{...attachment.data,id:uuid(23)}},secondRow=await queueOperation(scope,second);
  await acknowledgePhoto(secondRow,second.operation_id,receipt(second));
  expect((await stored()).map(item=>item.body.operation_id)).toEqual([parent.body.operation_id]);
 });

 it('fences a late photo acknowledgment after explicit parent archive',async()=>{
  const row=await queueOperation(scope,progressBody,[photo]);
  const archived=await archiveOperationsOrder(scope,row.body.operation_id);
  await acknowledgePhoto(row,photo.id,receipt(attachment));
  expect((await records(scope)).find(item=>item.key===row.key)).toEqual(archived);
  expect(archived.photos).toEqual([photo]);
 });

 it.each([false,true])('stops subsequent photo dispatch after parent archive during an in-flight photo with Web Locks=%s',async enabled=>{
  const descriptor=Object.getOwnPropertyDescriptor(navigator,'locks');
  Object.defineProperty(navigator,'locks',{configurable:true,value:enabled?{request:vi.fn(async(_name,callback)=>callback())}:undefined});
  const second={id:uuid(20),operation_id:uuid(21),photo:{...photo.photo,base64:Buffer.from('second').toString('base64')}};
  const row=await queueOperation(scope,progressBody,[photo,second]);
  let release,started;const gate=new Promise(resolve=>{release=resolve;}),ready=new Promise(resolve=>{started=resolve;});
  const api=vi.fn(async sent=>{if(sent.action==='attach_photo'&&sent.data.id===photo.id){started();await gate;}return receipt(sent);});
  try{
   const flush=flushOperations(scope,api);await ready;
   const archived=await archiveOperationsOrder(scope,row.body.operation_id);
   release();await flush;
   expect(api.mock.calls.map(call=>call[0].operation_id)).toEqual([progressBody.operation_id,photo.operation_id]);
   expect((await records(scope)).find(item=>item.key===row.key)).toEqual(archived);
   expect(archived).toMatchObject({type:'archive',state:'archived',body:progressBody,photos:[photo,second]});
  }finally{release();if(descriptor)Object.defineProperty(navigator,'locks',descriptor);else delete navigator.locks;}
 });

 it('revalidates a standalone attachment before dispatch when it was archived during another request',async()=>{
  await queueOperation(scope,orderBody);const standalone=await queueOperation(scope,attachment);
  let release,started;const gate=new Promise(resolve=>{release=resolve;}),ready=new Promise(resolve=>{started=resolve;});
  const api=vi.fn(async sent=>{if(sent.operation_id===orderBody.operation_id){started();await gate;}return receipt(sent);});
  try{
   const flush=flushOperations(scope,api);await ready;
   const archived=await archiveOperationsOrder(scope,attachment.operation_id);
   release();await flush;
   expect(api.mock.calls.map(call=>call[0].operation_id)).toEqual([orderBody.operation_id]);
   expect((await records(scope)).find(item=>item.key===standalone.key)).toEqual(archived);
  }finally{release();}
 });

 it('does not resend a photo already acknowledged by another tab while the previous photo is in flight',async()=>{
  const second={id:uuid(20),operation_id:uuid(21),photo:{...photo.photo,base64:Buffer.from('second').toString('base64')}};
  const secondBody={...attachment,operation_id:second.operation_id,data:{...attachment.data,id:second.id,photo:second.photo}};
  const row=await queueOperation(scope,progressBody,[photo,second]);
  let release,started;const gate=new Promise(resolve=>{release=resolve;}),ready=new Promise(resolve=>{started=resolve;});
  const api=vi.fn(async sent=>{if(sent.action==='attach_photo'&&sent.data.id===photo.id){started();await gate;}return receipt(sent);});
  try{
   const flush=flushOperations(scope,api);await ready;
   await acknowledgePhoto(row,second.id,receipt(secondBody));
   release();await flush;
   expect(api.mock.calls.map(call=>call[0].operation_id)).toEqual([progressBody.operation_id,photo.operation_id]);
   expect(await stored()).toEqual([]);
  }finally{release();}
 });

 it('does not overwrite archived trace when an in-flight photo later fails permanently',async()=>{
  const row=await queueOperation(scope,progressBody,[photo]);
  let release,started;const gate=new Promise(resolve=>{release=resolve;}),ready=new Promise(resolve=>{started=resolve;});
  const api=vi.fn(async sent=>{if(sent.action==='attach_photo'){started();await gate;throw Object.assign(Error('operation_conflict'),{status:409,code:'operation_conflict'});}return receipt(sent);});
  try{
   const flush=flushOperations(scope,api);await ready;
   const archived=await archiveOperationsOrder(scope,row.body.operation_id);
   release();await expect(flush).rejects.toMatchObject({status:409,code:'operation_conflict'});
   expect((await records(scope)).find(item=>item.key===row.key)).toEqual(archived);
   expect(archived.photos).toEqual([photo]);
  }finally{release();}
 });

 it('does not remove a photo archived during concurrent verification',async()=>{
  const row=await queueOperation(scope,progressBody,[photo]);
  await acknowledgeOperation(row,receipt(progressBody));
  await markOperation(row,'conflict','request_failed');
  const subtle=globalThis.crypto.subtle,original=subtle.digest.bind(subtle);
  let release,started;
  const ready=new Promise(resolve=>{started=resolve;});
  const gate=new Promise(resolve=>{release=resolve;});
  const spy=vi.spyOn(subtle,'digest').mockImplementationOnce(async(...args)=>{started();await gate;return original(...args);});
  try{
   const acknowledgment=acknowledgePhoto(row,photo.id,receipt(attachment));
   await ready;
   const archived=await archiveRejectedOperationPhoto(scope,row.body.operation_id,photo.id);
   expect(archived.archivedPhotos).toEqual([expect.objectContaining({id:photo.id,photo:photo.photo})]);
   release();await acknowledgment;
   const retained=(await stored())[0];
   expect(retained).toMatchObject({key:row.key,body:progressBody,photos:[],archivedPhotos:[{id:photo.id,photo:photo.photo}]});
  }finally{release();spy.mockRestore();}
 });

 it('preserves evidence when Web Crypto is unavailable and retries after it returns',async()=>{
  const row=await queueOperation(scope,attachment),saved=globalThis.crypto;
  vi.stubGlobal('crypto',{subtle:undefined,webkitSubtle:undefined});
  try{
   await expect(acknowledgeOperation(row,receipt(attachment))).rejects.toMatchObject({code:'photo_verification_unavailable',status:503});
   expect(await stored()).toEqual([row]);
  }finally{vi.stubGlobal('crypto',saved);}
  await acknowledgeOperation(row,receipt(attachment));
  expect(await stored()).toEqual([]);
 });

 it('replays a historical parent marked photos with an empty receipt before sending evidence',async()=>{
  const row=await queueOperation(scope,progressBody,[photo]);
  await new Promise((resolve,reject)=>{const open=indexedDB.open('geofield-operations-v1',1);open.onsuccess=()=>{const db=open.result,tx=db.transaction('records','readwrite');tx.objectStore('records').put({...row,state:'photos',response:{}});tx.oncomplete=()=>{db.close();resolve();};tx.onerror=()=>{db.close();reject(tx.error);};};open.onerror=()=>reject(open.error);});
  const api=vi.fn(async sent=>receipt(sent));
  await flushOperations(scope,api);
  expect(api.mock.calls.map(call=>call[0])).toEqual([progressBody,attachment]);
  expect(await stored()).toEqual([]);
 });
});
