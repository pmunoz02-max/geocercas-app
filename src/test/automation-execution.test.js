import {beforeEach,it,expect,vi} from 'vitest';
import fs from 'node:fs';
import {createAutomationHandler} from '../../server/automation/index.js';
import {validateExecutionRead} from '../../server/automation/execution-read.js';
import {readQuery} from '../../server/automation/contract.js';
const sample=JSON.parse(fs.readFileSync('src/test/fixtures/automation/execution.json','utf8'));
const {org_id:org,user_id:user,job_id:job}=sample;
it('accepts actual 7D succeeded state and completion journal without lease token',()=>{const s=JSON.parse(fs.readFileSync('src/test/fixtures/automation/execution-succeeded.json','utf8'));expect(s.execution.state).toBe('succeeded');expect(s.artifact_execution_enabled).toBe(true);expect(validateExecutionRead(s,s.org_id,s.user_id,s.job_id)).toBe(s);});
const req=()=>({method:'GET',query:{org_id:org,mode:'execution',id:job},headers:{authorization:'Bearer verified'}});
const res=()=>({setHeader:vi.fn(),status:vi.fn().mockReturnThis(),json:vi.fn()});
let db,identify,handler;
beforeEach(()=>{db={rpc:vi.fn().mockResolvedValue({data:structuredClone(sample)})};identify=vi.fn().mockResolvedValue({userId:user,manager:true});handler=createAutomationHandler({makeDb:()=>db,identify,preview:()=>true});});
async function run(q=req()){const r=res();await handler(q,r);return r;}
it('serves actual PostgreSQL DTO with a single scoped read and no token',async()=>{const r=await run();expect(r.status).toHaveBeenCalledWith(200);expect(r.json).toHaveBeenCalledWith(sample);expect(db.rpc).toHaveBeenCalledExactlyOnceWith('read_operation_automation_execution',{p_org:org,p_actor:user,p_job:job});expect(JSON.stringify(r.json.mock.calls)).not.toContain('lease_id');expect(r.setHeader).toHaveBeenCalledWith('Cache-Control','no-store, private');});
it('returns null state before first control operation',async()=>{const s={...sample,execution:null,latest_events:[],history_truncated:false};db.rpc.mockResolvedValue({data:s});expect((await run()).json).toHaveBeenCalledWith(s);});
it.each([null,{userId:user,manager:false},{userId:'bad',manager:true}])('denies unauthorized actor %j',async actor=>{identify.mockResolvedValue(actor);expect((await run()).status).toHaveBeenCalledWith(403);expect(db.rpc).not.toHaveBeenCalled();});
it('denies runtime before looking up actor',async()=>{const q=req();q.headers['x-tracker-runtime']='1';expect((await run(q)).status).toHaveBeenCalledWith(403);expect(identify).not.toHaveBeenCalled();});
it('cannot use execution query as a write command',async()=>{const q=req();q.method='POST';q.headers['content-type']='application/json';q.body={org_id:org,job_id:job,action:'claim'};expect((await run(q)).status).toHaveBeenCalledWith(400);expect(db.rpc).not.toHaveBeenCalled();});
it.each([{}, {id:undefined},{cursor:'anything'},{worker_id:user},{actor_id:user}])('validates execution query %#',patch=>{const q={org_id:org,mode:'execution',id:job,...patch};if(Object.keys(patch).length===0)expect(readQuery(q).mode).toBe('execution');else expect(()=>readQuery(q)).toThrow();});
it.each([
 s=>s.org_id=user,s=>s.user_id=org,s=>s.job_id=org,s=>s.artifact_execution_enabled="true",
 s=>s.execution.lease_id='secret-token',s=>s.execution.attempts=4,s=>s.execution.attempts=-1,s=>s.execution.fence='2',
 s=>s.execution.version=53,s=>s.execution.max_attempts=9,s=>s.execution.state='unknown',s=>s.execution.reason='secret-internal-error',
 s=>s.execution.worker_id=null,s=>s.execution.attempt_started_at=null,s=>s.execution.lease_until=s.execution.updated_at,
 s=>s.execution.next_attempt_at=s.execution.updated_at,s=>s.latest_events.reverse(),s=>s.latest_events.pop(),
 s=>s.latest_events[0].version='1',s=>s.latest_events[0].action='cancel',s=>s.latest_events[0].recorded_at='bad',
 s=>s.latest_events[1].operation_id=s.latest_events[0].operation_id,s=>s.latest_events[0].lease_id='secret',s=>s.history_truncated=false,
 s=>{s.execution=null;},s=>s.execution.version='9223372036854775808'
 ])('refuses mixed scope, forged completion, leaked tokens and inconsistent history %#',async mutate=>{const s=structuredClone(sample);mutate(s);db.rpc.mockResolvedValue({data:s});const r=await run();expect(r.status).toHaveBeenCalledWith(503);expect(r.json).toHaveBeenCalledWith({error:'request_failed'});});
it('accepts valid terminal or retry states with no live worker',()=>{for(const [state,reason,action,attempts] of [['cancelled','cancelled','cancel',1],['conflict','source_version_conflict','renew',1],['failed','permanent_invalid_source','fail',1],['exhausted','lease_expired','claim',3],['retry_wait','transient_timeout','fail',1]]){const s=structuredClone(sample),e=s.execution;e.state=state;e.reason=reason;e.attempts=attempts;e.fence=String(attempts);e.worker_id=null;e.attempt_started_at=null;e.lease_until=null;s.latest_events[0].action=action;e.next_attempt_at=state==='retry_wait'?new Date(Date.parse(e.updated_at)+30000).toISOString().slice(0,19)+e.updated_at.slice(19):null;expect(validateExecutionRead(s,org,user,job)).toBe(s);}});
it.each([['PGRST202',503,'automation_not_ready'],['42501',403,'forbidden'],['P0002',404,'not_found'],['57014',503,'retry_later']])('maps read error %s without retries',async(code,status,error)=>{db.rpc.mockResolvedValue({error:{code,message:'private'}});const r=await run();expect(r.status).toHaveBeenCalledWith(status);expect(r.json).toHaveBeenCalledWith({error});expect(db.rpc).toHaveBeenCalledTimes(1);});
it('deadline failure does not retry control or read',async()=>{const abortSignal=vi.fn().mockRejectedValue({name:'TimeoutError'});db.rpc.mockReturnValue({abortSignal});expect((await run()).json).toHaveBeenCalledWith({error:'retry_later'});expect(db.rpc).toHaveBeenCalledTimes(1);});
