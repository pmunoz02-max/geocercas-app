from pathlib import Path
import sys,json,uuid,subprocess,concurrent.futures
folder=Path(__file__).resolve().parent;out=Path(sys.argv[1])
# Only the existing network=none PostgreSQL test container.
container='geofield-stage7la-local'
assert subprocess.check_output(['docker','inspect','--format','{{.HostConfig.NetworkMode}}',container],text=True).strip()=='none'
subprocess.run(['docker','exec','-i',container,'psql','-X','-qAt','-U','postgres','-v','ON_ERROR_STOP=1'],input='DROP SCHEMA IF EXISTS operation_automation_trigger_private CASCADE;',text=True,capture_output=True,check=True)
base=folder.parent/'automation-stage7le/local-test.py';ns={'__file__':str(base),'__name__':'bootstrap'}
exec(compile(base.read_text(encoding='utf-8').split('\nprior=good(')[0],str(base),'exec'),ns)
good,sql,org,owner,admin,tracker,other,job,prefix,repo=[ns[k] for k in ['good','sql','org','owner','admin','tracker','other','job','prefix','repo']]
good((folder.parent/'automation-stage7le/proposed.sql').read_text(encoding='utf-8'))
good((folder.parent/'automation-stage7lfa/proposed.sql').read_text(encoding='utf-8'))
fingerprint="select md5(string_agg(pg_get_functiondef(oid),'' order by oid)) from pg_proc where pronamespace in ('public'::regnamespace,'operation_automation_private'::regnamespace,'operation_automation_trigger_private'::regnamespace)"
prior=good(fingerprint)
unchanged_query="select coalesce(jsonb_object_agg(oid::text,md5(pg_get_functiondef(oid))),'{}') from pg_proc where pronamespace in ('public'::regnamespace,'operation_automation_private'::regnamespace,'operation_automation_trigger_private'::regnamespace) and proname not in ('require_actor','require_recurrence_reader','guard_config','guard_tick')"
prior_unchanged=json.loads(good(unchanged_query))
migration=(folder/'proposed.sql').read_text(encoding='utf-8');rollback=(folder/'rollback-empty.sql').read_text(encoding='utf-8')
good(migration);good(rollback);assert good(fingerprint)==prior;good(migration)
assert json.loads(good(unchanged_query+' and oid in ('+','.join(prior_unchanged)+')'))==prior_unchanged
good((folder/'remote-readonly-checks.sql').read_text(encoding='utf-8'))
checks=[]
def expect(n,b):
 checks.append({'name':n,'passed':bool(b)})
 if not b:raise AssertionError(n)
def check(n,q,code=None):
 p=sql(q);ok=(p.returncode!=0 and code in p.stderr) if code else (p.returncode==0 and p.stdout.strip()=='t')
 if not ok:print(n,p.stdout,p.stderr,flush=True)
 expect(n,ok)
def literal(v):return "'"+json.dumps(v).replace("'","''")+"'::jsonb"
s='operation_automation_trigger_private.'
entry="set statement_timeout='15s';set lock_timeout='2s';set geofield.project_ref='mujwsfhkocsuuahlrssn';"
def run():return json.loads(good(entry+'select '+s+'run_tick()'))
def sw(c,o=org,a=owner):return good(prefix+f"select public.write_operation_automation_settings('{o}','{a}','{uuid.uuid4()}',{literal(c)})")
def policy(o=org):return json.loads(good(prefix+f"select public.read_operation_automation_settings('{o}','{owner}',null)"))['settings']
def init_policy(o=org):
 sw(dict(action='initialize',reason='Local trigger test'),o)
 expiry=good("select to_char((clock_timestamp()+interval '25 minutes') at time zone 'UTC','YYYY-MM-DD\"T\"HH24:MI:SS.US\"Z\"')")
 sw(dict(action='configure',expected_version=policy(o)['version'],reason='Local trigger test',delegated_actor_id=owner,delegation_expires_at=expiry,min_cycle_interval_seconds=300,max_cycles_per_hour=12,max_candidates_per_cycle=5,max_materializations_per_utc_day=100),o)
 sw(dict(action='enable',expected_version=policy(o)['version'],reason='Local trigger test'),o)
