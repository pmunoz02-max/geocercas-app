// @vitest-environment node
import {describe,it,expect,vi,afterEach} from 'vitest';
import {IDBFactory,IDBDatabase,IDBObjectStore} from 'fake-indexeddb';
import {readFileSync} from 'node:fs';
vi.mock('../lib/supabaseClient',()=>({supabase:{auth:{getSession:async()=>({data:{session:{user:{id:'00000000-0000-4000-8000-000000000001'},access_token:'synthetic'}}})}},SUPABASE_URL:'https://mujwsfhkocsuuahlrssn.supabase.co',detectEnvKind:()=> 'preview'}));
import {createOperationsReconciliationClient} from '../lib/operationsReconciliation';
import {readReconciliationRecord} from '../lib/operationsReconciliationStore';
import {operationsTransport} from '../lib/operationsTransport';
import {cases,fullResponse,absent,org,user,other} from './reconciliationEndpointFixture';
import {nodeTypes as browserTypes,Buffer as browserBytes} from '../lib/operationsReconciliationPlatform';
const environment=()=>({kind:'preview',url:'https://mujwsfhkocsuuahlrssn.supabase.co'});
const identity=()=>({userId:user,token:'synthetic'});
function row(q){return {key:org+':'+user+':op:'+q.operation_id,scope:org+':'+user,type:'operation',state:'conflict',revision:'original',created:1,body:structuredClone(q),photos:[{id:'photo-local',blob:new Blob([new Uint8Array([0,255,7])])}],error:'historic',error_status:409,diagnostic:{unchanged:true}};}
function fixture(q=cases[0].request,{value=fullResponse(q),fetchImpl,readRecord,getIdentity=identity,...options}={}){
 const original=row(q),snapshot=structuredClone(original),fetcher=vi.fn(fetchImpl||(async()=>new Response(JSON.stringify(value),{headers:{'Content-Type':'application/json'}}))),reader=readRecord||vi.fn(async()=>structuredClone(original));
 const client=createOperationsReconciliationClient({orgId:org,userId:user,environment,getIdentity,readRecord:reader,fetchImpl:fetcher,...options});
 return {original,snapshot,fetcher,reader,query:(raw=JSON.stringify(q))=>client(original.key,raw)};
}
afterEach(()=>vi.restoreAllMocks());

