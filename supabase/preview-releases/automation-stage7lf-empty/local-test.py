from pathlib import Path
import subprocess,json,sys,time,uuid
folder=Path(__file__).resolve().parent;out=Path(sys.argv[1]);container='geofield-stage7lf-pilot-local'
assert subprocess.check_output(['docker','inspect','--format','{{.HostConfig.NetworkMode}}',container],text=True).strip()=='none'
org='10000000-0000-4000-8000-000000000001';actor='20000000-0000-4000-8000-000000000001'
def local(s):return s.replace('5500b0ab-fa37-4232-89ae-31d70ccc56a9',org).replace('e0075bde-e518-4898-aabe-c34ecc3deb29',actor)
def sql(q,user='postgres'):
 return subprocess.run(['docker','exec','-i',container,'psql','-X','-qAt','-U',user,'-d','postgres','-v','ON_ERROR_STOP=1','-v','VERBOSITY=verbose'],input=q,text=True,capture_output=True,timeout=30)
def good(q,user='postgres'):
 r=sql(q,user)
 if r.returncode:raise RuntimeError(r.stderr)
 return r.stdout.strip()
def lit(v):return "'"+str(v).replace("'","''")+"'"
prefix="set request.jwt.claims='{\"role\":\"service_role\"}';"
def sw(c):return good(prefix+f"select public.write_operation_automation_settings('{org}','{actor}','{uuid.uuid4()}',{lit(json.dumps(c))}::jsonb)")
for _ in range(40):
 if sql('select 1').returncode==0:break
 time.sleep(.25)
if good("select count(*) from cron.job where jobname='geofield-preview-materialize-v1'")=='0':
 good((folder.parent/'automation-stage7lfd/proposed.sql').read_text(encoding='utf-8'))
else:
 assert json.loads(good('select operation_automation_trigger_private.scheduler_state()'))==dict(installed=True,active=False,verified=True)
if good('select count(*) from public.operation_automation_settings')=='0':
 sw(dict(action='initialize',reason='Local empty pilot fixture'))
 for v in range(1,14):
  sw(dict(action='configure',expected_version=str(v),reason='Local empty pilot fixture',delegated_actor_id=None,delegation_expires_at=None,
   min_cycle_interval_seconds=300,max_cycles_per_hour=1 if v%2 else 2,max_candidates_per_cycle=1,max_materializations_per_utc_day=1))
