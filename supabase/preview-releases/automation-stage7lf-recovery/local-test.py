from pathlib import Path
import subprocess,json,sys,time
folder=Path(__file__).resolve().parent;out=Path(sys.argv[1]);container='geofield-stage7lf-pilot-local'
assert subprocess.check_output(['docker','inspect','--format','{{.HostConfig.NetworkMode}}',container],text=True).strip()=='none'
org='10000000-0000-4000-8000-000000000001';actor='20000000-0000-4000-8000-000000000001'
def sql(q,user='postgres'):
 return subprocess.run(['docker','exec','-i',container,'psql','-X','-qAt','-U',user,'-d','postgres','-v','ON_ERROR_STOP=1','-v','VERBOSITY=verbose'],input=q,text=True,capture_output=True,timeout=35)
def good(q,user='postgres'):
 r=sql(q,user)
 if r.returncode:raise RuntimeError(r.stderr)
 return r.stdout.strip()
def lit(v):return "'"+str(v).replace("'","''")+"'"
prior=good('select pilot_id from operation_automation_trigger_private.control')
def local(s):return s.replace('5500b0ab-fa37-4232-89ae-31d70ccc56a9',org).replace('e0075bde-e518-4898-aabe-c34ecc3deb29',actor).replace('18b39129-a1f0-41bc-8390-5129c46f1649',prior)
start=local((folder/'start.sql').read_text(encoding='utf-8'));recover=local((folder/'recover.sql').read_text(encoding='utf-8'));stop=local((folder/'stop.sql').read_text(encoding='utf-8'));observe=local((folder/'observe.sql').read_text(encoding='utf-8'))
inside=start.replace('BEGIN ISOLATION LEVEL SERIALIZABLE;','',1).rsplit('COMMIT;',1)[0]
# Skip timing ONLY in rolled-back SQL tests, never in the real cron run or reviewed output.
inside=inside.replace('extract(second FROM opened)<45 OR extract(second FROM opened)>=50','false')
closing=stop.replace('BEGIN;','',1).rsplit('COMMIT;',1)[0]
recovery=recover.replace('BEGIN ISOLATION LEVEL SERIALIZABLE;','',1).rsplit('COMMIT;',1)[0]
checks=[]
def expect(n,b):
 checks.append(dict(name=n,passed=bool(b)))
 if not b:raise AssertionError(n)
def check(n,q,code=None):
 r=sql(q);ok=(r.returncode!=0 and code in r.stderr) if code else (r.returncode==0 and r.stdout.strip()=='t')
 if not ok:print(n,r.stdout,r.stderr,flush=True)
 expect(n,ok)
def wait(q,seconds=100):
 end=time.monotonic()+seconds
 while time.monotonic()<end:
  if good(q)=='t':return True
  time.sleep(.5)
 return False
def digest(table,where='true'):
 return good("select md5(coalesce(string_agg(to_jsonb(t)::text,'' order by to_jsonb(t)::text),'')) from "+table+' t where '+where)
