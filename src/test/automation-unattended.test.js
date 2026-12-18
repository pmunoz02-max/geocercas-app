import {it,expect,vi} from 'vitest';
import fs from 'node:fs';
import {runUnattendedWake} from '../../server/automation/unattended.js';
import {main} from '../../scripts/automation-unattended.mjs';
import {createUnattendedHandler} from '../../server/automation/unattended-api.js';
const source=JSON.parse(fs.readFileSync('src/test/fixtures/automation/artifact-source.json','utf8'));
const org=source.org_id,actor=source.user_id,job=source.job.job.id;
const id='80000000-0000-4000-8000-000000000001',lease='80000000-0000-4000-8000-000000000002';
const run={id,org_id:org,actor_id:actor,job_id:job,worker_operation:id,lease_id:lease,lease_until:'2099-01-01T00:00:00Z',status:'running',attempts:1,policy_version:'1'};
const artifact={id:lease,org_id:org,job_id:job,attempt:1,format:'csv',bucket:'automation-artifacts-preview',object_path:org+'/'+job+'/1/'+lease+'.csv',byte_size:3,sha256:'a'.repeat(64),source_sha256:'b'.repeat(64),verified_at:'2026-12-18T00:00:00.000000Z'};
function fixture(){
 let committed=null,failFinish=false,paused=false;const calls=[];const wakes=[];
 const db={rpc:vi.fn(async(name,args)=>{
  calls.push([name,args]);if(name==='claim_operation_unattended'){wakes.push(args.p_operation);return {data:{state:'claimed',run}};}
  expect(name).toBe('step_operation_unattended');expect(args.p_run).toBe(id);expect(args.p_lease).toBe(lease);
  if(paused)return {error:{code:'42501'}};
  if(args.p_name==='read_operation_automation_artifact')return committed?{data:{artifact:committed}}:{error:{code:'P0002'}};
  if(args.p_name==='complete'){if(failFinish){failFinish=false;return {error:{code:'57014'}};}return {data:{artifact:committed}};}
  return {data:run};
 }),storage:{from:()=>({upload:vi.fn(async()=>({data:{}})),download:vi.fn(async()=>({data:{}}))})}};
 const generate=vi.fn(async()=>{committed=artifact;return artifact;}),download=vi.fn(async()=>({artifact}));
 const worker=vi.fn((scoped,context)=>{expect(context.actor).toBe(actor);return {run:generate,download};});
 return {db,calls,wakes,worker,generate,download,lose:()=>{failFinish=true;},pause:()=>{paused=true;}};
}
it('one bounded wake derives its actor from the durable reservation and gates completion',async()=>{
 const f=fixture();const r=await runUnattendedWake(f.db,{org,wake:id},{worker:f.worker});expect(r.state).toBe('bounded');expect(r.results[0].artifact.byte_size).toBe(3);expect(f.generate).toHaveBeenCalledTimes(1);expect(f.calls.at(-1)[1].p_name).toBe('complete');
});
it('lost completion is recovered with the SAME wake without generating again',async()=>{
 const f=fixture();f.lose();expect((await runUnattendedWake(f.db,{org,wake:id},{worker:f.worker})).state).toBe('uncertain');
 expect((await runUnattendedWake(f.db,{org,wake:id},{worker:f.worker})).state).toBe('bounded');expect(f.wakes[0]).toBe(f.wakes[1]);expect(f.generate).toHaveBeenCalledTimes(1);expect(f.download).toHaveBeenCalledTimes(1);
});
it.each(['disabled','busy','budget','empty','stale'])('stops at %s without invoking the worker',async state=>{
 const f=fixture();f.db.rpc.mockResolvedValue({data:{state,run:null}});expect((await runUnattendedWake(f.db,{org,wake:id},{worker:f.worker})).state).toBe(state);expect(f.worker).not.toHaveBeenCalled();
});
it('rejects malformed or foreign reservations and revoked gates before generation',async()=>{
 const f=fixture();f.db.rpc.mockResolvedValueOnce({data:{state:'claimed',run:{...run,org_id:lease}}});expect((await runUnattendedWake(f.db,{org,wake:id},{worker:f.worker})).state).toBe('uncertain');expect(f.worker).not.toHaveBeenCalled();
 const other=fixture();other.pause();expect((await runUnattendedWake(other.db,{org,wake:id},{worker:other.worker})).state).toBe('uncertain');expect(other.generate).not.toHaveBeenCalled();
});
it('wraps legacy RPCs and storage with durable gates and rejects foreign paths',async()=>{
 const f=fixture();let scoped;
 const worker=(db)=>{scoped=db;return {run:async()=>{
  const wrong=await db.rpc('read_operation_automation_artifact',{p_org:lease,p_actor:actor,p_job:job}).catch(e=>e);expect(wrong.message).toBe('invalid_worker_scope');
  await expect(db.storage.from('automation-artifacts-preview').upload('foreign',Buffer.from('abc'),{upsert:false})).rejects.toThrow('invalid_upload');
  await db.rpc('control_operation_automation',{p_org:org,p_actor:actor,p_job:job,p_operation:id,p_command:{action:'claim'}});
  return artifact;
 }};};
 await runUnattendedWake(f.db,{org,wake:id},{worker});expect(scoped).toBeDefined();expect(f.calls.some(([n,a])=>n==='step_operation_unattended'&&a.p_name==='control_operation_automation'&&a.p_args.p_org===undefined)).toBe(true);
});
it('deadline and caller abort stop late promises from starting generation',async()=>{
 const f=fixture();f.db.rpc.mockImplementationOnce(()=>new Promise(resolve=>setTimeout(()=>resolve({data:{state:'claimed',run}}),140)));
 expect((await runUnattendedWake(f.db,{org,wake:id,deadlineMs:100},{worker:f.worker})).state).toBe('uncertain');await new Promise(resolve=>setTimeout(resolve,70));expect(f.worker).not.toHaveBeenCalled();
 const abort=new AbortController();abort.abort();await expect(runUnattendedWake(f.db,{org,wake:id,signal:abort.signal},{worker:f.worker})).rejects.toMatchObject({code:'57014'});
});
it('requires explicit exact Preview configuration before creating a client',async()=>{
 await expect(main({})).rejects.toThrow('unattended_not_configured');await expect(main({VERCEL_ENV:'production',GEOFIELD_UNATTENDED_ENABLED:'true'})).rejects.toThrow('unattended_not_configured');
 await expect(runUnattendedWake({}, {org,wake:id,maxJobs:6})).rejects.toMatchObject({code:'22023'});
});
it('configuration HTTP derives manager identity and rejects execution commands',async()=>{
 const rpc=vi.fn(async()=>({data:{org_id:org,version:'1',enabled:false}}));
 const identify=vi.fn(async()=>({manager:true,userId:actor}));
 const handler=createUnattendedHandler({makeDb:()=>({rpc}),identify,preview:()=>true});
 const response=()=>({setHeader:vi.fn(),status:vi.fn().mockReturnThis(),json:vi.fn()});
 const req={method:'POST',query:{},headers:{authorization:'Bearer verified','content-type':'application/json'},body:{org_id:org,operation_id:id,expected_version:'0',config:{enabled:false,expires_at:'2026-12-19T00:00:00Z',templates:[job],daily_jobs:1,daily_bytes:6291456}}};
 let res=response();await handler(req,res);expect(res.status).toHaveBeenCalledWith(200);expect(rpc.mock.calls[0][0]).toBe('configure_operation_unattended');expect(rpc.mock.calls[0][1].p_actor).toBe(actor);
 rpc.mockClear();res=response();await handler({...req,body:{...req.body,action:'run'}},res);expect(res.status).toHaveBeenCalledWith(400);expect(rpc).not.toHaveBeenCalled();
 res=response();await handler({...req,headers:{...req.headers,'x-tracker-runtime':'yes'}},res);expect(res.status).toHaveBeenCalledWith(403);
 identify.mockResolvedValueOnce({manager:false,userId:actor});res=response();await handler(req,res);expect(res.status).toHaveBeenCalledWith(403);expect(rpc).not.toHaveBeenCalled();
});
