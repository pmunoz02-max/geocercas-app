from pathlib import Path
import subprocess,json,sys,time,re
folder=Path(__file__).resolve().parent;out=Path(sys.argv[1]);container='geofield-stage7lf-pilot-local'
assert subprocess.check_output(['docker','inspect','--format','{{.HostConfig.NetworkMode}}',container],text=True).strip()=='none'
def sql(q,user='postgres'):
 return subprocess.run(['docker','exec','-i',container,'psql','-X','-qAt','-U',user,'-d','postgres','-v','ON_ERROR_STOP=1','-v','VERBOSITY=verbose'],input=q,text=True,capture_output=True,timeout=25)
def good(q,user='postgres'):
 r=sql(q,user)
 if r.returncode:raise RuntimeError(r.stderr)
 return r.stdout.strip()
def lit(v):return "'"+str(v).replace("'","''")+"'"
checks=[]
def expect(n,ok):
 checks.append({'name':n,'passed':bool(ok)})
 if not ok:raise AssertionError(n)
def denied(n,q,code):
 r=sql(q)
 if r.returncode==0 or code not in r.stderr:print(r.stdout,r.stderr,flush=True)
 expect(n,r.returncode!=0 and code in r.stderr)
def wait(q,timeout=90):
 end=time.monotonic()+timeout
 while time.monotonic()<end:
  if good(q)=='t':return True
  time.sleep(.5)
 return False
activate=(folder/'activate-infrastructure.sql').read_text(encoding='utf-8');stop=(folder/'stop-infrastructure.sql').read_text(encoding='utf-8');observe=(folder/'observe-infrastructure.sql').read_text(encoding='utf-8')
good((folder.parent/'automation-stage7lfd/proposed.sql').read_text(encoding='utf-8'))
main=good("select jobid from cron.job where jobname='geofield-preview-materialize-v1'")
main_command=good('select command from cron.job where jobid='+main)
other=good("select cron.schedule_in_database('local-pilot-unrelated','0 0 1 1 *','select 42',current_database(),NULL,false)")
other_before=good('select to_jsonb(j) from cron.job j where jobid='+other)
good('alter user postgres nosuperuser;',user='supabase_admin')
tables=['operation_automation_jobs','operation_automation_schedules','operation_automation_occurrences','operation_automation_cycles','operation_automation_settings','operation_automation_trigger_private.control','operation_automation_trigger_private.organizations','operation_automation_trigger_private.events','operation_automation_trigger_private.ticks','operation_automation_trigger_private.position']
def digest():
 return {t:good("select md5(coalesce(string_agg(to_jsonb(t)::text,'' order by to_jsonb(t)::text),'')) from "+t+' t') for t in tables}
before=digest()
try:
 expect('limited postgres uses real extension',good("select not rolsuper from pg_roles where rolname='postgres'")=='t')
 for role in ['anon','authenticated','service_role']:
  denied(role+' activation denied','set role '+role+';'+activate,'42501')
  denied(role+' stop denied','set role '+role+';'+stop,'42501')
 denied('unexpected control row rejected',"begin;insert into operation_automation_trigger_private.control(reason) values('Synthetic local');"+activate.replace('BEGIN ISOLATION LEVEL SERIALIZABLE;','',1),'55000')
 denied('existing stop job rejected',"begin;select cron.schedule_in_database('geofield-preview-materialize-pilot-stop-v1','5 seconds','select 1',current_database(),NULL,false);"+activate.replace('BEGIN ISOLATION LEVEL SERIALIZABLE;','',1),'55000')
 expect('failed preparations preserve inactive main',good('select not active from cron.job where jobid='+main)=='t')
 result=sql(activate)
 if result.returncode:raise RuntimeError(result.stderr)
 expect('activation succeeds for limited postgres',True)
 stop_id=good("select jobid from cron.job where jobname='geofield-preview-materialize-pilot-stop-v1'")
 stop_command=good('select command from cron.job where jobid='+stop_id)
 expect('durable stop checks five seconds and deadline',good('select active and schedule=\'5 seconds\' from cron.job where jobid='+stop_id)=='t' and 'clock_timestamp()>=' in stop_command)
 denied('lost response must recover instead of reactivation',activate,'55000')
 expect('read-only recovery sees same jobs',json.loads(good(observe))['jobs'][0]['job_id']==main)
 print('observing exact local minute wakeup and automatic stop',flush=True)
 closed='select not exists(select 1 from cron.job where jobid in ('+main+','+stop_id+') and active)'
 expect('automatic stop follows actual minute run',wait(closed))
 expect('exactly one reserved run',good('select count(*) from cron.job_run_details where jobid='+main)=='1')
 expect('reserved command succeeds under real scheduler',good("select bool_and(status='succeeded') from cron.job_run_details where jobid="+main)=='t')
 expect('main command and schedule unchanged',good('select command from cron.job where jobid='+main)==main_command and good('select schedule from cron.job where jobid='+main)=='* * * * *')
 expect('no domain effects after actual scheduler',digest()==before)
 first_runs=json.loads(good('select jsonb_agg(to_jsonb(d)) from cron.job_run_details d where jobid='+main))
 # LOCAL ONLY deadline branch: eliminate the finished-run predicate and expire the stop.
 expired=re.sub(r"clock_timestamp\(\)>='[^']+'", "clock_timestamp()>='2000-01-01T00:00:00Z'",stop_command)
 expired=expired.replace('WHERE jobid='+main+' AND start_time','WHERE jobid=-1 AND start_time')
 good('select cron.alter_job('+stop_id+',command:='+lit(expired)+',active:=true);select cron.alter_job('+main+',active:=true)')
 expect('deadline stops without a matching result',wait(closed,15))
 expect('expired stop preserves domain',digest()==before)
 # LOCAL ONLY failed-run branch, restoring the exact production command afterwards.
 opened=good("select clock_timestamp()::text")
 failure_watch=re.sub(r"start_time>='[^']+'",'start_time>='+lit(opened),stop_command)
 good('select cron.alter_job('+main+",schedule:='1 second',command:='select 1/0',active:=true);select cron.alter_job("+stop_id+',command:='+lit(failure_watch)+',active:=true)')
 expect('failed attempt also stops automatically',wait(closed,20))
 expect('failure branch observed real error',good("select exists(select 1 from cron.job_run_details where jobid="+main+" and status='failed' and return_message like '%division by zero%')")=='t')
 good('select cron.alter_job('+main+",schedule:='* * * * *',command:="+lit(main_command)+');select cron.alter_job('+stop_id+',command:='+lit(stop_command)+')')
 good(stop);good(stop)
 expect('manual stop is repeatable and leaves both inactive',good(closed)=='t')
 expect('unrelated job retained exactly',good('select to_jsonb(j) from cron.job j where jobid='+other)==other_before)
 expect('all domain hashes preserved',digest()==before)
 expect('metadata valid after stop',json.loads(good('select operation_automation_trigger_private.scheduler_state()'))==dict(installed=True,active=False,verified=True))
 report={'stage':'7L-F pilot infrastructure preparation','passed':len(checks),'failed':0,'checks':checks,'pg_cron':'1.6.4','postgres':good('show server_version'),'network':'none','real_local_scheduler':True,'initial_exact_command_runs':first_runs,'failure_and_deadline_variants':'local only','remote_activation':False,'remote_delegation':False}
 (out/'GEOFIELD_AUTOMATION_STAGE7LF_PILOT_INFRA_TESTS.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf-8')
 print(json.dumps({'passed':len(checks),'failed':0}),flush=True)
finally:
 good(stop)
 good('alter user postgres superuser;',user='supabase_admin')
