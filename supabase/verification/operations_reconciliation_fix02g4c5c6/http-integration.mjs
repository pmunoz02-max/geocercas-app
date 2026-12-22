import http from 'node:http';
import {once} from 'node:events';
import {Duplex} from 'node:stream';
import {spawn,spawnSync} from 'node:child_process';
import {readFileSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {performance} from 'node:perf_hooks';
import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import {createClient} from '@supabase/supabase-js';
import {createOperationsReconciliationHandler} from '../../../server/operations/reconciliationApi.js';
import {parseHistoricalJson,historicalJsonValue,historicalJsonFragment,historicalNumberText} from '../../../server/operations/historicalJson.js';
const OUT=fileURLToPath(new URL('.',import.meta.url)),fixtures=JSON.parse(readFileSync(OUT+'wire-fixtures.json','utf8'));
const PG=process.env.C6_PG_CONTAINER,port=Number(process.env.C6_REST_PORT),secret=process.env.C6_JWT_SECRET;
if(!/^geofield-c6-[a-f0-9]{8}-pg$/.test(PG)||!Number.isInteger(port)||port<1||port>65535||!secret?.startsWith('only-local-'))throw Error('local_lab_required');
const PREVIEW='https://mujwsfhkocsuuahlrssn.supabase.co';
const org='10000000-0000-4000-8000-000000000001',org2='10000000-0000-4000-8000-000000000002',owner='00000000-0000-4000-8000-000000000001',worker='00000000-0000-4000-8000-000000000002',foreign='00000000-0000-4000-8000-000000000003',second='00000000-0000-4000-8000-000000000004';
const lit=v=>"'"+String(v).replaceAll("'","''")+"'";
function sql(q,{error=false}={}){const p=spawnSync('docker',['exec','-i',PG,'psql','-X','-qAt','-U','postgres','-v','ON_ERROR_STOP=1','-v','VERBOSITY=verbose'],{input:q,encoding:'utf8',timeout:30000});if(!error&&p.status)throw Error(p.stderr);return error?p:p.stdout.trim();}
function fingerprint(){return sql(`SELECT coalesce(jsonb_object_agg(n,d),'{}') FROM (SELECT c.relname AS n,query_to_xml(format('SELECT md5(coalesce(jsonb_agg(to_jsonb(t) ORDER BY to_jsonb(t)::text),''[]''::jsonb)::text) AS hash FROM %I.%I t',n.nspname,c.relname),false,true,'')::text AS d FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE c.relkind='r' AND n.nspname IN ('public','storage','auth')) f;`);}
// No Docker port is published: an exec/nc byte tunnel reaches real internal TCP.
// Node's native HTTP parser handles all PostgREST framing. No RPC response is simulated.
class InternalSocket extends Duplex{
 constructor(){super();this.child=spawn('docker',['exec','-i',PG,'nc','c6-rest','3000'],{stdio:['pipe','pipe','pipe']});this.child.stdout.on('data',c=>{if(!this.push(c))this.child.stdout.pause();});this.child.stdout.on('end',()=>this.push(null));this.child.on('error',e=>this.destroy(e));this.child.on('exit',code=>{if(code)this.destroy(Error('local_tunnel_closed'));});this.child.stderr.resume();this.child.stdin.on('error',()=>{});}
 _read(){this.child.stdout.resume();}_write(chunk,encoding,cb){this.child.stdin.write(chunk,encoding,cb);}_final(cb){this.child.stdin.end(cb);}_destroy(error,cb){this.child.kill();cb(error);}
 setTimeout(ms,cb){if(cb)this.on('timeout',cb);return this;}setNoDelay(){return this;}setKeepAlive(){return this;}
}
function restHttp(path,{method='GET',headers={},body}={}){return new Promise((resolve,reject)=>{const agent=new http.Agent({keepAlive:false});agent.createConnection=()=>new InternalSocket();const req=http.request({host:'c6-rest',port:3000,path,method,headers:{...headers,connection:'close'},agent},res=>{const parts=[];res.on('data',c=>parts.push(c));res.on('end',()=>{const data=Buffer.concat(parts);resolve({status:res.statusCode,headers:new Headers(res.headers),text:async()=>data.toString('utf8')});});res.on('error',reject);});req.on('error',reject);req.end(body);});}

const originalFetch=globalThis.fetch;
let blockedRemote=0,storageCalls=0,writeCalls=0,mode='normal',gatewayURL,apiURL,requestLog=[],rawErrors=[],checks=[],resources=[],unhandled=[],uncaught=[];
process.on('unhandledRejection',e=>unhandled.push(String(e)));process.on('uncaughtException',e=>uncaught.push(String(e)));
// Process-wide outbound guard: no external DNS or socket through fetch, even accidentally.
globalThis.fetch=(input,options)=>{const u=new URL(typeof input==='string'?input:input.url);if(u.hostname!=='127.0.0.1'||![String(port),new URL(gatewayURL||'http://127.0.0.1:1').port,new URL(apiURL||'http://127.0.0.1:1').port].includes(u.port)){blockedRemote++;throw Error('remote_network_forbidden');}const headers=new Headers(options?.headers);headers.set('connection','close');return originalFetch(input,{...options,headers});};
const service=jwt.sign({role:'service_role'},secret,{algorithm:'HS256',expiresIn:'1h'});
const token=(actor,extra={})=>jwt.sign({sub:actor,role:'authenticated',aud:'authenticated',...extra},secret,{algorithm:'HS256',expiresIn:'1h'});
const tokens=new Map([owner,worker,foreign,second].map(a=>[a,token(a)]));
function record(name,passed,evidence={}){checks.push({name,passed:!!passed,evidence});console.log((passed?'PASS ':'FAIL ')+name);}
async function body(req){const parts=[];for await(const c of req)parts.push(c);return Buffer.concat(parts);}
async function listen(server){server.listen(0,'127.0.0.1');await once(server,'listening');return 'http://127.0.0.1:'+server.address().port;}
const gateway=http.createServer(async(req,res)=>{
 try{
  const path=req.url;requestLog.push({method:req.method,path});
  if(path.startsWith('/storage/')){storageCalls++;res.writeHead(403).end();return;}
  if(path==='/auth/v1/user'){
   if(mode==='auth_unavailable'){res.writeHead(503,{'content-type':'application/json'}).end('{"code":"unexpected_failure","message":"C6_SECRET_AUTH"}');return;}
   if(mode==='auth_unexpected'){res.writeHead(400,{'content-type':'application/json'}).end('{"code":"unknown_error","message":"C6_SECRET_AUTH_INTERNAL"}');return;}
   try{const claim=jwt.verify(req.headers.authorization?.replace(/^Bearer /i,''),secret,{algorithms:['HS256'],audience:'authenticated'});res.writeHead(200,{'content-type':'application/json'}).end(JSON.stringify({id:claim.sub,aud:'authenticated',role:'authenticated',email:'synthetic@invalid.test'}));}
   catch{res.writeHead(401,{'content-type':'application/json'}).end('{"code":"bad_jwt","message":"C6_SECRET_INVALID_TOKEN"}');}return;
  }
  const isRPC=path==='/rest/v1/rpc/read_operations_reconciliation';
  const isIdentity=req.method==='GET'&&/^\/rest\/v1\/(organizations|memberships|org_members|tracker_runtime_sessions)\?/.test(path);
  if(!(isRPC&&req.method==='POST')&&!isIdentity){writeCalls++;res.writeHead(403).end('C6_DENIED');return;}
  if(mode==='membership_unavailable'&&path.startsWith('/rest/v1/memberships')){res.writeHead(503,{'content-type':'application/json'}).end('{"code":"08006","message":"C6_SECRET_MEMBERSHIP"}');return;}
  if(isRPC&&mode==='stall'){setTimeout(()=>{if(!res.destroyed)res.end('late');},1300).unref();return;}
  if(isRPC&&mode==='disconnect'){res.destroy();return;}
  const raw=req.method==='POST'?await body(req):undefined;
  const upstream=await restHttp(path.replace(/^\/rest\/v1/,''),{method:req.method,headers:{authorization:'Bearer '+service,'content-type':'application/json',accept:req.headers.accept||'application/json'},body:raw,redirect:'error'});
  let text=await upstream.text(),status=upstream.status;
  if(status>=400)rawErrors.push({path,status,text});
  if(isRPC&&mode==='bad_json')text='C6_SECRET_NOT_JSON';
  if(isRPC&&mode==='bad_scope'){const v=JSON.parse(text);v.scope.actor_id=foreign;text=JSON.stringify(v);}
  if(isRPC&&mode==='bad_receipt'){const v=JSON.parse(text);v.request.receipt={ok:true};text=JSON.stringify(v);}
  if(isRPC&&mode==='bad_absence'){const v=JSON.parse(text);v.request={status:'not_found_as_of',reason:null,payload_match:true,receipt:null,received_at:null,sources:[],temporal_evidence:{status:'not_applicable'}};text=JSON.stringify(v);}
  if(isRPC&&mode==='oversize_response')text=' '.repeat(262145);
  res.writeHead(status,{'content-type':upstream.headers.get('content-type')||'application/json'}).end(text);
 }catch{if(!res.headersSent&&!res.destroyed)res.writeHead(503,{'content-type':'application/json'}).end('{"error":"C6_SECRET_GATEWAY"}');}
});
const adapter=(input,options)=>{if(String(input)!==PREVIEW+'/rest/v1/rpc/read_operations_reconciliation'){blockedRemote++;throw Error('unexpected_rpc_target');}if(mode==='throw_async')return Promise.reject(new Error('C6_SECRET_ASYNC_SQL_STACK'));return globalThis.fetch(gatewayURL+'/rest/v1/rpc/read_operations_reconciliation',options);};
let db;
const api=http.createServer((req,res)=>{
 if(req.url?.split('?')[0]!=='/api/operations-reconciliation'){res.writeHead(404).end();return;}
 const handler=createOperationsReconciliationHandler({env:{VERCEL_ENV:'preview',SUPABASE_URL:PREVIEW,SUPABASE_SERVICE_ROLE_KEY:service},makeDb:()=>db,fetchImpl:adapter,identityTimeoutMs:10000,transportTimeoutMs:mode==='stall'?100:10000,readTimeoutMs:150});
 // Same async boundary as the production handler; no mock request/response objects.
 void handler(req,res).catch(()=>{if(!res.headersSent&&!res.writableEnded)res.writeHead(500,{'content-type':'application/json'}).end('{"error":"request_failed"}');});
});
function wire(c,changes={}){return '{"org_id":'+JSON.stringify(changes.org??c.org)+',"operation_id":'+JSON.stringify(changes.operation??c.operation)+',"action":'+JSON.stringify(changes.action??c.action)+',"data":'+(changes.data_raw??c.data_raw)+'}';}
async function send(c,{raw,actor=c.actor,authorization,method='POST',headers={},...changes}={}){
 const before=fingerprint(),start=performance.now(),mem=process.memoryUsage().heapUsed,cpu=process.cpuUsage(),rpcBefore=requestLog.filter(x=>x.path.includes('/rpc/')).length;
 const response=await globalThis.fetch(apiURL+'/api/operations-reconciliation',{method,headers:{authorization:authorization??('Bearer '+tokens.get(actor)),'content-type':'application/json',...headers},body:['GET','HEAD'].includes(method)?undefined:(raw??wire(c,changes)),redirect:'error'});
 const text=await response.text();const after=fingerprint();
 const metrics={ms:performance.now()-start,heap_delta:process.memoryUsage().heapUsed-mem,cpu_us:process.cpuUsage(cpu).user};resources.push(metrics);
 const result={status:response.status,text,rpcCalls:requestLog.filter(x=>x.path.includes('/rpc/')).length-rpcBefore,unchanged:before===after,headers:Object.fromEntries(response.headers),metrics};
 record('zero row changes '+checks.length,result.unchanged);
 if(response.status!==200){record('safe public error '+checks.length,!/C6_SECRET|CONTEXT|PL\/pgSQL|read_operations_reconciliation|operations_requests|stack|sqlstate|details|hint/i.test(text));record('failure is never evidence '+checks.length,!/confirmed|not_found_as_of/.test(text));}
 return result;
}
async function expectStatus(name,c,status,options={}){const r=await send(c,options);record(name,r.status===status,{status:r.status,text:r.text.slice(0,140),rpcCalls:r.rpcCalls});return r;}
function rpcArgs(c,changes={}){return JSON.stringify({p_org:c.org,p_actor:c.actor,p_runtime:false,p_operation:c.operation,p_action:c.action,...changes}).replace(/}$/,',"p_data":'+c.data_raw+'}');}
async function privileged(c,changes={}){const r=await globalThis.fetch(gatewayURL+'/rest/v1/rpc/read_operations_reconciliation',{method:'POST',headers:{'content-type':'application/json'},body:rpcArgs(c,changes)});return {status:r.status,text:await r.text()};}
let exit=1;
try{
 gatewayURL=await listen(gateway);apiURL=await listen(api);
 db=createClient(gatewayURL,service,{auth:{autoRefreshToken:false,persistSession:false,detectSessionInUrl:false},global:{fetch:globalThis.fetch}});
 for(let i=0;i<50;i++){try{const r=await restHttp('/');if(r.status===200)break;}catch{}await new Promise(r=>setTimeout(r,100));}
 const baseline=fingerprint();
 for(const [i,c] of fixtures.entries()){
  const r=await send(c);let parsed;try{parsed=historicalJsonValue(parseHistoricalJson(r.text));}catch{}
  record(`HTTP contract ${i} ${c.family}/${c.action}`,r.status===200&&parsed?.request?.status==='confirmed'&&parsed.can_dispatch===false,{status:r.status,text:r.status===200?undefined:r.text});
  if(r.status===200){const observed=historicalJsonValue(parseHistoricalJson(r.text)),data=c.data_raw.replaceAll("'","''"),a=lit(c.action),op=lit(c.operation);
   const expression=c.family==='P'?`jsonb_build_object('scope','photo','data','${data}'::jsonb)`:c.family==='W'?`jsonb_build_object('scope','crew','action',${a},'data','${data}'::jsonb)`:c.family==='E'?`jsonb_build_object('scope','execution','action',${a},'data','${data}'::jsonb)`:`jsonb_build_object('action',${a},'data','${data}'::jsonb)`;
   const witness=sql(`SELECT request_hash=encode(extensions.digest((${expression})::text,'sha256'),'hex') FROM public.${c.family==='D'?'work_device_events':'operations_requests'} WHERE org_id=${lit(c.org)} AND ${c.family==='D'?'actor_id':'actor_id'}=${lit(c.actor)} AND operation_id=${op};`);
   record(`actual persisted ${c.family} hash ${i}`,witness==='t');
   if(c.family==='D'){const core=sql(`SELECT request_hash=encode(extensions.digest(jsonb_build_object('scope','execution','action',${a},'data','${data}'::jsonb-'captured_at')::text,'sha256'),'hex') FROM operations_requests WHERE operation_id=${op};`);record('D also preserves E base hash '+i,core==='t');}
  }
 }
 record('all 17 actions requested',new Set(fixtures.map(x=>x.action)).size===17);record('five hash families exercised',new Set(fixtures.map(x=>x.family)).size===5);
 record('complete positive sweep does not write',fingerprint()===baseline);
 const core=fixtures.find(c=>c.action==='create_unit'),device=fixtures.find(c=>c.family==='D'),execution=fixtures.find(c=>c.action==='start'),photo=fixtures.find(c=>c.family==='P');
 for(const lexeme of ['9007199254740993','99999999999999.999999','90071992547409.123456']){
  const c=fixtures.find(x=>x.data_raw.includes(lexeme));const r=await send(c);record('numeric end to end '+lexeme,r.status===200&&r.text.includes(lexeme));
 }
 const big=fixtures.find(x=>x.action==='publish'&&x.data_raw.includes('9007199254740993'));
 if(big){const r=await send(big);record('bigint version exact through actual HTTP/PostgREST/SQL',r.status===200&&r.text.includes('9007199254740994'));}
 for(const c of fixtures.filter(x=>x.data_raw.includes('6.000000')||x.data_raw.includes('0.000000e+2')||x.data_raw.includes('2.000000')&&x.family==='D')){
  const exact=await send(c);record('numeric spelling matches original hash '+c.family,exact.status===200);
  const changed=c.data_raw.replace('6.000000','6').replace('0.000000e+2','0').replace('2.000000','2');const r=await send(c,{data_raw:changed});record('scale change cannot silently confirm '+c.family,r.status===200&&historicalJsonValue(parseHistoricalJson(r.text)).request.status==='payload_mismatch');
 }
 for(const [name,changes] of [['external org',{org:'C6_SECRET_BAD_UUID'}],['external operation',{operation:'C6_SECRET_BAD_UUID'}],['internal unit',{data_raw:core.data_raw.replace(JSON.parse(core.data_raw).id,'C6_SECRET_BAD_UUID')}],['internal session',{data_raw:execution.data_raw.replace(JSON.parse(execution.data_raw).work_order_id,'C6_SECRET_BAD_UUID')}]]){const r=await expectStatus('reject invalid UUID '+name,name.startsWith('internal session')?execution:core,400,changes);record('invalid UUID never reaches RPC '+name,r.rpcCalls===0);}
 // Exact second original ADV-08 failure at the privileged protocol; the public endpoint blocks it before invocation.
 const typed=await privileged(core,{p_org:'C6_SECRET_TYPED_UUID'});record('privileged typed UUID protocol still exposes original value',typed.status>=400&&typed.text.includes('C6_SECRET_TYPED_UUID'),{status:typed.status});
 const publicTyped=await expectStatus('typed UUID cannot cross public HTTP',core,400,{org:'C6_SECRET_TYPED_UUID'});record('public typed UUID contains no supplied value',!publicTyped.text.includes('C6_SECRET_TYPED_UUID')&&publicTyped.rpcCalls===0);
 const badDate=JSON.parse(device.data_raw);badDate.captured_at='C6_SECRET_NOT_A_TIMESTAMP';
 const dateCase={...device,operation:crypto.randomUUID(),data_raw:JSON.stringify(badDate)};
 const rawQuery=`SELECT public.read_operations_reconciliation(${lit(dateCase.org)},${lit(dateCase.actor)},false,${lit(dateCase.operation)},${lit(dateCase.action)},${lit(dateCase.data_raw)}::jsonb);`;
 const raw=sql(rawQuery,{error:true});record('privileged raw SQL context failure still reproduced',raw.status!==0&&/CONTEXT:/.test(raw.stderr)&&raw.stderr.includes('read_operations_reconciliation'));
 const rdate=await expectStatus('SQL date context cannot cross public HTTP',dateCase,422);record('date goes through real RPC, is not a fake validator success',rdate.rpcCalls===1);
 for(const val of ['2026-99-99T00:00:00Z','infinity','-infinity'])await expectStatus('invalid temporal '+val,{...dateCase,data_raw:JSON.stringify({...badDate,captured_at:val})},422);
 const pb=JSON.parse(photo.data_raw);pb.attached_at='C6_SECRET_PHOTO_DATE';await expectStatus('photo invalid date safely redacted',{...photo,operation:crypto.randomUUID(),data_raw:JSON.stringify(pb)},422);
 await expectStatus('missing token',core,401,{authorization:''});await expectStatus('invalid token',core,401,{authorization:'Bearer not-a-jwt'});await expectStatus('expired token',core,401,{authorization:'Bearer '+jwt.sign({sub:owner,aud:'authenticated',exp:1},secret)});
 await expectStatus('valid nonmember',core,403,{actor:foreign});await expectStatus('cross organization',core,403,{org:org2});await expectStatus('tracker cannot inspect core',core,403,{actor:worker});await expectStatus('manager cannot impersonate tracker execution',execution,403,{actor:owner});
 const revoked=[
  [`UPDATE memberships SET revoked_at=now() WHERE user_id=${lit(owner)}`,`UPDATE memberships SET revoked_at=NULL WHERE user_id=${lit(owner)}`,core,403],
  [`UPDATE org_members SET is_active=false WHERE user_id=${lit(owner)}`,`UPDATE org_members SET is_active=true WHERE user_id=${lit(owner)}`,core,403],
  [`UPDATE organizations SET suspended=true WHERE id=${lit(org)}`,`UPDATE organizations SET suspended=false WHERE id=${lit(org)}`,core,403],
  [`UPDATE personal SET vigente=false WHERE user_id=${lit(worker)}`,`UPDATE personal SET vigente=true WHERE user_id=${lit(worker)}`,execution,403],
 ];
 for(const [setup,restore,c,status] of revoked){sql(setup);try{await expectStatus('revocation '+setup.split(' ')[1],c,status);}finally{sql(restore);}}
 await expectStatus('real persisted runtime allowed',execution,200,{authorization:'Bearer '+process.env.C6_RUNTIME});
 sql('UPDATE tracker_runtime_sessions SET revoked_at=now()');try{await expectStatus('runtime revocation',execution,401,{authorization:'Bearer '+process.env.C6_RUNTIME});}finally{sql('UPDATE tracker_runtime_sessions SET revoked_at=NULL');}
 for(const [m,status] of [['auth_unavailable',503],['membership_unavailable',503],['auth_unexpected',500],['disconnect',503],['stall',503],['throw_async',503],['bad_json',503],['bad_scope',503],['bad_receipt',503],['bad_absence',503],['oversize_response',503]]){mode=m;try{await expectStatus('real HTTP fault '+m,core,status);}finally{mode='normal';}}
 // SQL faults inside the unchanged reader are injected only into the disposable helper, then restored exactly.
 const helper='public.operations_reconciliation_prerequisites(uuid,uuid,text,jsonb)',definition=sql('SELECT pg_get_functiondef('+lit(helper)+'::regprocedure)');
 for(const [code,status] of [['XX001',500],['42501',403],['57014',503]]){
  sql(`CREATE OR REPLACE FUNCTION public.operations_reconciliation_prerequisites(p_org uuid,p_actor uuid,p_action text,p_data jsonb) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path='' AS $fault$BEGIN RAISE EXCEPTION USING ERRCODE='${code}',MESSAGE='C6_SECRET_INTERNAL',DETAIL='C6_SECRET_DETAIL',HINT='C6_SECRET_HINT';END $fault$;`);
  try{await expectStatus('PostgreSQL SQLSTATE '+code,core,status);}finally{sql(definition);}
 }
 for(const code of ['kg','tm']){const d={...JSON.parse(core.data_raw),id:crypto.randomUUID(),code,label:code,symbol:code};const r=await send({...core,operation:crypto.randomUUID(),data_raw:JSON.stringify(d)});const v=r.status===200?historicalJsonValue(parseHistoricalJson(r.text)):{};record('real-equivalent '+code+' never UUID-confirms',r.status===200&&v.request.status==='not_found_as_of'&&v.request.receipt===null&&v.can_dispatch===false);}
 for(const [name,raw,status] of [['nodes','['+'0,'.repeat(65536)+'0]',413],['number-token','1'+'0'.repeat(200000),413],['oversize',' '.repeat(262145),413],['deep','['.repeat(66)+'0'+']'.repeat(66),413],['invalid UTF8',Buffer.from([0xff]),400],['duplicate','{"x":1,"x":2}',400],['malformed','{',400]])await expectStatus('HTTP limit '+name,core,status,{raw});
 await expectStatus('token byte limit',core,401,{authorization:'Bearer '+'x'.repeat(8192)});
 await expectStatus('unsupported MIME',core,415,{headers:{'content-type':'text/plain'}});await expectStatus('method denied',core,405,{method:'GET'});
 // A real slow incoming TCP stream, not a Readable mock.
 const slowBefore=fingerprint();const slow=await new Promise(resolve=>{const req=http.request(apiURL+'/api/operations-reconciliation',{method:'POST',headers:{authorization:'Bearer '+tokens.get(owner),'content-type':'application/json'}},res=>{let text='';res.on('data',c=>text+=c);res.on('end',()=>{req.destroy();resolve({status:res.statusCode,text});});});req.on('error',()=>{});req.write('{');});record('slow body is bounded and redacted',slow.status===400&&!/C6_SECRET/.test(slow.text)&&fingerprint()===slowBefore);
 record('no writer RPC or non-identity table network call',writeCalls===0);record('zero Storage API operations',storageCalls===0);record('no remote fetch attempted',blockedRemote===0);
 record('all RPC requests have exactly read-only target',requestLog.filter(x=>x.path.includes('/rpc/')).every(x=>x.path==='/rest/v1/rpc/read_operations_reconciliation'&&x.method==='POST'));
 record('no asynchronous unhandled failures',unhandled.length===0&&uncaught.length===0,{unhandled,uncaught});record('max HTTP duration bounded',resources.every(x=>x.ms<15000),{max_ms:Math.max(...resources.map(x=>x.ms))});
 const readonly=sql("SELECT rolconfig::text FROM pg_roles WHERE rolname='c6_authenticator'");record('PostgREST login forces read-only transactions',readonly.includes('default_transaction_read_only=on'));
 record('Node heap budget respected',process.memoryUsage().heapUsed<128*1024*1024,{heap_used:process.memoryUsage().heapUsed,max_rss_kib:process.resourceUsage().maxRSS});
 exit=checks.some(x=>!x.passed)?1:0;
}catch(error){record('HTTP lab completed without interruption',false,{message:String(error),stack:error?.stack});exit=1;console.error(error);
}finally{
 globalThis.fetch=originalFetch;
 api.closeAllConnections();gateway.closeAllConnections();await Promise.all([new Promise(r=>api.close(r)),new Promise(r=>gateway.close(r))]);
 const result={checks:checks.length,passed:checks.filter(x=>x.passed).length,failed:checks.filter(x=>!x.passed).length,details:checks,resources,network:{blocked_remote:blockedRemote,storage_calls:storageCalls,forbidden_calls:writeCalls},completed:!checks.some(x=>x.name==='HTTP lab completed without interruption'),auth:'local HTTP JWT authority fixture; real SDK + real PostgREST identity queries, not deployed GoTrue',rpc:'actual unchanged SQL read_operations_reconciliation through PostgREST',http_server:'Node IncomingMessage/ServerResponse, not a Vercel deployment'};
 writeFileSync(OUT+'http-results.json',JSON.stringify(result,null,2));writeFileSync(OUT+'request-log.json',JSON.stringify(requestLog,null,2));writeFileSync(OUT+'raw-local-errors.json',JSON.stringify(rawErrors,null,2));console.log(JSON.stringify({checks:result.checks,passed:result.passed,failed:result.failed}));
}
process.exitCode=exit;
