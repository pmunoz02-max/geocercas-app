import {spawn,execFileSync} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {mkdirSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
import {createAutomationDispatchHandler} from '../../../server/automation/dispatch-api.js';
const container='geofield-stage7idb-local';
assert.equal(execFileSync('docker',['inspect','--format','{{.HostConfig.NetworkMode}}',container],{encoding:'utf8'}).trim(),'none');
const org='10000000-0000-4000-8000-000000000001',owner='20000000-0000-4000-8000-000000000001',admin='20000000-0000-4000-8000-000000000002';
const quote=v=>v===null?'null':typeof v==='number'?String(v):"'"+String(v).replaceAll("'","''")+"'";
const checks=[],record=(name,ok=true)=>{assert.ok(ok,name);checks.push({name,passed:true});};
function sql(query){return new Promise((resolve,reject)=>{const child=spawn('docker',['exec','-i',container,'psql','-X','-qAt','-U','postgres','-v','ON_ERROR_STOP=1','-v','VERBOSITY=verbose']);let out='',error='';child.stdout.on('data',v=>out+=v);child.stderr.on('data',v=>error+=v);child.on('error',reject);child.on('close',code=>{if(code){const m=/ERROR:\s+([A-Z0-9]{5}):\s*([^\r\n]*)/.exec(error);reject(Object.assign(Error(m?.[2]||error),{code:m?.[1]||'local_sql_error'}));}else resolve(out.trim());});child.stdin.end(query);});}
function adapter(){return {rpc:async(name,args)=>{try{
 let values;if(name==='read_operation_automation_dispatch_candidates')values=[args.p_org,args.p_actor,args.p_limit];
 else if(name==='write_operation_automation_schedule')values=[args.p_org,args.p_actor,args.p_operation,JSON.stringify(args.p_command)];
 else if(name==='read_operation_automation_schedule')values=[args.p_org,args.p_actor,args.p_mode,args.p_id,args.p_cursor===null?null:JSON.stringify(args.p_cursor)];
 else throw Error('unexpected_rpc');
 const data=JSON.parse(await sql(`begin;set local request.jwt.claims='{"role":"service_role"}';set local role service_role;select public.${name}(${values.map(quote).join(',')});commit;`));
 if(lostOperation===args.p_operation){lostOperation=null;return {error:{message:'simulated lost response after real commit'}};}
 return {data};
 }catch(error){return {error};}}};}
let lostOperation=null;const db=adapter();
const handler=actor=>createAutomationDispatchHandler({makeDb:()=>db,identify:async()=>({manager:true,userId:actor}),preview:()=>true});
async function call(method,body,actor=owner){let status,result;const res={setHeader(){},status(v){status=v;return this;},json(v){result=v;return this;}};await handler(actor)({method,query:method==='GET'?{org_id:org}:{},headers:{authorization:'Bearer injected-test-identity','content-type':'application/json','x-automation-user':actor},body},res);assert.equal(status,200,JSON.stringify(result));return result;}
const select=actor=>call('GET',undefined,actor),batch=(items,actor)=>call('POST',{org_id:org,action:'dispatch_batch',items},actor);
const plan=items=>items.map(s=>({schedule_id:s.id,operation_id:randomUUID(),expected_version:s.version}));
const count=async table=>Number(await sql('select count(*) from public.'+table));
const write=async(command,actor=owner)=>{const r=await db.rpc('write_operation_automation_schedule',{p_org:org,p_actor:actor,p_operation:randomUUID(),p_command:command});if(r.error)throw r.error;return r.data;};
const job=await sql('select id from public.operation_automation_jobs limit 1');
for(let i=0;i<8;i++){const due=Date.now()+86400000;await write({action:'create',template_job_id:job,due_at:new Date(due).toISOString(),expires_at:new Date(due+3600000).toISOString()});}
// Local fixtures only. This is not a real-time wait or a modification of Preview.
await sql(`alter table operation_automation_schedules disable trigger user;alter table operation_automation_schedule_events disable trigger user;do $$ declare t timestamptz:=clock_timestamp();begin update operation_automation_schedules set created_at=t-interval '1 hour',updated_at=t-interval '1 hour',due_at=t-interval '30 minutes',expires_at=t+interval '30 minutes';end $$;update operation_automation_schedule_events e set recorded_at=s.created_at,due_at=s.due_at,expires_at=s.expires_at from operation_automation_schedules s where e.schedule_id=s.id;alter table operation_automation_schedule_events enable trigger user;alter table operation_automation_schedules enable trigger user;`);
const candidates=await select();record('real SQL selector through API contract',candidates.items.length===5&&candidates.due_count===8&&candidates.has_more);
const firstPlan=plan(candidates.items.slice(0,2)),first=await batch(firstPlan);record('two real dispatches through API',first.results.every(r=>r.outcome==='confirmed')&&await count('operation_automation_jobs')===3);
const replay=await batch(firstPlan);record('batch replay returns identical historical receipts',JSON.stringify(first)===JSON.stringify(replay)&&await count('operation_automation_jobs')===3);
for(const r of first.results){const recovered=await db.rpc('read_operation_automation_schedule',{p_org:org,p_actor:owner,p_mode:'operation',p_id:r.item.operation_id,p_cursor:null});assert.deepEqual(recovered.data,r.receipt);}record('confirmed operations recover from durable SQL journal');
const stalePlan=firstPlan.map(i=>({...i,operation_id:randomUUID()})),rejected=await batch(stalePlan);record('terminal stale versions reject without another job',rejected.results.every(r=>r.outcome==='rejected')&&await count('operation_automation_jobs')===3);
const lostPlan=plan((await select()).items.slice(0,2));lostOperation=lostPlan[0].operation_id;
const uncertain=await batch(lostPlan);record('real commit with simulated lost reply stops remainder',JSON.stringify(uncertain.results.map(r=>r.outcome))===JSON.stringify(['uncertain','not_attempted'])&&await count('operation_automation_jobs')===4);
const resumed=await batch(lostPlan);record('same-item resume replays commit and dispatches only unattempted item',resumed.results.every(r=>r.outcome==='confirmed')&&await count('operation_automation_jobs')===5);
const mixedPlan=plan((await select()).items.slice(0,2));await write({action:'cancel',schedule_id:mixedPlan[0].schedule_id,expected_version:'1'});
const mixed=await batch(mixedPlan);record('actual conflict does not prevent independent next item',JSON.stringify(mixed.results.map(r=>r.outcome))===JSON.stringify(['rejected','confirmed'])&&await count('operation_automation_jobs')===6);
const lastPlan=plan((await select()).items);assert.equal(lastPlan.length,2);
await sql(`update memberships set revoked_at=clock_timestamp() where org_id='${org}' and user_id='${owner}'`);
const denied=await batch(lastPlan,admin);record('revoked original requester stops even a currently authorized admin batch',JSON.stringify(denied.results.map(r=>r.outcome))===JSON.stringify(['rejected','not_attempted'])&&denied.results[0].error.code==='forbidden'&&await count('operation_automation_jobs')===6);
await sql(`update memberships set revoked_at=null where org_id='${org}' and user_id='${owner}';update work_orders set version=version+1 where org_id='${org}';`);
const changed=await select();record('real selector flags changed source versions',changed.items.every(s=>s.source_versions_current===false));
const conflict=await batch(lastPlan);record('each SQL write revalidates source versions',conflict.results.every(r=>r.outcome==='rejected'&&r.error.code==='source_version_conflict')&&await count('operation_automation_jobs')===6);
record('no worker reservations or attempts',await count('operation_automation_executions')===0);
record('one dispatch per schedule despite replays',await sql("select count(*)=count(distinct operation_id) from operation_automation_jobs") === 't');
const out=resolve(process.argv[2]);mkdirSync(out,{recursive:true});writeFileSync(resolve(out,'GEOFIELD_AUTOMATION_STAGE7IDB_SQL_API_TESTS.json'),JSON.stringify({network:'none',identity:'injected_verified_identity_not_real_HTTP_auth',fixture_clock_shift:true,checks,passed:checks.length,final_jobs:await count('operation_automation_jobs'),final_executions:await count('operation_automation_executions')},null,2));
console.log(JSON.stringify({passed:checks.length,failed:0}));