def age():
 # Synthetic local-only time fixtures. Never included in migration or remote scripts.
 good("begin;alter table "+s+"ticks disable trigger user;do $$declare r record;begin for r in select id from operation_automation_trigger_private.ticks order by slot_at loop update operation_automation_trigger_private.ticks set slot_at=slot_at-interval '1 day',started_at=started_at-interval '1 day',finished_at=finished_at-interval '1 day' where id=r.id;end loop;end$$;alter table "+s+"ticks enable trigger user;alter table operation_automation_delegated_cycles disable trigger user;update operation_automation_delegated_cycles set admitted_at=admitted_at-interval '2 hours';alter table operation_automation_delegated_cycles enable trigger user;alter table operation_automation_cycles disable trigger user;do $$declare r record;begin for r in select id from operation_automation_cycles order by slot_at loop update operation_automation_cycles set slot_at=slot_at-interval '1 day' where id=r.id;end loop;end$$;alter table operation_automation_cycles enable trigger user;commit")
def new_pilot():
 good("update "+s+"control set version=version+1,enabled=false,reason='Disable test pilot'")
 good("update "+s+"control set version=version+1,pilot_expires_at=clock_timestamp()+interval '20 minutes',reason='Renew local test pilot'")
 good("update "+s+"control set version=version+1,enabled=true,reason='Enable test pilot'")
def create_rule():
 due=good("select to_char((clock_timestamp()+interval '10 minutes') at time zone 'UTC','HH24:MI:SS')")
 date=good("select ((clock_timestamp()+interval '10 minutes') at time zone 'UTC')::date")
 c=dict(action='create',template_job_id=job,cadence='daily',iso_weekday=None,time_zone='UTC',local_time=due,starts_on=date,ends_on=date,window_minutes=60,dst_policy='skip_gap_once_earlier',missed_policy='skip')
 rid=json.loads(good(prefix+f"select public.write_operation_automation_recurrence('{org}','{owner}','{uuid.uuid4()}',{literal(c)})"))['recurrence']['id']
 good(prefix+f"select public.write_operation_automation_recurrence('{org}','{owner}','{uuid.uuid4()}',{literal(dict(action='activate',recurrence_id=rid,expected_version='1'))})")
 return rid
expect('compile rollback exact prior function hashes reapply',True)
expect('remote verification script compiles and passes on empty foundation locally',True)
check('global control must initialize disabled',"insert into "+s+"control(reason,enabled,pilot_expires_at) values('Invalid init',true,clock_timestamp()+interval '10 minutes')",'22023')
check('enrollment must initialize not admitted',f"insert into {s}organizations(org_id,reason,admitted,pilot_expires_at) values('{org}','Invalid init',true,clock_timestamp()+interval '10 minutes')",'22023')
check('missing project guard','set statement_timeout=15000;set lock_timeout=2000;select '+s+'run_tick()','42501')
check('unbounded statement rejected',"set geofield.project_ref='mujwsfhkocsuuahlrssn';select "+s+'run_tick()','22023')
expect('no control returns disabled',run()=={'status':'disabled'})
check('no config no ticks','select not exists(select 1 from '+s+'ticks)')
for role in ['anon','authenticated','service_role']:
 check(role+' cannot call runner','set role '+role+';'+entry+'select '+s+'run_tick()','42501')
 check(role+' cannot recover tick','set role '+role+';select '+s+"read_tick(date_trunc('minute',now()))",'42501')
 check(role+' cannot use trusted context','set role '+role+";set geofield.trigger_org='"+org+"';set geofield.trigger_actor='"+owner+"';select "+s+f"trusted_context('{org}','{owner}')",'42501')