describe('5A explicit read-only reconciliation client',()=>{
 for(const action of [...new Set(cases.map(c=>c.request.action))])it(`valid historical receipt ${action} is evidence only`,async()=>{
  const q=cases.find(c=>c.request.action===action).request,f=fixture(q),result=await f.query();
  expect(result.status,result.reason).toBe('confirmed');expect(result.serverStatus).toBe('confirmed');expect(result.canDispatch).toBe(false);expect(result.localStateChanged).toBe(false);expect(result.readOnly).toBe(true);
  expect(f.original).toEqual(f.snapshot);expect(f.original.state).toBe('conflict');expect(f.original.response).toBeUndefined();
  expect(f.fetcher).toHaveBeenCalledTimes(1);const [url,options]=f.fetcher.mock.calls[0];expect(url).toBe('/api/operations-reconciliation');expect(options.body).toBe(JSON.stringify(q));expect(options.headers.Authorization).toBe('Bearer synthetic');expect(options.redirect).toBe('error');
 });
 for(const code of ['kg','tm'])it(`preserves the complete ${code} conflict without treating a code match as a receipt`,async()=>{
  const q=structuredClone(cases.find(c=>c.request.action==='create_unit').request);q.operation_id=code==='kg'?'9a8a4bd4-0000-4000-8000-000000000001':'728e299d-0000-4000-8000-000000000001';q.data.code=code;
  const f=fixture(q,{value:absent(q)}),r=await f.query();expect(r.status).toBe('absent');expect(r.canDispatch).toBe(false);expect(f.original).toEqual(f.snapshot);
  expect([...new Uint8Array(await f.original.photos[0].blob.arrayBuffer())]).toEqual([0,255,7]);
 });
 it('separates mismatch and incomplete evidence from confirmed and absent',async()=>{
  const q=cases.find(c=>c.request.action==='create_unit').request;
  for(const [status,reason,match,expected] of [['payload_mismatch','request_hash_mismatch',false,'discrepant'],['evidence_incomplete','invalid_receipt',true,'inconclusive']]){
   const v=fullResponse(q);Object.assign(v.request,{status,reason,payload_match:match,receipt:null});const r=await fixture(q,{value:v}).query();expect(r.status).toBe(expected);expect(r.serverStatus).toBe(status);expect(r.canDispatch).toBe(false);
  }
 });
 for(const kind of ['org','actor','operation','action','version','dispatch','receipt','receipt_identity','receipt_version','unexpected_field','absence_receipt','absence_sources','contradiction'])it(`invalid 200 response fails closed: ${kind}`,async()=>{
  const q=cases.find(c=>c.request.action==='save_order').request,v=fullResponse(q);
  if(kind==='org')v.scope.org_id=other;if(kind==='actor')v.scope.actor_id=other;if(kind==='operation')v.operation_id=other;if(kind==='action')v.action='publish';if(kind==='version')v.contract_version=2;if(kind==='dispatch')v.can_dispatch=true;if(kind==='receipt')v.request.receipt={};if(kind==='receipt_identity')v.request.receipt.data.id=other;if(kind==='receipt_version')v.request.receipt.data.version=99;if(kind==='unexpected_field')v.internal='SQL secret';if(kind==='contradiction')v.warnings=['audit_event_identity_contradiction'];
  if(kind.startsWith('absence_')){v.request={...absent(q).request};if(kind==='absence_receipt')v.request.receipt={ok:true};else v.request.sources=['operations_requests'];}
  const r=await fixture(q,{value:v}).query();expect(r.status).toBe('inconclusive');expect(r.reason).toBe('invalid_response');expect(r.evidence).toBeUndefined();
 });
 for(const status of [200,401,403,404,409,429,500,503])it(`HTTP ${status} alone cannot confirm or prove absence`,async()=>{
  const f=fixture(undefined,{fetchImpl:async()=>new Response('{"error":"SQL secret"}',{status,headers:{'Content-Type':'application/json'}})}),r=await f.query();expect(r.status).toBe('inconclusive');expect(JSON.stringify(r)).not.toMatch(/SQL|secret/);expect(f.fetcher).toHaveBeenCalledTimes(1);
 });
 for(const [kind,url] of [['production',environment().url],['preview','https://other.supabase.co']])it(`blocks environment ${kind}/${url}`,async()=>{
  const f=fixture(undefined,{environment:()=>({kind,url})});expect((await f.query()).status).toBe('inconclusive');expect(f.fetcher).not.toHaveBeenCalled();expect(f.reader).not.toHaveBeenCalled();
 });
 for(const change of ['user','org','ambiguous','missing','unknown_action','request_id','data_changed'])it(`blocks local scope or payload mismatch ${change}`,async()=>{
  const q=cases.find(c=>c.request.action==='create_unit').request,f=fixture(q);let copy=structuredClone(f.original);
  if(change==='user')copy.scope=org+':'+other;if(change==='org')copy.body.org_id=other;if(change==='ambiguous')copy.user_id=other;if(change==='missing')copy=null;if(change==='unknown_action')copy.body.action='unrecognized';if(change==='request_id')copy.body.operation_id=other;if(change==='data_changed')copy.body.data.label='other';
  f.reader.mockImplementation(async()=>copy);const r=await f.query();expect(r.status).toBe('inconclusive');expect(f.fetcher).not.toHaveBeenCalled();
 });
 it('requires original raw JSON rather than serializing the stored body',async()=>{
  for(const raw of [undefined,null,{},new Uint8Array([123,125])]){const f=fixture();const r=await f.query(raw===undefined?null:raw);expect(r.reason).toBe('historical_payload_required');expect(f.fetcher).not.toHaveBeenCalled();}
 });
 it('preserves exact source bytes, UUID spelling, dates and whitespace',async()=>{
  const q=cases.find(c=>c.request.action==='create_unit').request,raw=JSON.stringify(q).replace('"data":','"data":  '),f=fixture(q);expect((await f.query(raw)).status).toBe('confirmed');expect(f.fetcher.mock.calls[0][1].body).toBe(raw);
 });
 it('keeps an uppercase historical UUID without rewriting it',async()=>{
  const q=structuredClone(cases.find(c=>c.request.action==='create_unit').request);q.operation_id=q.operation_id.toUpperCase();q.data.id=q.data.id.toUpperCase();const f=fixture(q),r=await f.query();expect(r.status).toBe('confirmed');expect(r.operationId).toBe(q.operation_id);expect(f.fetcher.mock.calls[0][1].body).toBe(JSON.stringify(q));
 });
 for(const corrupt of [false,true])it(`response bigint receipt remains lossless corrupt=${corrupt}`,async()=>{
  const q=structuredClone(cases.find(c=>c.request.action==='publish').request);q.data.expected_version=9007199254740991;
  const raw=JSON.stringify(fullResponse(q)).replace('9007199254740992',corrupt?'9007199254740993':'9007199254740992');
  const r=await fixture(q,{fetchImpl:async()=>new Response(raw,{headers:{'Content-Type':'application/json'}})}).query();
  expect(r.status).toBe(corrupt?'inconclusive':'confirmed');if(!corrupt)expect(r.evidence).toContain('9007199254740992');
 });
 it('does not guess a lost numeric scale or rebuild historical data',async()=>{
  const q=cases.find(c=>c.request.action==='save_order').request,f=fixture(q),raw=JSON.stringify(q).replace('"target_quantity":10','"target_quantity":10.000000');expect((await f.query(raw)).status).toBe('inconclusive');expect(f.fetcher).not.toHaveBeenCalled();
 });
 it('rejects duplicate keys before fetching',async()=>{
  const f=fixture();expect((await f.query('{"org_id":1,"org_id":2}')).status).toBe('inconclusive');expect(f.fetcher).not.toHaveBeenCalled();
 });
 it('drops evidence if the record revision changes in another tab',async()=>{
  const f=fixture();let reads=0;f.reader.mockImplementation(async()=>({...f.original,revision:reads++?'changed':'original'}));const r=await f.query();expect(r.reason).toBe('record_changed');expect(r.evidence).toBeUndefined();expect(f.original).toEqual(f.snapshot);
 });
 it('drops evidence after logout or a user switch',async()=>{
  let calls=0;const f=fixture(undefined,{getIdentity:async()=>++calls===3?{userId:other,token:'other'}:identity()});expect((await f.query()).reason).toBe('identity_changed');
 });
 it('does not send if identity changes while reading the local record',async()=>{
  let calls=0;const f=fixture(undefined,{getIdentity:async()=>++calls===2?{userId:other,token:'other'}:identity()});expect((await f.query()).status).toBe('inconclusive');expect(f.fetcher).not.toHaveBeenCalled();
 });
 it('does not send if the active UI scope is no longer current',async()=>{
  const f=fixture(undefined,{isCurrent:()=>false});expect((await f.query()).reason).toBe('identity_changed');expect(f.fetcher).not.toHaveBeenCalled();
 });
 it('times out without retry or follow-up action',async()=>{
  const f=fixture(undefined,{timeoutMs:5,fetchImpl:()=>new Promise(()=>{})});expect((await f.query()).reason).toBe('unavailable');expect(f.fetcher).toHaveBeenCalledTimes(1);
 });
 for(const response of [()=>new Response('{',{headers:{'Content-Type':'application/json'}}),()=>new Response('{}',{headers:{'Content-Type':'text/html'}}),()=>new Response(' '.repeat(262145),{headers:{'Content-Type':'application/json'}})])it('rejects malformed, HTML or oversized response',async()=>{
  expect((await fixture(undefined,{fetchImpl:async()=>response()}).query()).reason).toBe('invalid_response');
 });
 it('exposes a separate read capability without invoking sync on construction',()=>{
  const f=vi.spyOn(globalThis,'fetch');const t=operationsTransport({orgId:org,userId:user});expect(typeof t).toBe('function');expect(typeof t.reconcileHistorical).toBe('function');expect(f).not.toHaveBeenCalled();
 });
 it('transport forwards the active-context guard to its read capability',async()=>{
  const f=vi.spyOn(globalThis,'fetch');const t=operationsTransport({orgId:org,userId:user,isCurrent:()=>false});expect((await t.reconcileHistorical('unused','{}')).reason).toBe('identity_changed');expect(f).not.toHaveBeenCalled();
 });
 it('does not claim Android runtime support',async()=>{
  const t=operationsTransport({orgId:org,userId:user,runtime:{}});expect((await t.reconcileHistorical('x','{}')).reason).toBe('web_session_required');
 });
 it('the browser seam is text-only; server Proxy checks remain Node-only',()=>{
  expect(browserTypes.isProxy({})).toBe(false);expect(browserBytes.isBuffer(new Uint8Array())).toBe(false);expect(browserBytes.byteLength('\u00f1')).toBe(2);
  expect(readFileSync('server/operations/reconciliationPlatform.js','utf8')).toContain('node:util');
 });
});