main=good("select jobid from cron.job where jobname='geofield-preview-materialize-v1'")
other=good("select cron.schedule_in_database('local-empty-unrelated','0 0 1 1 *','select 42',current_database(),NULL,false)")
prior_job=good('select to_jsonb(j) from cron.job j where jobid='+other)
start=local((folder/'start.sql').read_text(encoding='utf-8'));stop=local((folder/'stop.sql').read_text(encoding='utf-8'));observe=local((folder/'observe.sql').read_text(encoding='utf-8'))
inside=start.replace('BEGIN ISOLATION LEVEL SERIALIZABLE;','',1).rsplit('COMMIT;',1)[0]
stop_inside=stop.replace('BEGIN;','',1).rsplit('COMMIT;',1)[0]
entry="set statement_timeout='15s';set lock_timeout='2s';set geofield.project_ref='mujwsfhkocsuuahlrssn';"
checks=[]
def expect(n,b):
 checks.append({'name':n,'passed':bool(b)})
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
good('alter user postgres nosuperuser',user='supabase_admin')
unchanged=['operation_automation_jobs','operation_automation_schedules','operation_automation_occurrences','operation_automation_executions','operation_automation_recurrences']
def hashes():return {t:good("select md5(coalesce(string_agg(to_jsonb(t)::text,'' order by to_jsonb(t)::text),'')) from "+t+' t') for t in unchanged}
before=hashes();history_before=good("select md5(string_agg(to_jsonb(e)::text,'' order by version)) from operation_automation_settings_events e")
try:
 for r in ['anon','authenticated','service_role']:
  check(r+' cannot start pilot','set role '+r+';'+start,'42501')
  check(r+' cannot close pilot','set role '+r+';'+stop,'42501')
 check('stale policy is rejected',start.replace('policy.version<>14','policy.version<>13'),'55000')
 check('wrong actor is rejected',start.replace(actor,'20000000-0000-4000-8000-000000000003'),'42501')
 check('empty direct cycle closes with zero effects',"begin;"+inside+entry+"select (operation_automation_trigger_private.run_tick()->>'status')='completed';rollback;")
 check('closure revokes and disables','begin;'+inside+stop_inside+f"select not periodic_enabled and delegated_actor_id is null and version=18 from public.operation_automation_settings where org_id='{org}';rollback;")
 # Revocation must never make the global/scheduler stop roll back.
 check('revoked owner still closes global and cron gates','begin;'+inside+f"update public.memberships set revoked_at=clock_timestamp() where org_id='{org}' and user_id='{actor}';"+stop_inside+"select not (select enabled from operation_automation_trigger_private.control) and not (select admitted from operation_automation_trigger_private.organizations) and not (select active from cron.job where jobid="+main+');rollback;')
 # A future candidate introduced after the preflight cannot materialize with a zero cap.
 template=good('select id from operation_automation_jobs limit 1')
 due=good("select to_char((clock_timestamp()+interval '10 minutes') at time zone 'UTC','HH24:MI:SS')")
 date=good("select ((clock_timestamp()+interval '10 minutes') at time zone 'UTC')::date")
 command=dict(action='create',template_job_id=template,cadence='daily',iso_weekday=None,time_zone='UTC',local_time=due,starts_on=date,ends_on=date,window_minutes=60,dst_policy='skip_gap_once_earlier',missed_policy='skip')
 rule=f"do $$declare r jsonb;begin r:=public.write_operation_automation_recurrence('{org}','{actor}','{uuid.uuid4()}',{lit(json.dumps(command))}::jsonb);perform public.write_operation_automation_recurrence('{org}','{actor}','{uuid.uuid4()}',jsonb_build_object('action','activate','recurrence_id',r#>>'{{recurrence,id}}','expected_version','1'));end$$;"
 check('active rule at start rejected','begin;'+prefix+rule+inside,'55000')
 check('late candidate rolls back before any materialization','begin;'+inside+rule+entry+"select (operation_automation_trigger_private.run_tick()->>'result_code')='pilot_effect_budget' and not exists(select 1 from public.operation_automation_occurrences) and not exists(select 1 from public.operation_automation_cycles);rollback;")
 expect('negative tests preserve policy version14',good(f"select version from operation_automation_settings where org_id='{org}'")=='14')
 # Synthetic LOCAL old infrastructure run must not close the new pilot early.
 good("insert into cron.job_run_details(jobid,status,start_time,end_time,username,database) values("+main+",'succeeded',clock_timestamp()-interval '2 minutes',clock_timestamp()-interval '119 seconds','postgres','postgres')",user='supabase_admin')
 check('old infrastructure history exists before new pilot',"select count(*)=1 from cron.job_run_details where jobid="+main)
 good(start)
 check('hard budgets one cycle zero materializations',"select max_pilot_cycles=1 and max_pilot_materializations=0 from operation_automation_trigger_private.control")
 check('only target organization admitted',"select count(*)=1 and bool_and(org_id='"+org+"' and admitted and max_pilot_cycles=1 and max_pilot_materializations=0) from operation_automation_trigger_private.organizations")
 check('delegation bounded three minutes',f"select version=16 and delegated_actor_id='{actor}' and periodic_enabled and delegation_expires_at<=clock_timestamp()+interval '3 minutes' from operation_automation_settings where org_id='{org}'")
 check('lost response must recover without replay',start,'55000')
 print('observing real local coordinator minute and automatic full cleanup',flush=True)
 expect('automatic stop completes',wait("select not exists(select 1 from cron.job where jobname in ('geofield-preview-materialize-v1','geofield-preview-empty-page-stop-v1') and active)"))
 final=json.loads(good(observe));tick=final['ticks'][0]
 expect('one completed tick',len(final['ticks'])==1 and tick['status']=='completed' and tick['accepted_cycles']==1 and tick['materializations']==0)
 expect('one completed empty coordinator cycle',len(final['cycles'])==1 and final['cycles'][0]['status']=='completed' and final['cycles'][0]['items']==0)
 expect('empty examined page is durably recorded',len(final['page_turns'])==1 and final['page_turns'][0]['examined_rule_ids']==[])
 expect('delegation removed and original limits restored',final['policy']==dict(version='18',enabled=False,emergency_stop=False,delegate=None,expires=None,min_interval=300,max_hour=1,max_candidates=1,max_daily=1))
 expect('global and admission closed',not final['control']['enabled'] and not final['admission']['admitted'])
 expect('both cron jobs inactive and none unfinished',all(not j['active'] for j in final['jobs']) and final['unfinished_runs']==0)
 expect('zero changes to source effects and reports',hashes()==before)
 expect('historical settings receipts preserved',good("select md5(string_agg(to_jsonb(e)::text,'' order by version)) from operation_automation_settings_events e where version<=14")==history_before)
 check('exactly four audited policy operations',"select count(*)=4 from operation_automation_settings_operations where operation_id::text like '7f0e0000-%'")
 versions=good('select jsonb_build_array((select version from operation_automation_trigger_private.control),(select version from operation_automation_trigger_private.organizations),(select count(*) from operation_automation_trigger_private.events))')
 good(stop);good(stop)
 expect('recovery close is repeatable without new audit',good('select jsonb_build_array((select version from operation_automation_trigger_private.control),(select version from operation_automation_trigger_private.organizations),(select count(*) from operation_automation_trigger_private.events))')==versions)
 expect('unrelated job unchanged',good('select to_jsonb(j) from cron.job j where jobid='+other)==prior_job)
 contract=json.loads(good(prefix+f"select jsonb_build_object('status',public.read_operation_automation_trigger('{org}','{actor}'),'history',public.read_operation_automation_trigger('{org}','{actor}','history'),'detail',public.read_operation_automation_trigger('{org}','{actor}','detail','{tick['id']}'),'policy',public.read_operation_automation_settings('{org}','{actor}',null))"))
 (out/'GEOFIELD_AUTOMATION_STAGE7LF_EMPTY_LOCAL_CONTRACT.json').write_text(json.dumps(contract,indent=2)+'\n',encoding='utf-8')
 (out/'GEOFIELD_AUTOMATION_STAGE7LF_EMPTY_LOCAL_FINAL.json').write_text(json.dumps(final,indent=2)+'\n',encoding='utf-8')
 report={'stage':'7L-F empty coordinator preparation','passed':len(checks),'failed':0,'checks':checks,'real_local_pg_cron':'1.6.4','network':'none','real_local_scheduler':True,'synthetic_prior_infrastructure_run':True,'uuid_substitution':'Synthetic local org/owner only. Reviewed production SQL unchanged.','remote_activated':False}
 (out/'GEOFIELD_AUTOMATION_STAGE7LF_EMPTY_TESTS.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf-8')
 print(json.dumps({'passed':len(checks),'failed':0}),flush=True)
finally:
 good(stop)
 good('alter user postgres superuser',user='supabase_admin')