check('no JWT no internal context actor denied',f"select operation_automation_private.require_actor('{org}','{owner}')",'42501')
check('project setting alone grants no actor',entry+f"select operation_automation_private.require_actor('{org}','{owner}')",'42501')
check('ordinary HTTP reader still rejects missing JWT',f"select public.read_operation_automation_recurrences('{org}','{owner}',null,null,20)",'42501')
good("insert into "+s+"control(reason,pilot_expires_at) values('Local trigger test',clock_timestamp()+interval '25 minutes')")
good("update "+s+"control set version=2,enabled=true,reason='Local enable'")
expect('no organizations yields idle tick',run()['status']=='idle')
age()
good("insert into "+s+"organizations(org_id,reason,pilot_expires_at) values('"+org+"','Local admit',clock_timestamp()+interval '25 minutes')")
good("update "+s+"organizations set version=2,admitted=true,reason='Local admit'")
expect('missing delegated policy skips',run()['result_code']=='policy_disabled')
age();init_policy()
first=run();expect('direct postgres no JWT completes empty cycle',first['status']=='completed' and first['materializations']==0 and first['accepted_cycles']==1)
expect('same minute replay exact receipt',run()==first)
expect('private read recovers same tick',json.loads(good('select '+s+f"read_tick('{first['slot_at']}')"))==first)
check('context does not leak to next session',entry+f"select operation_automation_private.require_actor('{org}','{owner}')",'42501')
check('no false HTTP identity persisted',"select coalesce(current_setting('request.jwt.claims',true),'')=''")
age()
second=run();expect('second cycle consumes pilot cap',second['status']=='completed')
age()
expect('third cycle blocked by pilot cap',run()['result_code']=='pilot_budget_exhausted')
age();new_pilot()
rid=create_rule()
positive=run();expect('one positive materialization completes',positive['status']=='completed' and positive['materializations']==1)
check('exact one schedule and occurrence','select (select count(*) from operation_automation_occurrences)=1 and (select count(*) from operation_automation_schedules)=1')
check('no reports or dispatch','select (select count(*) from operation_automation_jobs)=1 and (select count(*) from operation_automation_executions)=0 and not exists(select 1 from operation_automation_schedules where dispatched_job_id is not null)')
expect('positive replay does not repeat effects',run()==positive)
age();expect('global pilot effect cap enforced',run()['result_code']=='pilot_budget_exhausted')
check('cannot renew while enabled',"update "+s+"control set version=version+1,pilot_expires_at=clock_timestamp()+interval '15 minutes',reason='Invalid renewal'",'PT409')
check('rollback cannot erase history',rollback,'55000')
# Concurrent entry calls in the same minute: one new tick, other busy or exact replay.
age();new_pilot()
q=entry+'select '+s+'run_tick()'
before=int(good('select count(*) from '+s+'ticks'))
with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:results=list(pool.map(sql,[q,q]))
expect('concurrent runner calls succeed bounded',all(p.returncode==0 for p in results))
expect('concurrency one tick',int(good('select count(*) from '+s+'ticks'))==before+1)
# Failure injected after actual effect, inside the transaction: all domain writes must roll back.
age();new_pilot();create_rule()
before=good("select jsonb_build_array((select count(*) from operation_automation_cycles),(select count(*) from operation_automation_occurrences),(select count(*) from operation_automation_schedules),(select count(*) from operation_automation_page_turns))")
good("create function public.fail_trigger_test() returns trigger language plpgsql as $$begin raise exception 'Injected test failure';end$$;create trigger fail_test after insert on operation_automation_occurrences for each row execute function public.fail_trigger_test()")
failed=run()
expect('deterministic failure records needs attention',failed['status']=='needs_attention')
expect('failed cycle effects and page movement rolled back',good("select jsonb_build_array((select count(*) from operation_automation_cycles),(select count(*) from operation_automation_occurrences),(select count(*) from operation_automation_schedules),(select count(*) from operation_automation_page_turns))")==before)
check('organization blocked and audited','select blocked and consecutive_failures=1 from '+s+f"organizations where org_id='{org}'")
good('drop trigger fail_test on operation_automation_occurrences;drop function public.fail_trigger_test()')
age();expect('blocked organization not silently retried',run()['result_code']=='organization_blocked')
age()
unblock="update "+s+"organizations set version=version+1,blocked=false,consecutive_failures=0,reason='Local review' where org_id='"+org+"' and (blocked or consecutive_failures>0);"
def transactional_case(name,setup,expected):
 q='begin;'+entry+unblock+setup+'select '+s+'run_tick();rollback;'
 p=sql(q)
 if p.returncode:raise AssertionError(name+p.stderr)
 expect(name,json.loads(p.stdout.strip())['result_code']==expected)
