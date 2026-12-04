from pathlib import Path
import subprocess,json,sys,time,uuid
folder=Path(__file__).resolve().parent;out=Path(sys.argv[1]);container='geofield-stage7lf-pilot-local'
assert subprocess.check_output(['docker','inspect','--format','{{.HostConfig.NetworkMode}}',container],text=True).strip()=='none'
org='10000000-0000-4000-8000-000000000001';actor='20000000-0000-4000-8000-000000000001'
def sql(q,user='postgres'):
 return subprocess.run(['docker','exec','-i',container,'psql','-X','-qAt','-U',user,'-d','postgres','-v','ON_ERROR_STOP=1','-v','VERBOSITY=verbose'],input=q,text=True,capture_output=True,timeout=30)
def good(q,user='postgres'):
 r=sql(q,user)
 if r.returncode:raise RuntimeError(r.stderr)
 return r.stdout.strip()
def lit(v):return "'"+str(v).replace("'","''")+"'"
prior=good('select pilot_id from operation_automation_trigger_private.control')
job=good('select id from public.operation_automation_jobs limit 1');sha=good('select request_sha256 from public.operation_automation_jobs where id='+lit(job))
def local(s):
 for a,b in [('5500b0ab-fa37-4232-89ae-31d70ccc56a9',org),('e0075bde-e518-4898-aabe-c34ecc3deb29',actor),('42a0dfd8-455b-45d3-a17b-04dfdb6b8a41',job),('1dba4391-3d5a-43d4-8c76-e28004d743bf',prior),('a24d2771a86a88e2ab06dd62673afe203cf3c58bd071a1943d8d45c787e6878b',sha)]:s=s.replace(a,b)
 return s
