from pathlib import Path
import subprocess,json,sys,time,concurrent.futures
folder=Path(__file__).resolve().parent;out=Path(sys.argv[1]);container='geofield-stage7lfd-cron-managed-local'
assert subprocess.check_output(['docker','inspect','--format','{{.HostConfig.NetworkMode}}',container],text=True).strip()=='none'
def sql(q):
 return subprocess.run(['docker','exec','-i',container,'psql','-X','-qAt','-U','postgres','-v','ON_ERROR_STOP=1','-v','VERBOSITY=verbose'],input=q,text=True,capture_output=True,timeout=40)
def good(q):
 r=sql(q)
 if r.returncode:raise RuntimeError(r.stderr)
 return r.stdout.strip()
checks=[]
def expect(name,ok):
 checks.append({'name':name,'passed':bool(ok)})
 if not ok:raise AssertionError(name)
def check(name,q,code=None):
 r=sql(q);ok=(r.returncode!=0 and code in r.stderr) if code else (r.returncode==0 and r.stdout.strip()=='t')
 if not ok:print(name,r.stdout,r.stderr,flush=True)
 expect(name,ok)
def lit(v):return "'"+str(v).replace("'","''")+"'"
name='geofield-preview-materialize-v1';s='operation_automation_trigger_private.'
install=(folder/'proposed.sql').read_text(encoding='utf-8');rollback=(folder/'rollback.sql').read_text(encoding='utf-8')
cmd="SET statement_timeout='15s'; SET lock_timeout='2s'; SET geofield.project_ref='mujwsfhkocsuuahlrssn'; SELECT operation_automation_trigger_private.run_tick();"
fingerprint="select md5(string_agg(pg_get_functiondef(oid),'' order by oid)) from pg_proc where pronamespace in ('public'::regnamespace,'operation_automation_private'::regnamespace,'operation_automation_trigger_private'::regnamespace)"
prior=good(fingerprint)
other=good("select cron.schedule_in_database('local-unrelated','0 0 1 1 *','select 42',current_database(),'postgres',false)")
other_before=good('select to_jsonb(j) from cron.job j where jobid='+other)
good(install);jid=good('select jobid from cron.job where jobname='+lit(name))
expect('real pg_cron version matches Preview',good("select extversion from pg_extension where extname='pg_cron'")=='1.6.4')
check('created inactive without run history',f"select not active and not exists(select 1 from cron.job_run_details where jobid={jid}) from cron.job where jobid={jid}")
expect('read distinguishes inactive installed valid',json.loads(good('select '+s+'scheduler_state()'))==dict(installed=True,active=False,verified=True))
good((folder/'remote-readonly-checks.sql').read_text(encoding='utf-8'));expect('remote verification compiles against real extension',True)
good(install);expect('replay preserves job id',good('select jobid from cron.job where jobname='+lit(name))==jid)
with concurrent.futures.ThreadPoolExecutor() as pool:
 results=list(pool.map(lambda _:sql(install),range(2)))
expect('concurrent install no duplicate',all(r.returncode==0 or '55P03' in r.stderr for r in results) and good('select count(*) from cron.job where jobname='+lit(name))=='1')
expect('unrelated job unchanged',good('select to_jsonb(j) from cron.job j where jobid='+other)==other_before)
for field,value in [('command',"'select 1'"),('schedule',"'*/2 * * * *'"),('username',"'anon'"),('database',"'template1'"),('nodename',"'example.invalid'"),('nodeport','5433')]:
 check('conflicting '+field+' rejected','begin;update cron.job set '+field+'='+value+' where jobid='+jid+';'+install.replace('BEGIN ISOLATION LEVEL SERIALIZABLE;','',1),'55000')
 check('invalid '+field+' reported false','begin;update cron.job set '+field+'='+value+' where jobid='+jid+';select not ('+s+"scheduler_state()->>'verified')::boolean;rollback;")
