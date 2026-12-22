// Direct in-process integration only. Real PostgREST/HTTP belongs to 5C.6.
import {describe,it,expect,vi} from 'vitest';
import {Readable} from 'node:stream';
import {readFileSync} from 'node:fs';
import {createOperationsReconciliationHandler,reconciliationIdentityReader} from '../../server/operations/reconciliationApi.js';
import {config} from '../../api/operations-reconciliation.js';
import {previewEnv,identityDb} from './historicalJsonFixture.js';
import {cases,fullResponse,absent,org,user,id,reference,operation,at,other} from './reconciliationEndpointFixture.js';
const clone=v=>structuredClone(v);
const first=cases.find(x=>x.request.action==='create_unit').request;
async function run(request=first,{response,raw,env=previewEnv,db=identityDb(),headers={},method='POST',query={},url='/api/operations-reconciliation',fetchResponse,fetchImpl,body,rawHeaders,reader,timeout=5000,identityTimeout=10000,transportTimeout=10000,ended=false}={}){
 const calls=[],writes=vi.fn(()=>{throw Error('WRITE secret SQL');}),storage=vi.fn(()=>{throw Error('STORAGE secret');});
 db.rpc=writes;db.storage={from:storage};for(const k of ['insert','update','delete','upsert'])db[k]=writes;
 const original=db.from.bind(db);db.from=table=>{calls.push({table});const q=original(table);for(const k of ['insert','update','delete','upsert'])q[k]=writes;return q;};
 const source=raw??JSON.stringify(request);
 const req=reader??Readable.from([Buffer.from(source)]);Object.assign(req,{method,url,query,headers:{authorization:'Bearer synthetic','content-type':'application/json',...headers},rawHeaders:rawHeaders||[]});if(body!==undefined)req.body=body;
 const res={statusCode:0,headersSent:ended,writableEnded:false,headers:{},setHeader(k,v){this.headers[k.toLowerCase()]=v;},end:vi.fn(function(s){this.text=s;this.writableEnded=true;})};
 const output=response??fullResponse(request);
 const fetchMock=vi.fn(fetchImpl|| (async(u,o)=>{calls.push({url:u,options:o});return fetchResponse??new Response(JSON.stringify(output),{status:200,headers:{'content-type':'application/json'}});}));
 const makeDb=vi.fn(()=>db);
 await createOperationsReconciliationHandler({env,makeDb,fetchImpl:fetchMock,readTimeoutMs:timeout,identityTimeoutMs:identityTimeout,transportTimeoutMs:transportTimeout})(req,res);
 expect(writes).not.toHaveBeenCalled();expect(storage).not.toHaveBeenCalled();expect(res.end.mock.calls.length).toBeLessThanOrEqual(1);
 return {res,fetchMock,makeDb,calls,db};
}
describe('5C.5 authenticated read endpoint',()=>{
 it('dedicated route disables only its own body parser',()=>{expect(config).toEqual({api:{bodyParser:false}});const v=JSON.parse(readFileSync('vercel.json','utf8'));expect(v.routes.find(x=>x.src==='/api/operations-reconciliation').dest).toBe('/api/operations-reconciliation');});
 for(const [i,c] of cases.entries())it(`full contract ${i} ${c.family}/${c.request.action}`,async()=>{const {res,calls,fetchMock}=await run(c.request);expect(res.statusCode,res.text).toBe(200);expect(res.text).toBe(JSON.stringify(fullResponse(c.request)));expect(fetchMock).toHaveBeenCalledTimes(1);const rpc=calls.find(x=>x.url);expect(rpc.url).toBe(previewEnv.SUPABASE_URL+'/rest/v1/rpc/read_operations_reconciliation');expect(JSON.parse(rpc.options.body).p_data).toEqual(c.request.data);expect(rpc.options.redirect).toBe('error');expect(JSON.parse(res.text).can_dispatch).toBe(false);});
 for(const action of [...new Set(cases.map(x=>x.request.action))]){
  const q=cases.find(x=>x.request.action===action).request;
  it(`rejects corrupt receipt ${action}`,async()=>{const v=fullResponse(q);v.request.receipt.ok=false;const {res}=await run(q,{response:v});expect(res.statusCode).toBe(503);expect(res.text).toBe('{"error":"invalid_response"}');});
  it(`requires complete receipt ${action}`,async()=>{const v=fullResponse(q);v.request.receipt={ok:true,operation_id:q.operation_id};const {res}=await run(q,{response:v});expect(res.statusCode).toBe(503);});
 }
 for(const name of ['production','development','wrong project','missing URL'])it(`blocks ${name} before identity/network`,async()=>{const env={...previewEnv,...(name==='wrong project'?{SUPABASE_URL:'https://other.supabase.co'}:name==='missing URL'?{SUPABASE_URL:''}:{VERCEL_ENV:name})};const {res,fetchMock,makeDb}=await run(first,{env});expect(res.statusCode).toBe(404);expect(fetchMock).not.toHaveBeenCalled();expect(makeDb).not.toHaveBeenCalled();});
 for(const method of ['GET','PUT','DELETE','HEAD','OPTIONS'])it(`method ${method}`,async()=>{const {res,fetchMock}=await run(first,{method});expect(res.statusCode).toBe(405);expect(res.headers.allow).toBe('POST');expect(fetchMock).not.toHaveBeenCalled();});
 for(const [name,options,status] of [
  ['absent token',{headers:{authorization:''}},401],['malformed token',{headers:{authorization:'Basic secret'}},401],['huge token',{headers:{authorization:'Bearer '+'x'.repeat(8192)}},401],
  ['MIME',{headers:{'content-type':'text/plain'}},415],['encoding',{headers:{'content-encoding':'gzip'}},415],['charset',{headers:{'content-type':'application/json; charset=latin1'}},415],
  ['length limit',{headers:{'content-length':'262145'}},413],['wrong length',{headers:{'content-length':'1'}},400],['length syntax',{headers:{'content-length':'-1'}},400],['TE CL',{headers:{'content-length':'1','transfer-encoding':'chunked'}},400],
  ['duplicate auth',{rawHeaders:['Authorization','Bearer x','authorization','Bearer y']},400],['query',{query:{rpc:'save_operations_core'}},400],['URL query',{url:'/api/operations-reconciliation?rpc=x'},400],['parsed body',{body:{}},400],
  ['invalid JSON',{raw:'{'},400],['duplicate decoded keys',{raw:'{"a":1,"\\u0061":2}'},400],['invalid UTF8',{body:Buffer.from([0xff])},400],['actual body limit',{raw:' '.repeat(262145)},413],['missing fields',{raw:'{}'},400],
 ])it(`HTTP ${name}`,async()=>{const {res,fetchMock}=await run(first,options);expect(res.statusCode,res.text).toBe(status);expect(fetchMock).not.toHaveBeenCalled();expect(res.text).not.toMatch(/secret|stack|SQL/);});
 it('already ended response does nothing',async()=>{const {res,fetchMock,makeDb}=await run(first,{ended:true});expect(res.end).not.toHaveBeenCalled();expect(fetchMock).not.toHaveBeenCalled();expect(makeDb).not.toHaveBeenCalled();});
 it('bounded slow body',async()=>{const {res,fetchMock}=await run(first,{reader:new Readable({read(){}}),timeout:5});expect(res.statusCode).toBe(400);expect(fetchMock).not.toHaveBeenCalled();});
 it('identity timeout cannot dispatch later',async()=>{const db=identityDb();db.auth.getUser=()=>new Promise(()=>{});const {res,fetchMock}=await run(first,{db,identityTimeout:5});expect(res.statusCode).toBe(503);expect(fetchMock).not.toHaveBeenCalled();});
 it('transport timeout no retry',async()=>{const {res,fetchMock}=await run(first,{fetchImpl:()=>new Promise(()=>{}),transportTimeout:5});expect(res.statusCode).toBe(503);expect(fetchMock).toHaveBeenCalledTimes(1);});
 for(const kind of ['org','actor','operation','action','version','dispatch','status','date','new detail','reason','sources','payload','receipt_org'])it(`response ${kind}`,async()=>{
  const v=fullResponse(first);if(kind==='org')v.scope.org_id=other;if(kind==='actor')v.scope.actor_id=other;if(kind==='operation')v.operation_id=other;if(kind==='action')v.action='configure';if(kind==='version')v.contract_version=2;if(kind==='dispatch')v.can_dispatch=true;if(kind==='status')v.request.status='unknown';if(kind==='date')v.observed_at='tomorrow';if(kind==='new detail')v.detail='secret SQL';if(kind==='reason')v.request.reason='unexpected';if(kind==='sources')v.request.sources=[];if(kind==='payload')v.request.payload_match=false;if(kind==='receipt_org')v.request.receipt.data.org_id=other;
  const {res}=await run(first,{response:v});expect(res.statusCode,res.text).toBe(503);expect(res.text).not.toMatch(/confirmed|not_found_as_of|secret/);
 });
 for(const code of ['kg','tm'])it(`${code} current code never confirms historical UUID`,async()=>{const q=clone(first);q.data.code=code;const v=absent(q);v.entities=[{type:'unit',id:q.data.id,org_id:org,exists:true,data:{id:q.data.id,code,active:true,decimal_places:6}}];const {res}=await run(q,{response:v});expect(res.statusCode).toBe(200);expect(JSON.parse(res.text).request.status).toBe('not_found_as_of');expect(JSON.parse(res.text).can_dispatch).toBe(false);});
 for(const mutate of [v=>v.request.receipt={},v=>v.request.payload_match=true,v=>v.request.sources=['operations_requests'],v=>v.request.received_at=at,v=>v.request.reason='missing'])it('invalid absence fails closed',async()=>{const v=absent(first);mutate(v);const {res}=await run(first,{response:v});expect(res.statusCode).toBe(503);});
 for(const warning of ['audit_event_identity_contradiction','audit_event_invalid_after_data','audit_event_after_data_contradiction','audit_event_before_data_contradiction','audit_event_transition_contradiction','audit_event_malformed'])it(`material contradiction ${warning}`,async()=>{const v=fullResponse(first);v.warnings=[warning];expect((await run(first,{response:v})).res.statusCode).toBe(503);});
 it('missing audit event is not a contradiction',async()=>{const v=fullResponse(first);v.warnings=['audit_event_missing'];expect((await run(first,{response:v})).res.statusCode).toBe(200);});
 for(const table of ['organizations','memberships','org_members'])it(`revocation ${table}`,async()=>{const db=identityDb();db.rows[table]={data:table==='organizations'?null:[]};const {res,fetchMock}=await run(first,{db});expect(res.statusCode).toBe(403);expect(fetchMock).not.toHaveBeenCalled();});
 it('cross organization membership forbidden',async()=>{const db=identityDb();db.rows.memberships.data[0].org_id=other;const {res,fetchMock}=await run(first,{db});expect(res.statusCode).toBe(403);expect(fetchMock).not.toHaveBeenCalled();});
 for(const runtime of [false,true])it(`tracker manager action rejected runtime=${runtime}`,async()=>{const {res,fetchMock}=await run(first,{db:identityDb({role:'tracker',runtime})});expect(res.statusCode).toBe(403);expect(fetchMock).not.toHaveBeenCalled();});
 it('tracker execution remains independent',async()=>{const q=cases.find(x=>x.request.action==='start').request;expect((await run(q,{db:identityDb({role:'tracker'})})).res.statusCode).toBe(200);});
 it('body actor/runtime cannot override context',async()=>{const q={...first,actor_id:other,runtime:true};const {res,fetchMock}=await run(q);expect(res.statusCode).toBe(400);expect(fetchMock).not.toHaveBeenCalled();});
 for(const [code,status] of [['42501',403],['22023',422],['08006',503],['57014',503],['PGRST202',503],['XX000',500]])it(`RPC code ${code}`,async()=>{const {res}=await run(first,{fetchResponse:new Response(JSON.stringify({code,message:'SELECT secret',details:'private',hint:'stack'}),{status:400,headers:{'content-type':'application/json'}})});expect(res.statusCode).toBe(status);expect(res.text).not.toMatch(/SELECT|private|stack/);});
 for(const status of [401,403,404,429,500,502,503,504])it(`upstream HTTP ${status}`,async()=>{const {res}=await run(first,{fetchResponse:new Response('{"message":"secret"}',{status,headers:{'content-type':'application/json'}})});expect(res.statusCode).toBe(status===403?403:status===500?500:503);expect(res.text).not.toContain('secret');});
 it('identity unexpected failure safe',async()=>{const db=identityDb();db.auth.getUser=()=>{throw Error('SQL credentials secret');};const {res,fetchMock}=await run(first,{db});expect(res.statusCode).toBe(500);expect(res.text).toBe('{"error":"request_failed"}');expect(fetchMock).not.toHaveBeenCalled();});
 it('identity dependency unavailable preserved',async()=>{const db=identityDb();db.rows.memberships={error:{code:'08006',message:'secret'}};expect((await run(first,{db})).res.statusCode).toBe(503);});
 it('read-only capability has no rpc/storage/writers',()=>{const r=reconciliationIdentityReader(identityDb());expect(r.rpc).toBeUndefined();expect(r.storage).toBeUndefined();expect(r.from('memberships').insert).toBeUndefined();expect(()=>r.from('operations_requests')).toThrow();});
 it('keeps numeric lexemes and response bytes',async()=>{const q=cases.find(x=>x.request.action==='save_order').request;const raw=JSON.stringify(q).replace('"target_quantity":10','"target_quantity":90071992547409.123456');const output=JSON.stringify(fullResponse(q)).replace('"target_quantity":10','"target_quantity":90071992547409.123456');const {res,calls}=await run(q,{raw,fetchResponse:new Response(output,{headers:{'content-type':'application/json'}})});expect(res.statusCode,res.text).toBe(200);expect(res.text).toBe(output);expect(calls.find(c=>c.url).options.body).toContain('90071992547409.123456');});
 for(const a of [...new Set(cases.map(c=>c.request.action))]){
  const q=cases.find(c=>c.request.action===a).request;
  it(`receipt identity and version coherence ${a}`,async()=>{
   const v=fullResponse(q),r=v.request.receipt;
   if(['configure','create_unit','save_order','set_participant','publish','cancel','archive'].includes(a))r.id=other;
   else if(['save_crew','set_crew_member'].includes(a))r.crew_version=77;
   else if(a==='bind_participant_crew')r.order_id=other;
   else if(a==='attach_photo')r.photo.actor_id=other;
   else r.session.work_order_id=other;
   expect((await run(q,{response:v})).res.statusCode).toBe(503);
  });
  it(`missing required original row field ${a}`,async()=>{
   const v=fullResponse(q),r=v.request.receipt;
   const row=r.photo??r.session??r.data?.order??r.data;
   if(row)delete row.org_id;else delete r.order_version;
   expect((await run(q,{response:v})).res.statusCode).toBe(503);
  });
 }
 for(const family of ['C','W','E','D','P'])it(`payload mismatch stays evidence only ${family}`,async()=>{
  const q=cases.find(c=>c.family===family).request,v=fullResponse(q);v.request.status='payload_mismatch';v.request.receipt=null;v.request.reason='request_hash_mismatch';v.request.payload_match=false;
  if(family==='D')v.request.temporal_evidence={status:'unknown',source:null,captured_at:null,received_at:null,clock_verified:false};
  if(family==='P'){v.request.temporal_evidence={status:'unknown',source:null,attached_at:null,received_at:null,clock_verified:false};v.photo_evidence.state='metadata_without_valid_receipt';v.photo_evidence.receipt='not_verified';v.photo_evidence.request_hash_match=false;}
  const {res}=await run(q,{response:v});expect(res.statusCode,res.text).toBe(200);expect(JSON.parse(res.text).request.status).toBe('payload_mismatch');expect(JSON.parse(res.text).can_dispatch).toBe(false);
 });
 it('incomplete receipt never upgraded',async()=>{const v=fullResponse(first);Object.assign(v.request,{status:'evidence_incomplete',reason:'invalid_receipt',receipt:null});const {res}=await run(first,{response:v});expect(res.statusCode).toBe(200);expect(JSON.parse(res.text).request.status).toBe('evidence_incomplete');});
 for(const state of ['absent','orphan','unavailable','not_authorized','metadata'])it(`photo independent evidence ${state}`,async()=>{
  const q=cases.find(c=>c.family==='P').request,v=fullResponse(q),p=v.photo_evidence;
  Object.assign(v.request,{status:'not_found_as_of',reason:null,payload_match:null,receipt:null,received_at:null,sources:[],temporal_evidence:{status:'unknown',source:null,attached_at:null,received_at:null,clock_verified:false}});
  Object.assign(p,{state:state==='orphan'?'orphan_object':state==='metadata'?'metadata_without_valid_receipt':['unavailable','not_authorized'].includes(state)?'unverifiable':'no_evidence',receipt:'absent',metadata:state==='metadata'?'present':'absent',metadata_identity_and_hash_match:state==='metadata'?true:null,request_hash_match:null});
  Object.assign(p.storage,{status:['unavailable','not_authorized'].includes(state)?state:state==='orphan'?'present':'absent',object_present:['unavailable','not_authorized'].includes(state)?null:state==='orphan'});
  const {res}=await run(q,{response:v});expect(res.statusCode,res.text).toBe(200);expect(JSON.parse(res.text).request.status).toBe('not_found_as_of');
 });
 for(const field of ['storage_path','sha256','progress_id','byte_size','mime_type','location'])it(`photo mismatch ${field}`,async()=>{const q=cases.find(c=>c.family==='P').request,v=fullResponse(q),p=v.request.receipt.photo;p[field]=field==='byte_size'?2097153:field==='location'?{forged:true}:field==='progress_id'?other:field==='mime_type'?'image/gif':'secret/wrong';expect((await run(q,{response:v})).res.statusCode).toBe(503);});
 for(const field of ['status','source','captured_at','received_at','clock_verified'])it(`double capture evidence ${field}`,async()=>{const q=cases.find(c=>c.family==='D').request,v=fullResponse(q),t=v.request.temporal_evidence;t[field]=field==='clock_verified'?true:field==='captured_at'||field==='received_at'?'2000-01-01T00:00:00.123457Z':'invalid';expect((await run(q,{response:v})).res.statusCode).toBe(503);});
 it('capture is interpreted historically, not by current clock',async()=>{const q=clone(cases.find(c=>c.family==='D').request);q.data.captured_at='01/02/2001 PST';const v=fullResponse(q);const {res,calls}=await run(q,{response:v});expect(res.statusCode,res.text).toBe(200);expect(calls.find(c=>c.url).options.body).toContain('01/02/2001 PST');});
 for(const type of ['entity','prerequisite','scope','temporal','photo'])it(`nested diagnostics never reflected ${type}`,async()=>{
  const q=type==='photo'?cases.find(c=>c.family==='P').request:first,v=fullResponse(q);
  if(type==='entity')v.entities[0].detail='secret';if(type==='scope')v.scope.detail='secret';if(type==='temporal')v.request.temporal_evidence.detail='secret';if(type==='photo')v.photo_evidence.storage.detail='secret';if(type==='prerequisite')v.prerequisites=[{condition:'remaining_write_admission',status:'unknown',detail:'secret'}];
  const {res}=await run(q,{response:v});expect(res.statusCode).toBe(503);expect(res.text).not.toContain('secret');
 });
 it('current version is separate from receipt version',async()=>{const q=cases.find(c=>c.request.action==='publish').request,v=fullResponse(q);v.entities[0]={type:'order',id:q.data.id,org_id:org,exists:true,data:{id:q.data.id,status:'completed',version:888,unit_id:reference,activity_id:reference,geofence_id:null,planning_item_id:null}};v.prerequisites=[{condition:'expected_version',expected:q.data.expected_version,actual:888,status:'unsatisfied'},{condition:'remaining_write_admission',status:'unknown'}];const {res}=await run(q,{response:v});expect(res.statusCode,res.text).toBe(200);expect(JSON.parse(res.text).request.receipt.data.version).toBe(q.data.expected_version+1);});
 for(const condition of ['expected_version','reference','remaining_write_admission'])it(`bad prerequisite ${condition}`,async()=>{const v=fullResponse(first);v.prerequisites=[condition==='expected_version'?{condition,expected:1,actual:2,status:'satisfied'}:condition==='reference'?{condition,resource:'unit',id, status:'satisfied',evidence:{type:'unit',id,org_id:org,exists:false,data:null}}:{condition,status:'satisfied'}];expect((await run(first,{response:v})).res.statusCode).toBe(503);});
 it('prerequisite evidence cannot cross organization',async()=>{const v=fullResponse(first);v.prerequisites=[{condition:'reference',resource:'unit',id,status:'unsatisfied',evidence:{type:'unit',id,org_id:other,exists:false,data:null}}];expect((await run(first,{response:v})).res.statusCode).toBe(503);});
 it('valid JSON UTF8 byte length, escapes and whitespace survive',async()=>{const q=clone(first);q.data.label='Prueba ñ';const raw=JSON.stringify(q).replace('Prueba ñ','Prueba \\u00f1').replace('"data":','"data":  ');const {res,calls}=await run(q,{raw,headers:{'content-length':String(Buffer.byteLength(raw))}});expect(res.statusCode).toBe(200);expect(calls.find(c=>c.url).options.body).toContain('Prueba \\u00f1');});
 it('late identity completion never dispatches after timeout',async()=>{let resolve;const db=identityDb();db.auth.getUser=()=>new Promise(r=>{resolve=r;});const out=await run(first,{db,identityTimeout:5});resolve({data:{user:{id:user}}});await new Promise(r=>setTimeout(r,10));expect(out.res.statusCode).toBe(503);expect(out.res.end).toHaveBeenCalledTimes(1);expect(out.fetchMock).not.toHaveBeenCalled();});
 it('aborted request never dispatches',async()=>{const reader=new Readable({read(){this.emit('aborted');}});const {res,fetchMock}=await run(first,{reader});expect(res.statusCode).toBe(400);expect(fetchMock).not.toHaveBeenCalled();});
 it('late stream error is consumed after timeout',async()=>{const reader=new Readable({read(){}});const {res,fetchMock}=await run(first,{reader,timeout:5});reader.emit('error',Error('private'));expect(res.end).toHaveBeenCalledTimes(1);expect(fetchMock).not.toHaveBeenCalled();});
 it('body can arrive in chunks without changing data',async()=>{const raw=JSON.stringify(first),reader=Readable.from([...Buffer.from(raw)].map(b=>Buffer.from([b])));const {res}=await run(first,{reader});expect(res.statusCode).toBe(200);});
 it('read route sources import no writer or photo helper',()=>{for(const file of ['server/operations/reconciliationApi.js','server/operations/reconciliationResponse.js','server/operations/reconciliationJsonTransport.js']){const text=readFileSync(file,'utf8');expect(text).not.toMatch(/from ['"].*(?:photos|operations\/index|storage)/);expect(text).not.toMatch(/\.rpc\s*\(|\.storage\s*\.|\.insert\s*\(|\.update\s*\(|\.delete\s*\(|\.upsert\s*\(/);}});

 it('historical UUID syntax compares typed identity without rewriting data',async()=>{const q=clone(first);q.org_id='{'+org.toUpperCase()+'}';q.operation_id=q.operation_id.replaceAll('-','').toUpperCase();q.data.id='{'+q.data.id.toUpperCase()+'}';const v=fullResponse(first);const {res,calls}=await run(q,{response:v});expect(res.statusCode,res.text).toBe(200);expect(calls.find(c=>c.url).options.body).toContain(q.data.id);});
 it('foreign canonical role never grants authorization',async()=>{const db=identityDb();db.rows.org_members.data[0].user_id=other;const {res,fetchMock}=await run(first,{db});expect(res.statusCode).toBe(403);expect(fetchMock).not.toHaveBeenCalled();});
 it('multiple memberships retain canonical administrative role',async()=>{const db=identityDb();db.rows.memberships.data.push({org_id:org,user_id:user,role:'tracker',revoked_at:null});expect((await run(first,{db})).res.statusCode).toBe(200);});
 it('runtime cannot acquire canonical owner privileges',async()=>{const {res,fetchMock}=await run(first,{db:identityDb({runtime:true,role:'owner'})});expect(res.statusCode).toBe(403);expect(fetchMock).not.toHaveBeenCalled();});
 it('expired runtime is 401, not evidence absence',async()=>{const db=identityDb({runtime:true,role:'tracker'});db.rows.tracker_runtime_sessions.data.expires_at='2000-01-01T00:00:00Z';const {res,fetchMock}=await run(first,{db});expect(res.statusCode).toBe(401);expect(fetchMock).not.toHaveBeenCalled();});
 it('revoked runtime cannot use another organization',async()=>{const db=identityDb({runtime:true,role:'tracker'});db.rows.tracker_runtime_sessions.data.org_id=other;const {res,fetchMock}=await run(first,{db});expect(res.statusCode).toBe(403);expect(fetchMock).not.toHaveBeenCalled();});
 it('runtime execution has verified runtime assertions only',async()=>{const q=cases.find(c=>c.request.action==='start').request;const {res,calls}=await run(q,{db:identityDb({runtime:true,role:'tracker'})});expect(res.statusCode,res.text).toBe(200);const body=JSON.parse(calls.find(c=>c.url).options.body);expect(body.p_actor).toBe(user);expect(body.p_runtime).toBe(true);});
 for(const status of [400,500])it(`unexpected database error remains 500 for HTTP ${status}`,async()=>{const {res}=await run(first,{fetchResponse:new Response('{"code":"XX000","message":"secret","hint":"private"}',{status,headers:{'content-type':'application/json'}})});expect(res.statusCode).toBe(500);expect(res.text).toBe('{"error":"request_failed"}');});
 it('unknown allowed-looking message does not determine error status',async()=>{const {res}=await run(first,{fetchResponse:new Response('{"code":"XX000","message":"forbidden"}',{status:500,headers:{'content-type':'application/json'}})});expect(res.statusCode).toBe(500);});
 it('missing service key fails before identity and RPC',async()=>{const {res,fetchMock,makeDb}=await run(first,{env:{...previewEnv,SUPABASE_SERVICE_ROLE_KEY:''}});expect(res.statusCode).toBe(503);expect(fetchMock).not.toHaveBeenCalled();expect(makeDb).not.toHaveBeenCalled();});
 it('malformed response JSON does not become not_found',async()=>{const {res}=await run(first,{fetchResponse:new Response('not json',{headers:{'content-type':'application/json'}})});expect(res.statusCode).toBe(503);expect(res.text).not.toMatch(/not_found_as_of|confirmed/);});
 it('bigint version above JS safe integer remains exact',async()=>{const q=cases.find(c=>c.request.action==='publish').request;const raw=JSON.stringify(q).replace('"expected_version":7','"expected_version":9007199254740993');const output=JSON.stringify(fullResponse(q)).replace('"version":8','"version":9007199254740994');const {res,calls}=await run(q,{raw,fetchResponse:new Response(output,{headers:{'content-type':'application/json'}})});expect(res.statusCode,res.text).toBe(200);expect(res.text).toBe(output);expect(calls.find(c=>c.url).options.body).toContain('9007199254740993');});
 it('numeric string in a receipt is not a numeric confirmation',async()=>{const v=fullResponse(first);v.request.receipt.data.decimal_places='6';expect((await run(first,{response:v})).res.statusCode).toBe(503);});
 it('microsecond offset timestamps compare without current timezone',async()=>{const q=cases.find(c=>c.family==='D').request,v=fullResponse(q);v.request.temporal_evidence.captured_at='1999-12-31T19:00:00.123456-05:00';expect((await run(q,{response:v})).res.statusCode).toBe(200);});
 it('unknown top-level response fields are rejected, not reflected',async()=>{const v=fullResponse(first);v.secret='sensitive';const {res}=await run(first,{response:v});expect(res.statusCode).toBe(503);expect(res.text).not.toContain('sensitive');});

});
