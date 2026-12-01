from pathlib import Path
import subprocess,json,sys,time,uuid,concurrent.futures
repo=Path(__file__).resolve().parents[3]; folder=Path(__file__).resolve().parent; out=Path(sys.argv[1]);out.mkdir(parents=True,exist_ok=True)
container='geofield-stage7ja-local'
assert subprocess.check_output(['docker','inspect','--format','{{.HostConfig.NetworkMode}}',container],text=True).strip()=='none'
def sql(q):return subprocess.run(['docker','exec','-i',container,'psql','-X','-qAt','-U','postgres','-v','ON_ERROR_STOP=1','-v','VERBOSITY=verbose'],input=q,text=True,capture_output=True,timeout=40)
def good(q):
 p=sql(q)
 if p.returncode:raise RuntimeError(p.stderr)
 return p.stdout.strip()
for _ in range(25):
 if sql('select 1').returncode==0:break
 time.sleep(.3)
good('drop schema public cascade;create schema public;drop schema if exists operation_automation_private cascade;drop role if exists anon;drop role if exists authenticated;drop role if exists service_role;create role anon;create role authenticated;create role service_role;grant usage on schema public to anon,authenticated,service_role;create table organizations(id uuid primary key,active boolean,suspended boolean);create table org_members(org_id uuid,user_id uuid,role text,is_active boolean,primary key(org_id,user_id));create table memberships(org_id uuid,user_id uuid,role text,revoked_at timestamptz,primary key(org_id,user_id));create table work_orders(id uuid primary key,org_id uuid,version bigint,title text,unique(org_id,id));')
for name in ['20261201043056_automation_stage7a_preview.sql','20261201110013_automation_stage7b_preview.sql','20261201112049_automation_stage7c_preview.sql','20261201141315_automation_stage7ia_preview.sql']:
 good((repo/'supabase/migrations'/name).read_text(encoding='utf-8'))
prior=good("select md5(string_agg(pg_get_functiondef(oid),'' order by oid)) from pg_proc where pronamespace='operation_automation_private'::regnamespace")
migration=(folder/'proposed.sql').read_text(encoding='utf-8');rollback=(folder/'rollback-empty.sql').read_text(encoding='utf-8')
good(migration);good(rollback);assert good("select to_regclass('operation_automation_recurrences') is null")=='t';good(migration)
org='10000000-0000-4000-8000-000000000001';other='10000000-0000-4000-8000-000000000002';owner='20000000-0000-4000-8000-000000000001';admin='20000000-0000-4000-8000-000000000002';tracker='20000000-0000-4000-8000-000000000003';order='30000000-0000-4000-8000-000000000001'
good(f"insert into organizations values('{org}',true,false),('{other}',true,false);insert into org_members values('{org}','{owner}','owner',true),('{org}','{admin}','admin',true),('{org}','{tracker}','tracker',true);insert into memberships select org_id,user_id,role,null::timestamptz from org_members;insert into work_orders values('{order}','{org}',1,'Synthetic');")
prefix="set request.jwt.claims='{\"role\":\"service_role\"}';"
r=json.dumps({'schema_version':1,'format':'csv','group_by':'order','language':'es','time_zone':'America/Guayaquil','from':None,'to':None,'orders':[{'id':order,'version':'1'}]})
job=good(prefix+f"select public.request_operation_automation('{org}','{owner}','{uuid.uuid4()}','{r}'::jsonb)#>>'{{job,id}}'")
checks=[{'name':'empty rollback and reapply','passed':True}]
def check(name,q,code=None):
 p=sql(q);ok=p.returncode!=0 and code in p.stderr if code else p.returncode==0 and p.stdout.strip()=='t';checks.append({'name':name,'passed':ok})
 if not ok:raise AssertionError(name+' '+p.stderr+' '+p.stdout)