check('active existing job never reset silently','begin;update cron.job set active=true where jobid='+jid+';'+install.replace('BEGIN ISOLATION LEVEL SERIALIZABLE;','',1),'55000')
check('rollback rejects active job','begin;update cron.job set active=true where jobid='+jid+';'+rollback.replace('BEGIN ISOLATION LEVEL SERIALIZABLE;','',1),'55000')
check('changed runner refuses installation',"begin;create or replace function "+s+"run_tick() returns jsonb language sql as $$select '{}'::jsonb$$;"+install.replace('BEGIN ISOLATION LEVEL SERIALIZABLE;','',1),'55000')
check('reader drift refuses installation',"begin;create or replace function "+s+"scheduler_state() returns jsonb language sql as $$select '{}'::jsonb$$;"+install.replace('BEGIN ISOLATION LEVEL SERIALIZABLE;','',1),'55000')
check('enabled control refuses installation',"begin;insert into "+s+"control(reason,pilot_expires_at) values('Local test',clock_timestamp()+interval '20 minutes');update "+s+"control set enabled=true,version=2,reason='Local enable';"+install.replace('BEGIN ISOLATION LEVEL SERIALIZABLE;','',1),'55000')
check('rollback refuses altered metadata','begin;update cron.job set command=\'select 1\' where jobid='+jid+';'+rollback.replace('BEGIN ISOLATION LEVEL SERIALIZABLE;','',1),'55000')
check('prior execution history requires review','begin;insert into cron.job_run_details(jobid,status) values('+jid+",'succeeded');"+rollback.replace('BEGIN ISOLATION LEVEL SERIALIZABLE;','',1),'55000')
for role in ['anon','authenticated','service_role']:
 check(role+' cannot install','set role '+role+';'+install,'42501')
 check(role+' cannot unschedule',f'set role {role};select cron.unschedule({jid})','42501')
 check(role+' cannot execute runner','set role '+role+';select '+s+'run_tick()','42501')
 check(role+' no cron catalog write',"select not has_table_privilege('"+role+"','cron.job','INSERT,UPDATE,DELETE,TRUNCATE')")
org='10000000-0000-4000-8000-000000000001';owner='20000000-0000-4000-8000-000000000001'
prefix="set request.jwt.claims='{\"role\":\"service_role\"}';"
state=json.loads(good(prefix+f"select public.read_operation_automation_trigger('{org}','{owner}')"))
expect('public authenticated contract installed but unauthorized',state['state']['scheduler_installed'] and state['state']['scheduler_verified'] and not state['state']['scheduler_active'] and not state['state']['authorization_ready'])
good(rollback);expect('rollback restores exact prior functions',good(fingerprint)==prior)
expect('rollback preserves unrelated job',good('select to_jsonb(j) from cron.job j where jobid='+other)==other_before)
expect('rollback no domain history created',good('select count(*) from '+s+'ticks')=='0')
# Simulate an independent infrastructure writer not using our advisory lock.
slow=install.replace('LOCK TABLE cron.job IN ACCESS SHARE MODE;',"LOCK TABLE cron.job IN ACCESS SHARE MODE; SELECT pg_sleep(3);")
with concurrent.futures.ThreadPoolExecutor() as pool:
 future=pool.submit(sql,slow)
 time.sleep(1)
 competitor=good("select cron.schedule_in_database("+lit(name)+",'* * * * *','select 99',current_database(),'postgres',false)")
 race=future.result()
expect('serializable installation does not overwrite independent writer',race.returncode!=0 and '40001' in race.stderr and good('select command from cron.job where jobid='+competitor)=='select 99')
good('select cron.unschedule('+competitor+')')
# Match Supabase: postgres is not a superuser and cron catalog is SELECT-only.
good("alter user postgres nosuperuser;")
try:
 limited=sql(install)
 if limited.returncode:print(limited.stderr,flush=True)
 expect('installation works with Supabase-style limited postgres',limited.returncode==0)
 expect('limited postgres cannot update cron catalog',sql("update cron.job set active=true where jobname="+lit(name)).returncode!=0)
 good(rollback)
 expect('limited postgres rollback via extension API works',True)
finally:
 r=subprocess.run(['docker','exec',container,'psql','-X','-qAt','-U','supabase_admin','-d','postgres','-v','ON_ERROR_STOP=1','-c','alter user postgres superuser;'],capture_output=True,text=True)
 if r.returncode:raise RuntimeError(r.stderr)
