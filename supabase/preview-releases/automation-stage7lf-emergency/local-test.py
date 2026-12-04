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
def local(s):return s.replace('5500b0ab-fa37-4232-89ae-31d70ccc56a9',org).replace('e0075bde-e518-4898-aabe-c34ecc3deb29',actor).replace('85a08c33-5107-437f-bb48-3b2711ad30ba',prior)
start=local((folder/'start.sql').read_text(encoding='utf-8'));clear=local((folder/'clear.sql').read_text(encoding='utf-8'));stop=local((folder/'stop.sql').read_text(encoding='utf-8'));observe=local((folder/'observe.sql').read_text(encoding='utf-8'))
inside=start.replace('BEGIN ISOLATION LEVEL SERIALIZABLE;','',1).rsplit('COMMIT;',1)[0];closing=stop.replace('BEGIN;','',1).rsplit('COMMIT;',1)[0]
clearing=clear.replace('BEGIN ISOLATION LEVEL SERIALIZABLE;','',1).rsplit('COMMIT;',1)[0]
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
  check(role+' start denied','set role '+role+';'+start,'42501')
  check(role+' clear denied','set role '+role+';'+clear,'42501')
  check(role+' close denied','set role '+role+';'+stop,'42501')
 check('wrong policy rejects','begin;'+inside.replace('policy.version<>26','policy.version<>25'),'55000')
 check('wrong owner rejects','begin;'+inside.replace(actor,'20000000-0000-4000-8000-000000000003'),'42501')
 check('wrong prior generation rejects','begin;'+inside.replace(prior,'00000000-0000-4000-8000-000000000099'),'55000')
 check('cut is on and permission off at commit boundary','begin;'+inside+"select version=29 and emergency_stop and not periodic_enabled from public.operation_automation_settings;rollback;")
 check('unchanged runner metadata and zero effect caps','begin;'+inside+"select operation_automation_trigger_private.scheduler_state()='{\"installed\":true,\"active\":true,\"verified\":true}'::jsonb and (select max_pilot_cycles=1 and max_pilot_materializations=0 from operation_automation_trigger_private.control);rollback;")
 check('enable while cut is latched rejected','begin;'+inside+f"select public.write_operation_automation_settings('{org}','{actor}','{uuid.uuid4()}','{{\"action\":\"enable\",\"expected_version\":\"29\",\"reason\":\"Local forbidden enable\"}}');",'PT409')
 check('old generation delegated acquisition rejected','begin;'+inside+f"select public.write_operation_automation_delegated_cycle('{org}','{actor}','{uuid.uuid4()}',28,'{{\"action\":\"acquire\"}}');",'PT409')
 check('runner rejects under cut before acquisition','begin;'+inside+entry+"select (operation_automation_trigger_private.run_tick()->>'result_code')='policy_disabled';rollback;")
 check('clear before first tick rejected','begin;'+inside+clearing,'55000')
 check('early closure removes delegate and preserves disabled state','begin;'+inside+closing+"select version=31 and not periodic_enabled and not emergency_stop and delegated_actor_id is null from public.operation_automation_settings;rollback;")
 check('deadline supervisor closes without any tick','begin;'+inside.replace("deadline:=opened+interval '3 minutes'","deadline:=opened+interval '2 seconds'")+"select pg_sleep(2.2);do $$declare cmd text;begin select command into cmd from cron.job where jobname='geofield-preview-emergency-stop-v1';execute substring(cmd from position('DO $watch$' in cmd));end$$;select not (select enabled from operation_automation_trigger_private.control) and (select version=31 and delegated_actor_id is null from public.operation_automation_settings);rollback;")
 check('owner revocation cannot prevent durable global close','begin;'+inside+f"update public.memberships set revoked_at=clock_timestamp() where org_id='{org}' and user_id='{actor}';"+closing+"select not (select enabled from operation_automation_trigger_private.control) and not exists(select 1 from cron.job where jobname like 'geofield-preview-%' and active);rollback;")
 unchanged=['public.operation_automation_jobs','public.operation_automation_schedules','public.operation_automation_occurrences','public.operation_automation_executions','public.operation_automation_recurrences','public.operation_automation_cycles','public.operation_automation_delegated_cycles','public.operation_automation_page_turns']
 before={t:digest(t) for t in unchanged};old_ticks=digest('operation_automation_trigger_private.ticks');old_policy=digest('public.operation_automation_settings_events');old_events=digest('operation_automation_trigger_private.events')
 good(start);pilot=good('select pilot_id from operation_automation_trigger_private.control')
 check('replaying start cannot rearm',start,'55000')
 print('Observing real cron rejection under emergency cut',flush=True)
 expect('first actual tick',wait('select count(*)=1 from operation_automation_trigger_private.ticks where pilot_id='+lit(pilot)))
 first=json.loads(good(observe));new=[t for t in first['ticks'] if t['pilot_id']==pilot]
 expect('actual cut tick skipped with zero effects',len(new)==1 and new[0]['status']=='skipped' and new[0]['result_code']=='policy_disabled' and new[0]['accepted_cycles']==0 and new[0]['materializations']==0 and new[0]['cycle_id'] is None)
 expect('cut remains latched until supervised clear',first['policy']['emergency_stop'] and not first['policy']['enabled'] and first['policy']['version']=='29')
 expect('all business data unchanged after first tick',{t:digest(t) for t in unchanged}==before)
 expect('principal paused after finished tick',wait("select not active from cron.job where jobname='geofield-preview-materialize-v1'",15))
 check('conflicting admission blocks clear','begin;update operation_automation_trigger_private.organizations set version=version+1,blocked=true,reason=\'Local conflict\';'+clearing,'55000')
 good(clear)
 check('clearing does not re-enable policy',"select version=30 and not periodic_enabled and not emergency_stop from public.operation_automation_settings")
 marker=digest('operation_automation_trigger_private.events');good(clear)
 expect('clear replay does not add audit',digest('operation_automation_trigger_private.events')==marker)
 print('Observing real second rejection after clearing, then automatic closure',flush=True)
 expect('automatic complete close',wait("select not exists(select 1 from cron.job where jobname in('geofield-preview-materialize-v1','geofield-preview-emergency-stop-v1') and active)"))
 final=json.loads(good(observe));ticks=[t for t in final['ticks'] if t['pilot_id']==pilot];ticks.sort(key=lambda t:t['slot_at'])
 expect('two skipped ticks both policy_disabled',len(ticks)==2 and all(t['status']=='skipped' and t['result_code']=='policy_disabled' for t in ticks))
 expect('zero accepted cycles and zero materializations',all(t['accepted_cycles']==0 and t['materializations']==0 and t['cycle_id'] is None for t in ticks))
 expect('all business data unchanged including admissions and page turns',{t:digest(t) for t in unchanged}==before)
 expect('policy31 no cut no delegate original quotas',final['policy']==dict(version='31',enabled=False,emergency_stop=False,delegate=None,expires=None,min_interval=300,max_hour=1,max_candidates=1,max_daily=1))
 expect('closed global and admission, no failures',not final['control']['enabled'] and not final['admission']['admitted'] and not final['admission']['blocked'] and final['admission']['consecutive_failures']==0)
 expect('both cron jobs inactive and no unfinished run',all(not j['active'] for j in final['jobs']) and final['unfinished_runs']==0)
 expect('old tick history retained',digest('operation_automation_trigger_private.ticks','pilot_id<>'+lit(pilot))==old_ticks)
 expect('old policy history retained',digest('public.operation_automation_settings_events','version<=26')==old_policy)
 expect('old private config retained',digest('operation_automation_trigger_private.events','version<=11')==old_events)
 check('five audited policy operations',"select count(*)=5 from public.operation_automation_settings_operations where operation_id::text like '7f2e0000-%'")
 snap=digest('operation_automation_trigger_private.events');good(stop);good(stop);good(clear)
 expect('close and clear replay never reactivates',digest('operation_automation_trigger_private.events')==snap and good("select not exists(select 1 from cron.job where jobname like 'geofield-preview-%' and active)")=='t')
 prefix="set request.jwt.claims='{\"role\":\"service_role\"}';"
 contract=json.loads(good(prefix+f"select jsonb_build_object('status',public.read_operation_automation_trigger('{org}','{actor}'),'history',public.read_operation_automation_trigger('{org}','{actor}','history'),'cut',public.read_operation_automation_trigger('{org}','{actor}','detail','{ticks[0]['id']}'),'detail',public.read_operation_automation_trigger('{org}','{actor}','detail','{ticks[1]['id']}'),'policy',public.read_operation_automation_settings('{org}','{actor}',null))"))
 for name,value in [('LOCAL_CUT',first),('LOCAL_FINAL',final),('LOCAL_CONTRACT',contract)]:
  (out/('GEOFIELD_AUTOMATION_STAGE7LF_EMERGENCY_'+name+'.json')).write_text(json.dumps(value,indent=2)+'\n',encoding='utf-8')
 report=dict(stage='7L-F emergency cut/clear-disabled preparation',passed=len(checks),failed=0,checks=checks,network='none',pg_cron='1.6.4',real_local_scheduler=True,remote_activated=False,synthetic_fixture='Only local org/actor/prior-pilot UUID substitution. Deadline shortened only in rolled-back negative/closure test; no history aging or trigger bypass.')
 (out/'GEOFIELD_AUTOMATION_STAGE7LF_EMERGENCY_TESTS.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf-8')
 print(json.dumps(dict(passed=len(checks),failed=0)),flush=True)
finally:
 good(stop)
