// @vitest-environment node
import {it,expect,vi} from 'vitest';
import {inspectObserver,superviseObserver} from '../../lib/automation-observer-supervisor.js';
import {createObserverJournal} from '../../lib/automation-observer-journal.js';
import {mkdtemp,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join,resolve} from 'node:path';
const org='5500b0ab-fa37-4232-89ae-31d70ccc56a9',user='e0075bde-e518-4898-aabe-c34ecc3deb29',run='10000000-0000-4000-8000-000000000001';
const t=Date.parse('2026-12-04T14:00:00Z'),stamp=n=>new Date(n).toISOString();
const context=()=>({project:'mujwsfhkocsuuahlrssn',org_id:org,user_id:user,run_id:run,started_at:stamp(t),samples_expected:3,interval_ms:60000});
const recovery=()=>({chain_consistent:true,context:context(),records:[],finished:null,complete:false,truncated_tail_bytes:0,journal_sha256:'a'.repeat(64)});
const readRecord=(index,at=t)=>({index,checked_at:stamp(at),read_ok:true,diagnostic:{state:'inactive'}});
const inspect=(v,now=t,extra={})=>inspectObserver({path:'not-used',org,user,startedAt:t,now,read:async()=>v,...extra});
it('manual login startup grace prevents false missing alarm',async()=>expect(await inspect(recovery(),t+655000)).toMatchObject({status:'waiting',review_required:false}));
it('startup beyond grace is missing, not healthy',async()=>expect(await inspect(recovery(),t+655001)).toMatchObject({status:'missing',reason:'sample_overdue'}));
it('one sample allows interval plus timeout and grace',async()=>{const v=recovery();v.records=[readRecord(0)];expect((await inspect(v,t+115000)).status).toBe('reporting');expect((await inspect(v,t+115001)).status).toBe('missing');});
it('last sample requires final close without another interval',async()=>{const v=recovery();v.records=[0,1,2].map(i=>readRecord(i));expect(await inspect(v,t+55001)).toMatchObject({status:'missing',reason:'final_close_overdue'});});
it('explicit finished old run does not trigger absence alarm',async()=>{const v=recovery();v.records=[0,1,2].map(i=>readRecord(i));v.finished={finished_at:stamp(t+1000)};v.complete=true;expect(await inspect(v,t+86400000)).toMatchObject({status:'closed',review_required:false});});
it('explicit incomplete close remains distinct from disappearance',async()=>{const v=recovery();v.finished={finished_at:stamp(t)};expect(await inspect(v)).toMatchObject({status:'closed_incomplete',review_required:true});});
it('records read failure without inventing process absence',async()=>{const v=recovery();v.records=[{index:0,checked_at:stamp(t),read_ok:false,error:'observer_read_failed'}];expect(await inspect(v)).toMatchObject({status:'reporting',read_failures:1,review_required:true});});
it('future timestamp is clock ambiguity, not missing',async()=>{const v=recovery();v.context.started_at=stamp(t+30001);expect((await inspect(v)).status).toBe('clock_skew');});
it('foreign organization never returns its data',async()=>{const v=recovery();v.context.org_id=user;const r=await inspect(v);expect(r.status).toBe('evidence_invalid');expect(r.run_id).toBeUndefined();});
it('truncated tail remains pending before deadline',async()=>{const v=recovery();v.truncated_tail_bytes=10;expect(await inspect(v)).toMatchObject({status:'waiting',reason:'partial_append_pending'});});
it('missing file before startup deadline is pending',async()=>{const read=async()=>{throw Object.assign(Error(),{code:'ENOENT'});};expect((await inspectObserver({path:'x',org,user,startedAt:t,now:t,read})).status).toBe('waiting');expect((await inspectObserver({path:'x',org,user,startedAt:t,now:t+655001,read})).status).toBe('missing');});
it('permission failure is unreadable, not absence',async()=>expect((await inspectObserver({path:'x',org,user,startedAt:t,now:t,read:async()=>{throw Object.assign(Error('SECRET'),{code:'EACCES'});}})).status).toBe('unreadable'));
it('corrupt chain is invalid and never exposes raw error',async()=>{const r=await inspectObserver({path:'x',org,user,startedAt:t,now:t,read:async()=>{throw Error('SECRET file contents');}});expect(r.status).toBe('evidence_invalid');expect(JSON.stringify(r)).not.toContain('SECRET');});
it('supervisor binds run identity across checks and stops on replacement',async()=>{const a=recovery(),b=recovery();b.context.run_id=user;let i=0;const read=vi.fn(async()=>i++?b:a);const r=await superviseObserver({path:'x',org,user,checks:3,read,now:()=>t,sleep:async()=>{}});expect(r.records).toHaveLength(2);expect(r.records[1].status).toBe('evidence_invalid');expect(r.actions_executed).toBe(0);expect(r.network_requests).toBe(0);});
it.each([{checks:0},{checks:91},{pollMs:1000}])('rejects unbounded polling %j',async v=>{await expect(superviseObserver({path:'x',org,user,...v})).rejects.toThrow('invalid_supervisor_limits');});
it('reads actual local journal without mutating or filling missing samples',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'supervisor-journal-test-'));expect(resolve(dir).startsWith(resolve(tmpdir()))).toBe(true);const path=join(dir,'log.jsonl');let j;
 try{j=await createObserverJournal(path,{org,user,now:()=>t});await j.sample({index:0,checked_at:stamp(t),read_ok:false,error:'observer_read_failed'});const r=await inspectObserver({path,org,user,startedAt:t,now:t+116000});expect(r).toMatchObject({status:'missing',samples_recorded:1,network_requests:0,actions_executed:0});}
 finally{await j?.close();await rm(dir,{recursive:true,force:true});}
});