good(install)
jid=good('select jobid from cron.job where jobname='+lit(name))
# Runtime probes are LOCAL ONLY, using a real scheduler with disabled domain controls.
# Never included in the reviewed installation or remote verification scripts.
print('metadata checks passed; observing actual LOCAL scheduler',flush=True)
good('drop schema if exists local_probe cascade;create schema local_probe;create table local_probe.observations(actor text,session_actor text,app text,statement_ms integer,lock_ms integer,project text);')
probe_cmd=cmd.rsplit('SELECT ',1)[0]+"INSERT INTO local_probe.observations SELECT current_user,session_user,current_setting('application_name'),(SELECT setting::int FROM pg_settings WHERE name='statement_timeout'),(SELECT setting::int FROM pg_settings WHERE name='lock_timeout'),current_setting('geofield.project_ref');"
probe=good("select cron.schedule_in_database('local-identity-probe','1 second',"+lit(probe_cmd)+",current_database(),'postgres',true)")
def wait_until(q,seconds=30):
 end=time.monotonic()+seconds
 while time.monotonic()<end:
  if good(q)=='t':return True
  time.sleep(.4)
 return False
try:
 expect('actual scheduler produced local identity probe',wait_until('select exists(select 1 from local_probe.observations)'))
finally:good('select cron.alter_job('+probe+',active:=false)')
observation=json.loads(good('select to_jsonb(o) from local_probe.observations o limit 1'))
expect('actual local scheduler runs postgres session',observation['actor']=='postgres' and observation['session_actor']=='postgres')
expect('actual local scheduler enforces entry settings',observation['statement_ms']==15000 and observation['lock_ms']==2000 and observation['project']=='mujwsfhkocsuuahlrssn')
expect('probe did not execute reserved job',good(f'select count(*) from cron.job_run_details where jobid={jid}')=='0')
# Real timeout cancellation and rollback via scheduler; no business tables touched.
timeout_cmd=cmd.rsplit('SELECT ',1)[0]+"INSERT INTO local_probe.observations VALUES('must_rollback','x','x',0,0,'x'); SELECT pg_sleep(20);"
timeout_job=good("select cron.schedule_in_database('local-timeout-probe','1 second',"+lit(timeout_cmd)+",current_database(),'postgres',true)")
try:
 expect('actual local scheduler cancels at timeout',wait_until(f"select exists(select 1 from cron.job_run_details where jobid={timeout_job} and status='failed' and return_message like '%statement timeout%')",30))
finally:good('select cron.alter_job('+timeout_job+',active:=false)')
check('timeout rolled back probe insert',"select not exists(select 1 from local_probe.observations where actor='must_rollback')")
expect('reserved job still inactive',good('select not active from cron.job where jobid='+jid)=='t')
expect('no domain effects from scheduler probes',good('select count(*) from '+s+'ticks')=='0' and good('select count(*) from operation_automation_cycles')=='0')
# A real local minute wake-up executes the exact reserved command with controls off.
print('observing exact reserved command on a LOCAL minute boundary',flush=True)
good('select cron.alter_job('+jid+',active:=true)')
try:
 expect('actual local minute runner returns disabled',wait_until(f"select exists(select 1 from cron.job_run_details where jobid={jid} and status='succeeded')",70))
finally:good('select cron.alter_job('+jid+',active:=false)')
check('real runner wakeup left domain journal empty','select not exists(select 1 from '+s+'ticks) and not exists(select 1 from operation_automation_cycles)')
check('rollback after real run requires review',rollback,'55000')
report={'stage':'7L-F-D','passed':len(checks),'failed':0,'checks':checks,'postgres':good('show server_version'),'pg_cron':'1.6.4','network':'none','real_local_scheduler':True,'local_identity':observation,'remote_applied':False,'preview_runtime_proven':False}
(out/'GEOFIELD_AUTOMATION_STAGE7LFD_SQL_TESTS.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf-8')
print(json.dumps({'passed':len(checks),'failed':0}),flush=True)