def insert(**kw):
 v=dict(org_id=f"'{org}'",operation_id=f"'{uuid.uuid4()}'",created_by=f"'{owner}'",last_actor_id=f"'{owner}'",template_job_id=f"'{job}'",cadence="'daily'",iso_weekday='null',time_zone="'America/Guayaquil'",local_time="'08:30'",starts_on="(clock_timestamp() at time zone 'America/Guayaquil')::date+1",ends_on="(clock_timestamp() at time zone 'America/Guayaquil')::date+31",window_minutes='60',dst_policy="'skip_gap_once_earlier'",missed_policy="'skip'",status="'paused'",version='1');v.update(kw)
 return prefix+f"insert into operation_automation_recurrences({','.join(v)}) values({','.join(v.values())}) returning id;"
rid=good(insert())
check('hash clock and exact snapshot audit',f"select r.request_sha256=j.request_sha256 and r.created_at=r.updated_at and e.snapshot=to_jsonb(r) from operation_automation_recurrences r join operation_automation_jobs j on j.id=r.template_job_id join operation_automation_recurrence_events e on e.recurrence_id=r.id where r.id='{rid}'")
weekly=good(insert(cadence="'weekly'",iso_weekday='7',time_zone="'Europe/Paris'"))
check('weekly local definition',f"select cadence='weekly' and iso_weekday=7 and time_zone='Europe/Paris' from operation_automation_recurrences where id='{weekly}'")
cases=[('unknown zone',dict(time_zone="'Mars/Test'"),'22023'),('abbreviation',dict(time_zone="'EST'"),'22023'),('posix zone',dict(time_zone="'posix/Europe/Paris'"),'22023'),('past start',dict(starts_on='current_date-2'),'22023'),('far start',dict(starts_on='current_date+92'),'22023'),('infinite start',dict(starts_on="'infinity'::date"),'22023'),('infinite end',dict(ends_on="'infinity'::date"),'23514'),('negative range',dict(ends_on='current_date-1'),'23514'),('unbounded duration',dict(ends_on='current_date+400'),'23514'),('daily weekday',dict(iso_weekday='1'),'23514'),('weekly missing weekday',dict(cadence="'weekly'"),'23514'),('weekday 8',dict(cadence="'weekly'",iso_weekday='8'),'23514'),('time24',dict(local_time="'24:00'"),'23514'),('zero window',dict(window_minutes='0'),'23514'),('large window',dict(window_minutes='1441'),'23514'),('DST policy',dict(dst_policy="'anything'"),'23514'),('missed policy',dict(missed_policy="'catch_up'"),'23514'),('active insert',dict(status="'active'"),'22023'),('version2 insert',dict(version='2'),'22023'),('tracker',dict(created_by=f"'{tracker}'",last_actor_id=f"'{tracker}'"),'42501'),('cross org',dict(org_id=f"'{other}'"),'42501'),('template other',dict(template_job_id=f"'{uuid.uuid4()}'"),'P0002')]
for name,kw,code in cases:check(name,insert(**kw),code)
check('duplicate creation operation',insert(operation_id=f"(select operation_id from operation_automation_recurrences where id='{rid}')"),'23505')
check('stale source create',f"begin;update work_orders set version=2;"+insert(),'40001')
check('revoked actor',f"begin;update memberships set revoked_at=clock_timestamp() where user_id='{owner}';"+insert(),'42501')
check('suspended org',"begin;update organizations set suspended=true;"+insert(),'42501')
check('no service JWT',insert().replace(prefix,''),'42501')
for col,val in [('time_zone',"'UTC'"),('cadence',"'weekly'"),('local_time',"'09:00'"),('starts_on','starts_on+1'),('ends_on','ends_on+1'),('window_minutes','120'),('template_job_id','gen_random_uuid()'),('operation_id','gen_random_uuid()'),('created_by',f"'{admin}'"),('request_sha256',"repeat('a',64)")]:
 check('immutable '+col,prefix+f"update operation_automation_recurrences set {col}={val},status='active',version=2 where id='{rid}'",'55000')