good('alter user postgres nosuperuser',user='supabase_admin')
try:
 for role in ['anon','authenticated','service_role']:
  check(role+' start denied','set role '+role+';'+start,'42501')
  check(role+' recover denied','set role '+role+';'+recover,'42501')
  check(role+' stop denied','set role '+role+';'+stop,'42501')
 check('rolling hour quota remains enforced',"begin;alter table public.operation_automation_delegated_cycles disable trigger user;update public.operation_automation_delegated_cycles set admitted_at=clock_timestamp();alter table public.operation_automation_delegated_cycles enable trigger user;"+inside,'55000')
 # LOCAL-only aging to avoid waiting one hour; no history edits in approved remote scripts.
 good("begin;alter table public.operation_automation_delegated_cycles disable trigger user;update public.operation_automation_delegated_cycles set admitted_at=admitted_at-interval '2 hours';alter table public.operation_automation_delegated_cycles enable trigger user;commit;",user='supabase_admin')
 check('wrong policy version rejected','begin;'+inside.replace('policy.version<>22','policy.version<>21'),'55000')
 check('wrong previous pilot rejected','begin;'+inside.replace(prior,'00000000-0000-4000-8000-000000000099'),'55000')
 check('wrong owner rejected','begin;'+inside.replace(actor,'20000000-0000-4000-8000-000000000003'),'42501')
 check('fixed start timing guard rejected outside permitted seconds',start.replace('extract(second FROM opened)<45 OR extract(second FROM opened)>=50','true'),'55000')
 check('recovery before start rejected',recover,'55000')
 check('recovery without actual failed tick rejected','begin;'+inside+recovery,'55000')
 check('one cycle zero effect caps','begin;'+inside+"select max_pilot_cycles=1 and max_pilot_materializations=0 and version=8 from operation_automation_trigger_private.control;rollback;")
 check('bounded fault command and unmodified main','begin;'+inside+"select (select command like '%statement_timeout=''25s''%' and command like '%pg_sleep%' and command like '%pg_try_advisory_xact_lock%' from cron.job where jobname='geofield-preview-recovery-lock-v1') and operation_automation_trigger_private.scheduler_state()='{\"installed\":true,\"active\":true,\"verified\":true}'::jsonb;rollback;")
 check('early stop withdraws delegation','begin;'+inside+closing+"select version=26 and not periodic_enabled and delegated_actor_id is null from public.operation_automation_settings;rollback;")
 check('owner revocation cannot roll back global stop','begin;'+inside+f"update public.memberships set revoked_at=clock_timestamp() where org_id='{org}' and user_id='{actor}';"+closing+"select not (select enabled from operation_automation_trigger_private.control) and not exists(select 1 from cron.job where jobname like 'geofield-preview-%' and active);rollback;")
 unchanged=['public.operation_automation_jobs','public.operation_automation_schedules','public.operation_automation_occurrences','public.operation_automation_executions','public.operation_automation_recurrences']
 before={t:digest(t) for t in unchanged};old_ticks=digest('operation_automation_trigger_private.ticks');old_policy=digest('public.operation_automation_settings_events');old_events=digest('operation_automation_trigger_private.events')
 counts={t:int(good('select count(*) from '+t)) for t in ['public.operation_automation_cycles','public.operation_automation_delegated_cycles','public.operation_automation_page_turns']}
 # Real scheduler test: use exact reviewed timing guard. At most one minute waiting for slot45.
 print('Waiting for real server seconds45..49',flush=True)
 expect('reach launch window',wait("select extract(second from clock_timestamp())>=45 and extract(second from clock_timestamp())<48",65))
 good(start)
 pilot=good('select pilot_id from operation_automation_trigger_private.control')
 print('Observing real cron lock timeout and pause',flush=True)
 expect('transient tick is recorded',wait("select count(*)=1 from operation_automation_trigger_private.ticks where pilot_id="+lit(pilot),45))
 failed=json.loads(good(observe));ticks=[t for t in failed['ticks'] if t['pilot_id']==pilot]
 expect('actual retry_later transient_lock zero effects',len(ticks)==1 and ticks[0]['status']=='retry_later' and ticks[0]['result_code']=='transient_lock' and ticks[0]['accepted_cycles']==0 and ticks[0]['materializations']==0 and ticks[0]['cycle_id'] is None)
 expect('failed subtransaction leaves no cycle admissions or page turns',all(int(good('select count(*) from '+t))==n for t,n in counts.items()))
 expect('failed attempt changes no sources/effects',{t:digest(t) for t in unchanged}==before)
 expect('consecutive failure counted, not blocked',failed['admission']['consecutive_failures']==1 and not failed['admission']['blocked'])
 expect('main and fault jobs paused and lock naturally released',wait("select not exists(select 1 from cron.job where jobname in('geofield-preview-materialize-v1','geofield-preview-recovery-lock-v1') and active) and not exists(select 1 from cron.job_run_details where jobid in(select jobid from cron.job where jobname='geofield-preview-recovery-lock-v1') and end_time is null)",20))
 (out/'GEOFIELD_AUTOMATION_STAGE7LF_RECOVERY_LOCAL_FAILURE.json').write_text(json.dumps(failed,indent=2)+'\n',encoding='utf-8')
 check('changed failure count prevents recovery','begin;update operation_automation_trigger_private.organizations set version=version+1,blocked=true,reason=\'Local conflict\';'+recovery,'55000')
 good(recover)
 marker=digest('operation_automation_trigger_private.events');good(recover)
 expect('recovery replay preserves audit and does not duplicate command',digest('operation_automation_trigger_private.events')==marker)
 print('Observing next real minute, empty recovery cycle and automatic stop',flush=True)
 expect('automatic complete and close',wait("select not exists(select 1 from cron.job where jobname in('geofield-preview-materialize-v1','geofield-preview-recovery-stop-v1','geofield-preview-recovery-lock-v1') and active)",100))
 final=json.loads(good(observe));new=[t for t in final['ticks'] if t['pilot_id']==pilot];new.sort(key=lambda t:t['slot_at'])
 expect('exactly two ticks failure then completion',len(new)==2 and new[0]['status']=='retry_later' and new[1]['status']=='completed')
 expect('one accepted cycle zero effects',sum(t['accepted_cycles'] for t in new)==1 and sum(t['materializations'] for t in new)==0)
 expect('counter automatically resets after recovery',not final['admission']['blocked'] and final['admission']['consecutive_failures']==0)
 expect('all gates and three cron jobs closed',not final['control']['enabled'] and not final['admission']['admitted'] and all(not j['active'] for j in final['jobs']) and final['unfinished_runs']==0)
 expect('policy26 no delegation original quotas',final['policy']==dict(version='26',enabled=False,emergency_stop=False,delegate=None,expires=None,min_interval=300,max_hour=1,max_candidates=1,max_daily=1))
 expect('all business sources and effects unchanged',{t:digest(t) for t in unchanged}==before)
 expect('old tick immutable',digest('operation_automation_trigger_private.ticks','pilot_id<>'+lit(pilot))==old_ticks)
 expect('old config history immutable',digest('operation_automation_trigger_private.events','version<=6')==old_events)
 expect('old policy history immutable',digest('public.operation_automation_settings_events','version<=22')==old_policy)
 for t,n in counts.items():expect('exactly one new '+t,int(good('select count(*) from '+t))==n+1)
 snap=digest('operation_automation_trigger_private.events');good(stop);good(stop);good(recover)
 expect('repeat close/recover after completion never reactivates',digest('operation_automation_trigger_private.events')==snap and good("select not exists(select 1 from cron.job where jobname like 'geofield-preview-%' and active)")=='t')
 prefix="set request.jwt.claims='{\"role\":\"service_role\"}';"
 contract=json.loads(good(prefix+f"select jsonb_build_object('status',public.read_operation_automation_trigger('{org}','{actor}'),'history',public.read_operation_automation_trigger('{org}','{actor}','history'),'failure',public.read_operation_automation_trigger('{org}','{actor}','detail','{new[0]['id']}'),'detail',public.read_operation_automation_trigger('{org}','{actor}','detail','{new[1]['id']}'),'policy',public.read_operation_automation_settings('{org}','{actor}',null))"))
 (out/'GEOFIELD_AUTOMATION_STAGE7LF_RECOVERY_LOCAL_CONTRACT.json').write_text(json.dumps(contract,indent=2)+'\n',encoding='utf-8')
 (out/'GEOFIELD_AUTOMATION_STAGE7LF_RECOVERY_LOCAL_FINAL.json').write_text(json.dumps(final,indent=2)+'\n',encoding='utf-8')
 report=dict(stage='7L-F controlled transient failure/recovery preparation',passed=len(checks),failed=0,checks=checks,network='none',pg_cron='1.6.4',real_local_scheduler=True,remote_activated=False,synthetic_fixture='Only local org/actor/prior-pilot UUID substitution; prior admissions aged locally; timing bypass only rolled-back tests. No remote scripts edit history or disable triggers.')
 (out/'GEOFIELD_AUTOMATION_STAGE7LF_RECOVERY_TESTS.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf-8')
 print(json.dumps(dict(passed=len(checks),failed=0)),flush=True)
finally:
 good(stop)
 good('alter user postgres superuser',user='supabase_admin')