start=local((folder/'start.sql').read_text(encoding='utf-8'));stop=local((folder/'stop.sql').read_text(encoding='utf-8'));observe=local((folder/'observe.sql').read_text(encoding='utf-8'))
inside=start.replace('BEGIN ISOLATION LEVEL SERIALIZABLE;','',1).rsplit('COMMIT;',1)[0];closing=stop.replace('BEGIN;','',1).rsplit('COMMIT;',1)[0]
entry="set statement_timeout='15s';set lock_timeout='2s';set geofield.project_ref='mujwsfhkocsuuahlrssn';"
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
  check(role+' cannot start','set role '+role+';'+start,'42501')
  check(role+' cannot stop','set role '+role+';'+stop,'42501')
 check('hourly quota preserved, no immediate bypass',"begin;alter table public.operation_automation_delegated_cycles disable trigger user;update public.operation_automation_delegated_cycles set admitted_at=clock_timestamp();alter table public.operation_automation_delegated_cycles enable trigger user;"+inside,'55000')
 # Synthetic LOCAL fixture only: age the previous admission; never part of reviewed remote scripts.
 good("begin;alter table public.operation_automation_delegated_cycles disable trigger user;update public.operation_automation_delegated_cycles set admitted_at=admitted_at-interval '2 hours';alter table public.operation_automation_delegated_cycles enable trigger user;commit;",user='supabase_admin')
 expect('closed previous policy version18',good('select version from public.operation_automation_settings where org_id='+lit(org))=='18')
 check('stale version rejects',start.replace('policy.version<>18','policy.version<>17'),'55000')
 check('wrong actor rejects',start.replace(actor,'20000000-0000-4000-8000-000000000003'),'42501')
 check('wrong prior pilot rejects',start.replace(prior,'00000000-0000-4000-8000-000000000099'),'55000')
 check('source hash drift rejects',start.replace(sha,'0'*64),'55000')
 check('one active rule with one future candidate','begin;'+inside+"select (select count(*)=1 from public.operation_automation_recurrences where status='active') and (select max_pilot_cycles=1 and max_pilot_materializations=1 and version=5 from operation_automation_trigger_private.control);rollback;")
 check('single date rule stays valid across local midnight','begin;'+inside+"select starts_on=ends_on and time_zone='America/Guayaquil' and window_minutes=60 from public.operation_automation_recurrences where operation_id='7f1c0000-0000-4000-8000-000000000001';rollback;")
 check('direct cycle creates exactly one pending schedule','begin;'+inside+entry+"select (operation_automation_trigger_private.run_tick()->>'materializations')='1';rollback;")
 check('closure cancels only pilot schedule and pauses pilot rule','begin;'+inside+entry+"do $$begin perform operation_automation_trigger_private.run_tick();end$$;"+closing+"select (select status='paused' and version=3 from public.operation_automation_recurrences where operation_id='7f1c0000-0000-4000-8000-000000000001') and (select count(*)=1 and bool_and(s.status='cancelled' and s.version=2 and s.dispatched_job_id is null) from public.operation_automation_schedules s join public.operation_automation_occurrences o on o.schedule_id=s.id join public.operation_automation_recurrences r on r.id=o.recurrence_id where r.operation_id='7f1c0000-0000-4000-8000-000000000001');rollback;")
 check('stop without a tick still pauses rule and withdraws delegate','begin;'+inside+closing+"select not periodic_enabled and delegated_actor_id is null and version=22 from public.operation_automation_settings where org_id="+lit(org)+';rollback;')
 check('revoked owner cannot prevent durable global stop','begin;'+inside+f"update public.memberships set revoked_at=clock_timestamp() where org_id='{org}' and user_id='{actor}';"+closing+"select not (select enabled from operation_automation_trigger_private.control) and not (select admitted from operation_automation_trigger_private.organizations) and not exists(select 1 from cron.job where jobname in ('geofield-preview-materialize-v1','geofield-preview-candidate-stop-v1') and active);rollback;")
 # Force a deterministic source failure AFTER activation: the cycle and effect roll back together.
 check('source revocation after start produces zero materializations','begin;'+inside+f"update public.memberships set revoked_at=clock_timestamp() where org_id='{org}' and user_id='{actor}';"+entry+"select coalesce((operation_automation_trigger_private.run_tick()->>'materializations')::int,0)=0;rollback;")
 unchanged=['public.operation_automation_jobs','public.operation_automation_executions']
 before={t:digest(t) for t in unchanged}
 old_rules=digest('public.operation_automation_recurrences');old_ticks=digest('operation_automation_trigger_private.ticks');old_events=digest('operation_automation_trigger_private.events')
 old_schedules=digest('public.operation_automation_schedules');old_policy=digest('public.operation_automation_settings_events')
 counts={t:int(good('select count(*) from '+t)) for t in ['public.operation_automation_recurrences','public.operation_automation_schedules','public.operation_automation_occurrences','operation_automation_trigger_private.ticks']}
 old_pilot=prior
 good(start)
 check('new pilot generation and hard budgets','select pilot_id<>'+lit(old_pilot)+' and max_pilot_cycles=1 and max_pilot_materializations=1 from operation_automation_trigger_private.control')
 check('uncertain response requires recovery not replay',start,'55000')
 print('Observing one REAL local pg_cron minute and automatic cleanup',flush=True)
 expect('automatic closure',wait("select not exists(select 1 from cron.job where jobname in ('geofield-preview-materialize-v1','geofield-preview-candidate-stop-v1') and active)"))
 final=json.loads(good(observe));current=final['control']['pilot_id'];ticks=[t for t in final['ticks'] if t['pilot_id']==current]
 expect('one completed tick one materialization',len(ticks)==1 and ticks[0]['status']=='completed' and ticks[0]['accepted_cycles']==1 and ticks[0]['materializations']==1)
 tick=ticks[0];cycles=[c for c in final['cycles'] if c['id']==tick['cycle_id']]
 expect('one completed coordinator cycle item',len(cycles)==1 and cycles[0]['status']=='completed' and cycles[0]['items']==1)
 turns=[p for p in final['page_turns'] if p['cycle_id']==tick['cycle_id']]
 expect('examined only pilot rule',len(turns)==1 and turns[0]['examined_rule_ids']==[final['pilot_rule']['id']])
 expect('rule paused and same date range',final['pilot_rule']['status']=='paused' and final['pilot_rule']['version']==3 and final['pilot_rule']['starts_on']==final['pilot_rule']['ends_on'])
 expect('one schedule cancelled no dispatch',len(final['pilot_effects'])==1 and final['pilot_effects'][0]['status']=='cancelled' and final['pilot_effects'][0]['version']==2 and final['pilot_effects'][0]['dispatched_job_id'] is None)
 expect('policy22 no delegate with original quotas',final['policy']==dict(version='22',enabled=False,emergency_stop=False,delegate=None,expires=None,min_interval=300,max_hour=1,max_candidates=1,max_daily=1))
 expect('all entry gates closed',not final['control']['enabled'] and not final['admission']['admitted'] and all(not j['active'] for j in final['jobs']) and final['unfinished_runs']==0)
 expect('no jobs or report executions added',{t:digest(t) for t in unchanged}==before)
 expect('old rules unchanged',digest('public.operation_automation_recurrences',"operation_id<>'7f1c0000-0000-4000-8000-000000000001'")==old_rules)
 expect('old tick unchanged',digest('operation_automation_trigger_private.ticks','pilot_id='+lit(old_pilot))==old_ticks)
 expect('private configuration history retained',digest('operation_automation_trigger_private.events','version<=3')==old_events)
 expect('policy history retained',digest('public.operation_automation_settings_events','version<=18')==old_policy)
 expect('prior schedules retained',digest('public.operation_automation_schedules',"id not in(select schedule_id from public.operation_automation_occurrences where recurrence_id="+lit(final['pilot_rule']['id'])+')')==old_schedules)
 for t,n in counts.items():expect('exactly one new '+t,int(good('select count(*) from '+t))==n+1)
 snapshot=good('select jsonb_build_array((select version from operation_automation_trigger_private.control),(select version from operation_automation_trigger_private.organizations),(select count(*) from operation_automation_trigger_private.events),(select count(*) from public.operation_automation_recurrence_operations),(select count(*) from public.operation_automation_schedule_operations))')
 good(stop);good(stop)
 expect('repeated stop creates no additional audit',good('select jsonb_build_array((select version from operation_automation_trigger_private.control),(select version from operation_automation_trigger_private.organizations),(select count(*) from operation_automation_trigger_private.events),(select count(*) from public.operation_automation_recurrence_operations),(select count(*) from public.operation_automation_schedule_operations))')==snapshot)
 prefix="set request.jwt.claims='{\"role\":\"service_role\"}';"
 contract=json.loads(good(prefix+f"select jsonb_build_object('status',public.read_operation_automation_trigger('{org}','{actor}'),'history',public.read_operation_automation_trigger('{org}','{actor}','history'),'detail',public.read_operation_automation_trigger('{org}','{actor}','detail','{tick['id']}'),'policy',public.read_operation_automation_settings('{org}','{actor}',null))"))
 (out/'GEOFIELD_AUTOMATION_STAGE7LF_CANDIDATE_LOCAL_CONTRACT.json').write_text(json.dumps(contract,indent=2)+'\n',encoding='utf-8')
 (out/'GEOFIELD_AUTOMATION_STAGE7LF_CANDIDATE_LOCAL_FINAL.json').write_text(json.dumps(final,indent=2)+'\n',encoding='utf-8')
 report=dict(stage='7L-F candidate preparation',passed=len(checks),failed=0,checks=checks,network='none',pg_cron='1.6.4',real_local_scheduler=True,remote_activated=False,synthetic_fixture='Local org/actor/template/prior pilot/hash substitution and aging of previous admission only; remote review scripts contain neither aging nor trigger disable.')
 (out/'GEOFIELD_AUTOMATION_STAGE7LF_CANDIDATE_TESTS.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf-8')
 print(json.dumps(dict(passed=len(checks),failed=0)),flush=True)
finally:
 good(stop)
 good('alter user postgres superuser',user='supabase_admin')