transactional_case('revoked delegate rejected without work',f"update memberships set revoked_at=now() where org_id='{org}' and user_id='{owner}';",'execution_rejected')
transactional_case('inactive delegate rejected',f"update org_members set is_active=false where org_id='{org}' and user_id='{owner}';",'execution_rejected')
transactional_case('suspended organization rejected',f"update organizations set suspended=true where id='{org}';",'execution_rejected')
transactional_case('emergency stop skips new work',prefix+f"do $$begin perform public.write_operation_automation_settings('{org}','{owner}','{uuid.uuid4()}',"+literal(dict(action='emergency_stop',expected_version=policy()['version'],reason='Local cutoff'))+");end$$;set request.jwt.claims='';",'policy_disabled')
transactional_case('running cycle cannot be stolen',prefix+f"do $$begin perform public.write_operation_automation_cycle('{org}','{owner}','{uuid.uuid4()}',"+literal(dict(action='acquire'))+");end$$;set request.jwt.claims='';",'existing_running_cycle')
check('forged settings in gateway session cannot authorize',"begin;create role trigger_gateway;grant service_role to trigger_gateway;set session authorization trigger_gateway;set role service_role;"+entry+f"set geofield.trigger_org='{org}';set geofield.trigger_actor='{owner}';select public.read_operation_automation_recurrences('{org}','{owner}',null,null,20)",'42501')
check('wrong infrastructure project rejected',"set statement_timeout=15000;set lock_timeout=2000;set geofield.project_ref='production';select "+s+'run_tick()','42501')
check('unbounded lock timeout rejected',"set statement_timeout=15000;set lock_timeout=0;set geofield.project_ref='mujwsfhkocsuuahlrssn';select "+s+'run_tick()','22023')
check('invalid recovery slot rejected','select '+s+"read_tick('infinity')",'22023')
# Consecutive transient failures stop after three attempts, without retaining domain effects.
good(unblock)
good("create function public.fail_trigger_test() returns trigger language plpgsql as $$begin raise exception 'Local transient' using errcode='55P03';end$$;create trigger fail_test after insert on operation_automation_occurrences for each row execute function public.fail_trigger_test()")
for n in range(1,4):
 if n>1:age()
 r=run();expect('transient failure '+str(n)+' rolled back',r['status']=='retry_later' and r['accepted_cycles']==0)
 check('consecutive failure count '+str(n),'select consecutive_failures='+str(n)+' and blocked='+('true' if n==3 else 'false')+' from '+s+f"organizations where org_id='{org}'")