def transition(s,status,version,actor=owner):return prefix+f"update operation_automation_recurrences set status='{status}',version={version},last_actor_id='{actor}' where id='{s}';"
check('wrong version',transition(rid,'active',1),'PT409')
check('same state no change',transition(rid,'paused',2),'PT409')
check('stale source activate',"begin;update work_orders set version=2;"+transition(rid,'active',2),'40001')
check('revoked creator activate',f"begin;update memberships set revoked_at=clock_timestamp() where user_id='{owner}';"+transition(rid,'active',2,admin),'42501')
good(transition(rid,'active',2,admin));good(transition(rid,'paused',3));good(transition(rid,'active',4));good(transition(rid,'retired',5,admin))
check('all state transitions audited',f"select status='retired' and version=5 and (select count(*) from operation_automation_recurrence_events where recurrence_id=r.id)=5 from operation_automation_recurrences r where id='{rid}'")
check('retired terminal',transition(rid,'active',6),'PT409')
check('retire stale source allowed',"begin;update work_orders set version=2;"+transition(weekly,'retired',2,admin)+f"select status='retired' from operation_automation_recurrences where id='{weekly}';")
for table in ['operation_automation_recurrences','operation_automation_recurrence_events']:
 check(table+' RLS closed',f"select relrowsecurity and not exists(select 1 from pg_policy where polrelid=pg_class.oid) from pg_class where oid='public.{table}'::regclass")
 for role in ['anon','authenticated','service_role']:
  for command in [f'select * from {table}',f'insert into {table} default values',f'update {table} set id=id',f'delete from {table}',f'truncate {table}']:
   check(role+' denied '+command,'set role '+role+';'+command,'42501')
 for command in [f'delete from {table}',f'truncate {table}']:
  check('postgres history protected '+command,command,'0A000' if table=='operation_automation_recurrences' and command.startswith('truncate') else '42501')
check('combined truncate blocked by trigger','truncate operation_automation_recurrences,operation_automation_recurrence_events','42501')
check('audit immutable','update operation_automation_recurrence_events set snapshot=\'{}\'::jsonb','42501')
check('audit forged',f"insert into operation_automation_recurrence_events(org_id,recurrence_id,version,actor_id,recorded_at,snapshot) select org_id,id,99,last_actor_id,updated_at,to_jsonb(r) from operation_automation_recurrences r where id='{rid}'",'55000')
check('helpers private invoker',"select count(*)=3 and bool_and(not p.prosecdef and not has_function_privilege('anon',p.oid,'EXECUTE') and not has_function_privilege('authenticated',p.oid,'EXECUTE') and not has_function_privilege('service_role',p.oid,'EXECUTE') and p.proconfig @> array['search_path='||chr(34)||chr(34)]) from pg_proc p where p.pronamespace='operation_automation_private'::regnamespace and p.proname in ('guard_recurrence','guard_recurrence_event','seed_recurrence_event')")
# Two-session quota race, including paused definitions. No synthetic clock manipulation.
count=int(good("select count(*) from operation_automation_recurrences where status<>'retired'"))
for _ in range(24-count):good(insert())
with concurrent.futures.ThreadPoolExecutor(2) as pool:results=list(pool.map(sql,[insert(),insert()]))
assert sum(p.returncode==0 for p in results)==1 and sum('54000' in p.stderr for p in results)==1
checks.append({'name':'real two-session quota race','passed':True})
check('rollback refuses data',rollback,'55000')
old=good("select md5(string_agg(pg_get_functiondef(oid),'' order by oid)) from pg_proc where pronamespace='operation_automation_private'::regnamespace and proname not in ('guard_recurrence','guard_recurrence_event','seed_recurrence_event')")
assert old==prior;checks.append({'name':'existing functions preserved','passed':True})
check('no jobs or schedules generated',"select (select count(*) from operation_automation_jobs)=1 and (select count(*) from operation_automation_schedules)=0")
(out/'GEOFIELD_AUTOMATION_STAGE7JA_SQL_TESTS.json').write_text(json.dumps({'postgres':good('show server_version'),'network':'none','checks':checks,'passed':len(checks),'failed':0,'synthetic_minimal_dependencies':True,'resolver_or_cron_tested':False},indent=2),encoding='utf-8')
print(json.dumps({'passed':len(checks),'failed':0}))
