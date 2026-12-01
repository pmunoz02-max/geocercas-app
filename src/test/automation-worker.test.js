import {beforeEach,afterEach,it,expect,vi} from 'vitest';
import {Blob} from 'node:buffer';
import {createHash} from 'node:crypto';
import fs from 'node:fs';
import {workerId,renderArtifact,createArtifactWorker,validateArtifact,artifactBucket,artifactMime,verifiedDownload} from '../../server/automation/worker.js';
import {createAutomationWorkerHandler} from '../../server/automation/worker-api.js';
const original=JSON.parse(fs.readFileSync('src/test/fixtures/automation/artifact-source.json','utf8'));
const org=original.org_id,actor=original.user_id,job=original.job.job.id,operation='80000000-0000-4000-8000-000000000001',worker=workerId(operation,'worker');
const digest=b=>createHash('sha256').update(b).digest('hex');
let snapshot,lease,stored,manifest,trace,db,storage,identify,handler,failMode;
const res=()=>({setHeader:vi.fn(),status:vi.fn().mockReturnThis(),json:vi.fn(),send:vi.fn()});
const req=()=>({method:'POST',query:{},headers:{authorization:'Bearer verified','content-type':'application/json'},body:{org_id:org,job_id:job,operation_id:operation,action:'run'}});
const receipt=(args,e)=>({schema_version:1,kind:'automation_control_receipt',org_id:org,user_id:actor,operation_id:args.p_operation,action:args.p_command.action,artifact_execution_enabled:false,execution:structuredClone(e)});
beforeEach(()=>{
 snapshot=structuredClone(original);snapshot.lease.worker_id=worker;lease=structuredClone(snapshot.lease);stored=new Map();manifest=null;trace=[];failMode=null;
 storage={upload:vi.fn(async(path,bytes,options)=>{trace.push('upload');expect(options.upsert).toBe(false);if(failMode==='upload')return {error:{statusCode:'500'}};if(stored.has(path))return {error:{statusCode:'409'}};stored.set(path,Buffer.from(bytes));return {data:{path}};}),download:vi.fn(async path=>{trace.push('download');let bytes=stored.get(path);if(!bytes)return {error:{statusCode:'404'}};if(failMode==='corrupt')bytes=Buffer.from('corrupt');return {data:new Blob([bytes])};})};
 db={storage:{from:vi.fn(bucket=>{expect(bucket).toBe(artifactBucket);return storage;})},rpc:vi.fn(async(name,args)=>{
  trace.push(name);if(failMode==='missing')return {error:{code:'PGRST202'}};
  if(name==='control_operation_automation'){
   if(args.p_command.action==='fail'){if(manifest)return {error:{code:'PT409',message:'terminal_state'}};return {data:receipt(args,{...lease,state:'retry_wait'})};}
   if(args.p_command.action==='renew'&&failMode==='renew-conflict')return {data:receipt(args,{...lease,state:'conflict'})};
   return {data:receipt(args,lease)};
  }
  if(name==='prepare_operation_automation_artifact'){if(manifest)return {error:{code:'PT409',message:'stale_lease'}};return {data:structuredClone(snapshot)};}
  if(name==='read_operation_automation_artifact')return manifest?{data:{schema_version:1,kind:'automation_artifact',org_id:org,user_id:actor,job_id:job,artifact:manifest}}:{error:{code:'P0002',message:'artifact_not_found'}};
  if(name==='finish_operation_automation_artifact'){
   if(failMode==='cancel')return {error:{code:'PT409',message:'stale_lease'}};
   const data=args.p_data;
   const a={id:'90000000-0000-4000-8000-000000000001',org_id:org,job_id:job,attempt:lease.attempts,format:snapshot.job.job.request.format,bucket:artifactBucket,object_path:snapshot.object_path,byte_size:data.byte_size,sha256:data.sha256,source_sha256:data.source_sha256,verified_at:lease.updated_at};
   if(failMode!=='source-conflict')manifest=a;
   if(failMode==='lost-finish'){failMode=null;return {error:{code:'57014',message:'response lost'}};}
   return {data:{schema_version:1,kind:'automation_artifact_result',org_id:org,user_id:actor,job_id:job,operation_id:args.p_operation,state:failMode==='source-conflict'?'conflict':'succeeded',artifact:manifest}};
  }
  throw Error(name);
 })};
 identify=vi.fn().mockResolvedValue({userId:actor,manager:true});handler=createAutomationWorkerHandler({makeDb:()=>db,identify,preview:()=>true});
});
afterEach(()=>vi.useRealTimers());
async function run(q=req()){const r=res();await handler(q,r);return r;}
const step=fn=>fn();
function client(){return createArtifactWorker(db,{org,actor,job,operation},step);}
it.each(['csv','xlsx'])('renders deterministic exact %s bytes from actual PostgreSQL source',format=>{snapshot.job.job.request.format=format;snapshot.object_path=snapshot.object_path.replace(/\.(csv|xlsx)$/,'.'+format);const a=renderArtifact(snapshot,org,actor,job,worker,lease),b=renderArtifact(snapshot,org,actor,job,worker,lease);expect(a.bytes.equals(b.bytes)).toBe(true);expect(a.sha256).toBe(digest(a.bytes));expect(a.byte_size).toBeLessThanOrEqual(2097152);if(format==='csv'){expect(a.bytes.toString()).toContain('2.000001');expect(a.bytes.toString()).toContain('9007199254740993');expect(a.bytes.toString()).toContain("'=Synthetic title");}else expect(a.bytes.subarray(0,2).toString()).toBe('PK');});
it('uploads, reads bytes back, renews, then confirms once',async()=>{const a=await client().run();expect(a.sha256).toBe(digest(stored.get(a.object_path)));expect(trace.indexOf('finish_operation_automation_artifact')).toBeGreaterThan(trace.indexOf('download'));expect(db.rpc.mock.calls.filter(x=>x[0]==='finish_operation_automation_artifact')).toHaveLength(1);expect(db.rpc.mock.calls.filter(x=>x[0]==='control_operation_automation'&&x[1].p_command.action==='renew')).toHaveLength(2);});
it('duplicate upload is verified without overwrite',async()=>{const data=renderArtifact(snapshot,org,actor,job,worker,lease);stored.set(data.object_path,data.bytes);expect((await client().run()).sha256).toBe(data.sha256);expect(storage.upload).toHaveBeenCalledTimes(1);});
it('lost finish response is reconciled without a new upload or attempt',async()=>{failMode='lost-finish';await expect(client().run()).rejects.toMatchObject({code:'57014'});expect(manifest).not.toBeNull();const a=await client().run();expect(a).toEqual(manifest);expect(storage.upload).toHaveBeenCalledTimes(1);expect(db.rpc.mock.calls.filter(x=>x[0]==='finish_operation_automation_artifact')).toHaveLength(1);});
it.each(['corrupt','upload','cancel','source-conflict','renew-conflict'])('never exposes success on %s failure',async mode=>{failMode=mode;const r=await run();expect(r.status).not.toHaveBeenCalledWith(200);expect(r.send).not.toHaveBeenCalled();expect(manifest).toBeNull();if(['corrupt','upload','renew-conflict'].includes(mode))expect(db.rpc.mock.calls.some(x=>x[0]==='finish_operation_automation_artifact')).toBe(false);});
it('GET streams only bytes with verified checksum and current permissions',async()=>{await client().run();const q=req();q.method='GET';q.query={org_id:org,job_id:job};const r=await run(q);expect(r.status).toHaveBeenCalledWith(200);expect(r.send.mock.calls[0][0]).toEqual(stored.get(manifest.object_path));expect(r.setHeader).toHaveBeenCalledWith('X-Content-SHA256',manifest.sha256);expect(r.setHeader).toHaveBeenCalledWith('Cache-Control','no-store, private');expect(identify).toHaveBeenCalledWith(db,'verified',org,false);expect(storage.upload).toHaveBeenCalledTimes(1);});
it('GET refuses corrupted bytes after completion',async()=>{await client().run();failMode='corrupt';const q=req();q.method='GET';q.query={org_id:org,job_id:job};const r=await run(q);expect(r.status).toHaveBeenCalledWith(409);expect(r.send).not.toHaveBeenCalled();});
it('public run receipt excludes storage paths, URLs and lease tokens',async()=>{const r=await run();expect(r.status).toHaveBeenCalledWith(200);const text=JSON.stringify(r.json.mock.calls[0][0]);for(const word of ['lease_id','object_path','bucket','signedUrl'])expect(text).not.toContain(word);});
it.each([null,{userId:actor,manager:false},{userId:'bad',manager:true}])('denies unauthorized actor %j',async value=>{identify.mockResolvedValue(value);expect((await run()).status).toHaveBeenCalledWith(403);expect(db.rpc).not.toHaveBeenCalled();});
it('denies tracker runtime before database access',async()=>{const q=req();q.headers['x-tracker-runtime']='1';expect((await run(q)).status).toHaveBeenCalledWith(403);expect(identify).not.toHaveBeenCalled();});
it('requires session',async()=>{const q=req();delete q.headers.authorization;expect((await run(q)).status).toHaveBeenCalledWith(401);});
it('stays disabled outside Preview',async()=>{const r=res();await createAutomationWorkerHandler({makeDb:()=>db,preview:()=>false})(req(),r);expect(r.status).toHaveBeenCalledWith(404);});
it.each([q=>q.body.job_id='bad',q=>q.body.action='claim',q=>q.body.object_path='foreign/path',q=>q.body.worker_id=worker,q=>q.body.duration=9999,q=>q.body.source={secret:true},q=>q.body.format='pdf',q=>q.query={id:job},q=>q.headers['content-type']='text/plain'])('rejects unsupported input %#',async mutate=>{const q=req();mutate(q);const r=await run(q);expect([400,415]).toContain(r.status.mock.calls[0][0]);expect(db.rpc).not.toHaveBeenCalled();});
it('rejects forged current-user hint',async()=>{const q=req();q.headers['x-automation-user']=org;expect((await run(q)).status).toHaveBeenCalledWith(403);expect(db.rpc).not.toHaveBeenCalled();});
it.each([s=>s.source.reports[0].order.version='1',s=>s.source.org_id=actor,s=>s.source.reports.push(s.source.reports[0]),s=>s.object_path='../other',s=>s.lease.lease_id=worker,s=>s.source.reports[0].unit.org_id=actor,s=>s.source.reports[0].totals.approved='999'])('rejects mixed or incomplete frozen source %#',async mutate=>{mutate(snapshot);await expect(client().run()).rejects.toBeTruthy();expect(storage.upload).not.toHaveBeenCalled();expect(db.rpc.mock.calls.some(x=>x[0]==='finish_operation_automation_artifact')).toBe(false);});
it.each([a=>a.object_path='../secret',a=>a.bucket='public',a=>a.org_id=actor,a=>a.byte_size=2097153,a=>a.sha256='bad',a=>a.format='pdf'])('rejects manifest %#',async mutate=>{await client().run();const a=structuredClone(manifest);mutate(a);expect(()=>validateArtifact(a,org,job)).toThrow();});
it('missing RPC is safe and does not consume a claim or retry',async()=>{failMode='missing';expect((await run()).json).toHaveBeenCalledWith({error:'automation_not_ready'});expect(db.rpc).toHaveBeenCalledTimes(1);expect(db.rpc.mock.calls[0][0]).toBe('read_operation_automation_artifact');expect(storage.upload).not.toHaveBeenCalled();});
it('request deadline aborts before any worker RPC',async()=>{vi.useFakeTimers();identify.mockImplementation(()=>new Promise(()=>{}));const promise=run();await vi.advanceTimersByTimeAsync(15001);const r=await promise;expect(r.status).toHaveBeenCalledWith(503);expect(db.rpc).not.toHaveBeenCalled();});
it('total deadline stops later writes even when each step is below its limit',async()=>{vi.useFakeTimers();const originalRpc=db.rpc.getMockImplementation();identify.mockImplementation(()=>new Promise(resolve=>setTimeout(()=>resolve({userId:actor,manager:true}),10000)));db.rpc.mockImplementation((...args)=>new Promise(resolve=>setTimeout(()=>resolve(originalRpc(...args)),10000)));const promise=run();await vi.advanceTimersByTimeAsync(46000);const r=await promise;expect(r.status).toHaveBeenCalledWith(503);await vi.advanceTimersByTimeAsync(10000);expect(storage.upload).not.toHaveBeenCalled();expect(db.rpc.mock.calls.some(x=>x[0]==='finish_operation_automation_artifact')).toBe(false);});
it('preserves terminal conflict when no artifact exists',async()=>{const originalRpc=db.rpc.getMockImplementation();db.rpc.mockImplementation((name,args)=>name==='control_operation_automation'?Promise.resolve({error:{code:'PT409',message:'terminal_state'}}):originalRpc(name,args));expect((await run()).status).toHaveBeenCalledWith(409);expect(storage.upload).not.toHaveBeenCalled();});
it('rejects short downloaded body despite matching advertised size',async()=>{storage.download.mockResolvedValue({data:{size:20,arrayBuffer:async()=>new Uint8Array(19).buffer}});await expect(verifiedDownload(storage,{object_path:'synthetic',byte_size:20,sha256:'a'.repeat(64)},step)).rejects.toMatchObject({message:'artifact_hash_conflict'});});
it('only creates stable distinct UUID command identities',()=>{expect(workerId(operation,'worker')).toBe(workerId(operation,'worker'));expect(workerId(operation,'worker')).not.toBe(workerId(operation,'finish'));expect(artifactMime('csv')).toBe('text/csv');});
it('uses the unified route and bounded function duration',()=>{const config=JSON.parse(fs.readFileSync('vercel.json','utf8'));expect(config.routes.find(x=>x.src==='/api/automation-worker').dest).toBe('/api/auth?route=automation-worker');expect(config.functions['api/auth/index.js'].maxDuration).toBe(60);expect(fs.readFileSync('api/auth/index.js','utf8')).toContain('../../server/automation/worker-api.js');});