good('drop trigger fail_test on operation_automation_occurrences;drop function public.fail_trigger_test()')
age();expect('transient limit blocks further execution',run()['result_code']=='organization_blocked')
age();good(unblock)
before=good("select jsonb_build_array((select count(*) from operation_automation_cycles),(select count(*) from operation_automation_occurrences),(select count(*) from operation_automation_trigger_private.ticks),(select count(*) from operation_automation_page_turns))")
good("create function public.slow_trigger_test() returns trigger language plpgsql as $$begin perform pg_sleep(0.5);return new;end$$;create trigger slow_test after insert on operation_automation_occurrences for each row execute function public.slow_trigger_test()")
check('statement cancellation aborts complete tick',entry+"set statement_timeout='200ms';select "+s+'run_tick()','57014')
expect('timeout leaves no partial tick cycle effects or cursor',good("select jsonb_build_array((select count(*) from operation_automation_cycles),(select count(*) from operation_automation_occurrences),(select count(*) from operation_automation_trigger_private.ticks),(select count(*) from operation_automation_page_turns))")==before)
good('drop trigger slow_test on operation_automation_occurrences;drop function public.slow_trigger_test()')
transactional_case('minimum admission interval enforced',"alter table operation_automation_delegated_cycles disable trigger user;update operation_automation_delegated_cycles set admitted_at=clock_timestamp();alter table operation_automation_delegated_cycles enable trigger user;",'policy_budget_or_interval')
check('context restored inside same transaction','begin;'+entry+unblock+"do $$begin perform operation_automation_trigger_private.run_tick();if coalesce(current_setting('geofield.trigger_org',true),'')<>'' or coalesce(current_setting('geofield.trigger_actor',true),'')<>'' then raise exception 'context leaked';end if;end$$;select true;rollback")
# Local past-due rule fixture: six active rules, no future candidates today.
for _ in range(4):create_rule()
good("begin;alter table operation_automation_recurrences disable trigger user;update operation_automation_recurrences set local_time=((clock_timestamp()-interval '1 hour') at time zone 'UTC')::time,starts_on=(clock_timestamp() at time zone 'UTC')::date,ends_on=(clock_timestamp() at time zone 'UTC')::date;alter table operation_automation_recurrences enable trigger user;alter table operation_automation_page_positions disable trigger user;update operation_automation_page_positions set after_id=null;alter table operation_automation_page_positions enable trigger user;commit")
age();new_pilot()
visits=[]
for n in range(3):
 if n:age()
 if n==2:new_pilot()
 r=run();expect('past-due empty page '+str(n)+' completes',r['status']=='completed' and r['materializations']==0)
 visits.append(int(good('select cardinality(examined_rule_ids) from operation_automation_page_turns order by recorded_at desc limit 1')))
expect('six-rule periodic rotation 5 1 5 across pilot renewal',visits==[5,1,5])
third='10000000-0000-4000-8000-000000000003'
good(f"insert into organizations values('{third}',true,false)")
for oid in [other,third]:
 good(f"insert into {s}organizations(org_id,reason,pilot_expires_at) values('{oid}','Local org rotation',clock_timestamp()+interval '20 minutes')")
 good(f"update {s}organizations set version=2,admitted=true,reason='Local admission' where org_id='{oid}'")
org_visits=[]
for n in range(3):
 age();r=run();org_visits.append(r['org_id'])
expect('global organizations rotate through policy-disabled skips',org_visits==[other,third,org])
check('closed private helper grants',"select bool_and(not prosecdef and not has_function_privilege('anon',oid,'EXECUTE') and not has_function_privilege('authenticated',oid,'EXECUTE') and not has_function_privilege('service_role',oid,'EXECUTE')) from pg_proc where pronamespace='operation_automation_trigger_private'::regnamespace")
report={'stage':'7L-F-B','passed':len(checks),'failed':0,'checks':checks,'postgres':good('show server_version'),'network':'none','synthetic_local_aging':True,'real_concurrent_sessions':True,'remote_applied':False,'cron_installed':False}
(out/'GEOFIELD_AUTOMATION_STAGE7LFB_SQL_TESTS.json').write_text(json.dumps(report,indent=2),encoding='utf-8')
print(json.dumps({'passed':len(checks),'failed':0}))