describe('5A existing IndexedDB records are strictly read-only',()=>{
 it('does not persist a missing database or create a schema',async()=>{
  const previous=globalThis.indexedDB;globalThis.indexedDB=new IDBFactory();
  try{await expect(readReconciliationRecord('missing')).rejects.toThrow('record_unavailable');expect(await indexedDB.databases()).toEqual([]);}finally{globalThis.indexedDB=previous;}
 });
 it('keeps every persisted field and photo byte, using readonly transactions only',async()=>{
  const previous=globalThis.indexedDB;globalThis.indexedDB=new IDBFactory();
  const q=cases.find(c=>c.request.action==='create_unit').request,record=row(q);
  const db=await new Promise((resolve,reject)=>{const r=indexedDB.open('geofield-operations-v1',1);r.onupgradeneeded=()=>r.result.createObjectStore('records',{keyPath:'key'});r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
  await new Promise(resolve=>{const t=db.transaction('records','readwrite');t.objectStore('records').put(record);t.oncomplete=resolve;});db.close();
  const transactions=vi.spyOn(IDBDatabase.prototype,'transaction'),put=vi.spyOn(IDBObjectStore.prototype,'put'),del=vi.spyOn(IDBObjectStore.prototype,'delete');
  try{const f=fixture(q,{readRecord:readReconciliationRecord});expect((await f.query()).status).toBe('confirmed');const persisted=await readReconciliationRecord(record.key);
   expect(persisted).toEqual(record);expect([...new Uint8Array(await persisted.photos[0].blob.arrayBuffer())]).toEqual([0,255,7]);expect(transactions.mock.calls.every(args=>args[1]==='readonly')).toBe(true);expect(put).not.toHaveBeenCalled();expect(del).not.toHaveBeenCalled();
  }finally{globalThis.indexedDB=previous;}
 });
});
