import {beforeEach,afterEach,describe,it,expect,vi} from 'vitest';
import {indexedDB,IDBKeyRange} from 'fake-indexeddb';
const auth=vi.hoisted(()=>vi.fn());
vi.mock('../lib/authFetch',()=>({authFetch:auth}));
import {operationsTransport} from '../lib/operationsTransport';
import {readOperationsResponse,operationsErrorKind,operationsErrorMessage,permanentOperationsError} from '../lib/operationsErrors';
import {operationsWords} from '../lib/operationsWords';
import {queueOperation,records,flushOperations,markOperation,operationsSyncDetails,operationsSyncConflict} from '../lib/operationsOffline';
import {operationsReceipt} from './operationsReceiptFixture';
import {operationsError} from '../../server/operations/index.js';
const org='11111111-1111-4111-8111-111111111111',user='22222222-2222-4222-8222-222222222222',scope=org+':'+user;
const client=runtime=>operationsTransport({orgId:org,userId:user,runtime});
const reply=(status,text)=>({status,ok:status>=200&&status<300,json:async()=>JSON.parse(text)});
const makeBody=()=>({org_id:org,operation_id:crypto.randomUUID(),action:'create_unit',data:{id:crypto.randomUUID(),code:'test',label:'Test',symbol:'t',decimal_places:0}});
beforeEach(()=>{auth.mockReset();vi.stubGlobal('indexedDB',indexedDB);vi.stubGlobal('IDBKeyRange',IDBKeyRange);});
afterEach(()=>{vi.useRealTimers();vi.unstubAllGlobals();delete window.AndroidBridge;delete window.Android;});
describe('FIX-03 transport keeps HTTP independently of JSON',()=>{
 for(const status of [400,401,403,404,409,413,415,422,429,500,502,503,504]){
  it.each(['','<html>private SQL secret</html>','{broken','null','[]'])(`${status} preserves status for %s`,async text=>{
   auth.mockResolvedValue(reply(status,text));const error=await client()(makeBody()).catch(e=>e);
   expect(error.status).toBe(status);expect(error.code).toBe('request_failed');expect(error.message).toBe('request_failed');
   expect(error.kind).toBe([400,403,404,409,422].includes(status)?'permanent':'temporary');expect(auth).toHaveBeenCalledTimes(1);
  });
 }
 it.each(['version_conflict','operation_conflict','module_disabled','invalid_quantity','photo_not_uploaded','invalid_capture_time','retry_later','operations_not_ready','authentication_required','forbidden'] )('keeps safe server code %s',async code=>{
  auth.mockResolvedValue(reply(409,JSON.stringify({error:code,detail:'SQL secret',stack:'private'})));
  const error=await client()(makeBody()).catch(e=>e);expect(error).toMatchObject({code,status:409,message:code});expect(error).not.toHaveProperty('detail');expect(error).not.toHaveProperty('cause');
 });
 it.each([{error:'private SQL secret'},{error:{message:'secret'}},{message:'secret'},'private',42])('rejects untrusted error content %j',async value=>{
  auth.mockResolvedValue(reply(503,JSON.stringify(value)));await expect(client()()).rejects.toMatchObject({code:'request_failed',status:503});
 });
 it.each(['','<html>error</html>','{','null','[]','true','1','"string"'])('successful malformed body %s is not a receipt',async text=>{
  auth.mockResolvedValue(reply(200,text));await expect(client()(makeBody())).rejects.toMatchObject({code:'invalid_response',status:200,kind:'temporary'});
 });
 it('retains HTTP even if reading the body rejects after headers',async()=>{auth.mockResolvedValue({status:403,ok:false,json:async()=>{throw Error('socket private');}});await expect(client()()).rejects.toMatchObject({status:403,code:'request_failed'});});
 it('returns valid success unchanged and preserves request body and UUID',async()=>{
  const body=makeBody(),copy=structuredClone(body),receipt=operationsReceipt(body,user);auth.mockResolvedValue(reply(200,JSON.stringify(receipt)));expect(await client()(body)).toEqual(receipt);expect(body).toEqual(copy);expect(auth.mock.calls[0][1].body).toBe(JSON.stringify(copy));
 });
 it('sanitizes network rejection with no invented HTTP status or retry',async()=>{
  auth.mockRejectedValue(Error('internal hostname and secret'));const error=await client()().catch(e=>e);expect(error).toMatchObject({code:'network_error',kind:'network'});expect(error.status).toBeUndefined();expect(error.message).toBe('network_error');expect(auth).toHaveBeenCalledTimes(1);
 });
 it('runtime fetch preserves HTTP and does not change the identity envelope',async()=>{
  const fetcher=vi.fn().mockResolvedValue(reply(403,'not json'));vi.stubGlobal('fetch',fetcher);const body=makeBody();await expect(client({orgId:org,trackerUserId:user,runtimeToken:'runtime-test'})(body)).rejects.toMatchObject({status:403});expect(fetcher.mock.calls[0][1].headers['x-tracker-runtime']).toBe('1');expect(auth).not.toHaveBeenCalled();
 });
 it('runtime identity mismatch never dispatches',async()=>{const fetcher=vi.fn();vi.stubGlobal('fetch',fetcher);await expect(client({orgId:'other',trackerUserId:user})()).rejects.toThrow('identity_changed');expect(fetcher).not.toHaveBeenCalled();});
 it('Android bridge malformed response retains the HTTP status',async()=>{
  const body=makeBody(),copy=structuredClone(body);window.AndroidBridge={operationsRequest:vi.fn((id,raw)=>{expect(JSON.parse(raw).body).toEqual(copy);window.dispatchEvent(new CustomEvent('geofield-operations-response',{detail:{id,status:409,body:'<private>'}}));})};await expect(client({})(body)).rejects.toMatchObject({status:409,code:'request_failed',kind:'permanent'});expect(body).toEqual(copy);
 });
 it('Android timeout is temporary and removes the listener',async()=>{
  vi.useFakeTimers();const remove=vi.spyOn(window,'removeEventListener');window.AndroidBridge={operationsRequest:vi.fn()};const pending=client({})().catch(e=>e);await vi.advanceTimersByTimeAsync(45000);expect(await pending).toMatchObject({code:'timeout',kind:'temporary'});expect(remove).toHaveBeenCalledWith('geofield-operations-response',expect.any(Function));remove.mockRestore();
 });
 it('Android synchronous failure is safe and removes the listener',async()=>{
  const remove=vi.spyOn(window,'removeEventListener');window.AndroidBridge={operationsRequest:()=>{throw Error('private');}};await expect(client({})()).rejects.toMatchObject({code:'network_error'});expect(remove).toHaveBeenCalledWith('geofield-operations-response',expect.any(Function));remove.mockRestore();
 });
 it('server SQL mapping remains specific and safe',()=>{
  expect(operationsError({code:'PT409',message:'version_conflict'})).toEqual({status:409,code:'version_conflict'});
  expect(operationsError({code:'57014',message:'private SQL'})).toEqual({status:503,code:'retry_later'});
  expect(operationsError({code:'unknown',message:'secret'})).toEqual({status:500,code:'request_failed'});
 });
});
describe('FIX-03 safe ES/EN/FR and unchanged retry classification',()=>{
 it.each(['es','en','fr'])('safe translated messages in %s',language=>{
  const w=operationsWords[language];expect(Object.keys(w.transportErrors).sort()).toEqual(['authentication','invalidResponse','network','temporary','timeout']);
  for(const [error,key] of [[{status:401},'authentication'],[{status:503},'temporary'],[{code:'network_error'},'network'],[{code:'invalid_response',status:200},'invalidResponse'],[{code:'timeout'},'timeout']]){
   const message=operationsErrorMessage(w,{...error,message:'SQL secret',detail:'private'});expect(message).toBe(w.transportErrors[key]);expect(message).not.toMatch(/secret|SQL|private/);
  }
  expect(operationsErrorMessage(w,{status:409})).toBe(w.conflict);expect(operationsErrorMessage(w,{status:403})).toBe(w.denied);expect(operationsErrorMessage(w,Error('unknown'))).toBe(w.error);
 });
 it.each([400,401,403,404,409,413,415,422,429,500,503,undefined])('retains retry decision for %s',status=>{expect(permanentOperationsError({status})).toBe([400,403,404,409,422].includes(status));expect(operationsErrorKind({status})).toBe(permanentOperationsError({status})?'permanent':'temporary');});
 it('network photo diagnostics remain pending without new conflicts',()=>{expect(operationsSyncConflict([{type:'operation',state:'pending',photoErrors:{p:{code:'network_error'}}}])).toBe(false);});
});
describe('FIX-03 isolated durable queue integration',()=>{
 beforeEach(async()=>{await new Promise((resolve,reject)=>{const r=indexedDB.deleteDatabase('geofield-operations-v1');r.onsuccess=resolve;r.onerror=()=>reject(r.error);});});
 it.each([403,409,422,401,429,503,200])('HTTP %s malformed response preserves historical conflicts, UUID/body/photos and retry rules',async status=>{
  const historic=[];for(const code of ['kg','tm']){const b=makeBody();b.data.code=code;const r=await queueOperation(scope,b);await markOperation(r,'conflict','operation_conflict',409);historic.push((await records(scope)).find(x=>x.key===r.key));}
  const b=makeBody(),photo={id:crypto.randomUUID(),operation_id:crypto.randomUUID(),photo:{base64:'AAEC',type:'image/png'}},row=await queueOperation(scope,b,[photo]);
  const other=await queueOperation(org+':other',makeBody());const snapshot=(await records(scope)).find(x=>x.key===row.key);
  auth.mockResolvedValue(reply(status,'<html>internal</html>'));const failure=await flushOperations(scope,client()).catch(e=>e);expect(failure.status).toBe(status);expect(auth).toHaveBeenCalledTimes(1);
  const result=await records(scope),current=result.find(x=>x.key===row.key);expect(current.body).toEqual(snapshot.body);expect(current.photos).toEqual(snapshot.photos);expect(current.revision).toBe(snapshot.revision);expect(current.response).toBeUndefined();
  expect(current.state).toBe([403,409,422].includes(status)?status===409?'conflict':'denied':'pending');for(const h of historic)expect(result.find(x=>x.key===h.key)).toEqual(h);expect((await records(org+':other'))[0]).toEqual(other);
  const info=operationsSyncDetails({before:[snapshot],after:[current],failure});expect(info.permanent).toBe([403,409,422].includes(status));
  if([401,429,503,200].includes(status)){expect(current).toEqual(snapshot);auth.mockClear();auth.mockResolvedValue(reply(200,JSON.stringify(operationsReceipt(b,user))));/* no automatic second request */expect(auth).not.toHaveBeenCalled();}
 });
 it('a later explicit retry uses the exact same UUID and payload, then valid receipt',async()=>{
  const b=makeBody();await queueOperation(scope,b);auth.mockResolvedValueOnce(reply(503,''));await expect(flushOperations(scope,client())).rejects.toMatchObject({status:503});auth.mockResolvedValueOnce(reply(200,JSON.stringify(operationsReceipt(b,user))));await flushOperations(scope,client());expect(auth.mock.calls.map(call=>call[1].body)).toEqual([JSON.stringify(b),JSON.stringify(b)]);expect(await records(scope)).toEqual([]);
 });
});
