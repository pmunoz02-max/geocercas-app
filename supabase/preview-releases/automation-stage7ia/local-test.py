from pathlib import Path
import subprocess,json,sys,time,uuid,concurrent.futures
repo=Path(__file__).resolve().parents[3]; folder=Path(__file__).resolve().parent; out=Path(sys.argv[1]); out.mkdir(parents=True,exist_ok=True); container='geofield-stage7ia-local'
assert subprocess.check_output(['docker','inspect','--format','{{.HostConfig.NetworkMode}}',container],text=True).strip()=='none'
def sql(q):return subprocess.run(['docker','exec','-i',container,'psql','-X','-qAt','-U','postgres','-v','ON_ERROR_STOP=1','-v','VERBOSITY=verbose'],input=q,text=True,capture_output=True,timeout=40)
def good(q):
 p=sql(q)
 if p.returncode:raise RuntimeError(p.stderr)
 return p.stdout.strip()
for _ in range(20):
 if sql('select 1').returncode==0:break
 time.sleep(.3)
good('drop schema public cascade;create schema public;drop schema if exists operation_automation_private cascade;drop role if exists anon;drop role if exists authenticated;drop role if exists service_role;create role anon;create role authenticated;create role service_role;grant usage on schema public to anon,authenticated,service_role;create table organizations(id uuid primary key,active boolean,suspended boolean);create table org_members(org_id uuid,user_id uuid,role text,is_active boolean,primary key(org_id,user_id));create table memberships(org_id uuid,user_id uuid,role text,revoked_at timestamptz,primary key(org_id,user_id));create table work_orders(id uuid primary key,org_id uuid,version bigint,title text,unique(org_id,id));')
for name in ['20261201043056_automation_stage7a_preview.sql','20261201110013_automation_stage7b_preview.sql','20261201112049_automation_stage7c_preview.sql']:good((repo/'supabase/migrations'/name).read_text(encoding='utf-8'))
prior_hash=good("select md5(string_agg(pg_get_functiondef(oid),'' order by oid)) from pg_proc where pronamespace='operation_automation_private'::regnamespace")
migration=(folder/'proposed.sql').read_text(encoding='utf-8');rollback=(folder/'rollback-empty.sql').read_text(encoding='utf-8')
good(migration);good(rollback);assert good("select to_regclass('public.operation_automation_schedules') is null")=='t';good(migration)
org='10000000-0000-4000-8000-000000000001';other='10000000-0000-4000-8000-000000000002';owner='20000000-0000-4000-8000-000000000001';admin='20000000-0000-4000-8000-000000000002';tracker='20000000-0000-4000-8000-000000000003';order='30000000-0000-4000-8000-000000000001'
good(f"insert into organizations values('{org}',true,false),('{other}',true,false);insert into org_members values('{org}','{owner}','owner',true),('{org}','{admin}','admin',true),('{org}','{tracker}','tracker',true);insert into memberships select org_id,user_id,role,null::timestamptz from org_members;insert into work_orders values('{order}','{org}',9007199254740993,'Synthetic');")
prefix="set request.jwt.claims='{\"role\":\"service_role\"}';"
r=json.dumps({'schema_version':1,'format':'csv','group_by':'order','language':'es','time_zone':'America/Guayaquil','from':None,'to':None,'orders':[{'id':order,'version':'9007199254740993'}]})
job=good(prefix+f"select public.request_operation_automation('{org}','{owner}','{uuid.uuid4()}','{r}'::jsonb)#>>'{{job,id}}'")
checks=[{'name':'empty rollback and reapply','passed':True}]
def check(name,q,code=None):
 p=sql(q); ok=p.returncode!=0 and code in p.stderr if code else p.returncode==0 and p.stdout.strip()=='t';checks.append({'name':name,'passed':ok})
 if not ok:raise AssertionError(name+' '+p.stderr+' '+p.stdout)
def insert(actor=owner,o=org,status='pending',version=1,due="clock_timestamp()+interval '2 minutes'",expiry="clock_timestamp()+interval '12 minutes'",template=job,op=None):
 return prefix+f"insert into operation_automation_schedules(org_id,operation_id,scheduled_by,last_actor_id,template_job_id,due_at,expires_at,status,version) values('{o}','{op or uuid.uuid4()}','{actor}','{actor}','{template}',{due},{expiry},'{status}',{version}) returning id;"
sid=good(insert());op=str(uuid.uuid4());good(insert(op=op))
check('automatic immutable template hash and audit',f"select s.request_sha256=j.request_sha256 and s.version=1 and s.created_at=s.updated_at and (select count(*) from operation_automation_schedule_events e where e.schedule_id=s.id)=1 from operation_automation_schedules s join operation_automation_jobs j on j.id=s.template_job_id where s.id='{sid}'")
check('operation unique',insert(op=op),'23505')
for name,kwargs,code in [('past',{'due':"clock_timestamp()-interval '1 minute'"},'22023'),('too far',{'due':"clock_timestamp()+interval '91 days'"},'22023'),('infinite',{'due':"'infinity'::timestamptz"},'22023'),('empty window',{'expiry':"clock_timestamp()+interval '2 minutes'"},'23514'),('large window',{'expiry':"clock_timestamp()+interval '3 days'"},'23514'),('bad version',{'version':2},'22023'),('terminal insert',{'status':'cancelled'},'22023'),('tracker',{'actor':tracker},'42501'),('cross org',{'o':other},'42501'),('missing template',{'template':str(uuid.uuid4())},'P0002')]:check(name,insert(**kwargs),code)
check('stale source',f"begin;update work_orders set version=version+1 where id='{order}';"+insert(),'40001')
check('revoked creator',f"begin;update memberships set revoked_at=clock_timestamp() where user_id='{owner}';"+insert(),'42501')
check('suspended organization',f"begin;update organizations set suspended=true where id='{org}';"+insert(),'42501')
for col,val in [('due_at',"due_at+interval '1 minute'"),('expires_at',"expires_at+interval '1 minute'"),('scheduled_by',f"'{admin}'"),('request_sha256',"repeat('a',64)"),('operation_id','gen_random_uuid()')]:check('immutable '+col,prefix+f"update operation_automation_schedules set {col}={val},status='cancelled',version=version+1 where id='{sid}'",'55000')
check('version conflict',prefix+f"update operation_automation_schedules set status='cancelled' where id='{sid}'",'PT409')
check('premature expiry',prefix+f"update operation_automation_schedules set status='expired',version=2 where id='{sid}'",'PT409')
check('premature dispatch',prefix+f"update operation_automation_schedules set status='dispatched',version=2,dispatched_job_id='{job}' where id='{sid}'",'PT409')
good(prefix+f"update operation_automation_schedules set status='cancelled',version=2,last_actor_id='{admin}' where id='{sid}'")
check('admin cancellation audited',f"select s.status='cancelled' and s.version=2 and (select count(*) from operation_automation_schedule_events e where e.schedule_id=s.id)=2 from operation_automation_schedules s where id='{sid}'")
check('terminal cannot reopen',prefix+f"update operation_automation_schedules set status='pending',version=3 where id='{sid}'",'PT409')
check('no deletion',f"delete from operation_automation_schedules where id='{sid}'",'42501')
check('no audit update',"update operation_automation_schedule_events set actor_id=gen_random_uuid()",'42501')
check('no audit deletion',"delete from operation_automation_schedule_events",'42501')
check('no forged audit',f"insert into operation_automation_schedule_events(org_id,schedule_id,version,status,actor_id,recorded_at,request_sha256,due_at,expires_at) select org_id,id,99,status,last_actor_id,updated_at,request_sha256,due_at,expires_at from operation_automation_schedules where id='{sid}'",'55000')
# Fixture clock shift only in this disposable local database. No wall-clock wait is claimed.
def mature(s):good(f"alter table operation_automation_schedules disable trigger user;update operation_automation_schedules set due_at=clock_timestamp()-interval '1 minute',expires_at=clock_timestamp()+interval '9 minutes' where id='{s}';alter table operation_automation_schedules enable trigger user;")
target=good(insert());mature(target)
dispatch=good(prefix+f"select public.request_operation_automation('{org}','{owner}','{target}','{r}'::jsonb)#>>'{{job,id}}'")
check('wrong dispatch operation',prefix+f"update operation_automation_schedules set status='dispatched',version=2,dispatched_job_id='{job}' where id='{target}'",'22023')
check('revoked requester cannot dispatch',f"begin;update memberships set revoked_at=clock_timestamp() where user_id='{owner}';"+prefix+f"update operation_automation_schedules set status='dispatched',version=2,last_actor_id='{admin}',dispatched_job_id='{dispatch}' where id='{target}'",'42501')
good(prefix+f"update operation_automation_schedules set status='dispatched',version=2,dispatched_job_id='{dispatch}' where id='{target}'")
check('one dispatch audit',f"select status='dispatched' and dispatched_job_id='{dispatch}' and version=2 from operation_automation_schedules where id='{target}'")
check('dispatch cannot repeat',prefix+f"update operation_automation_schedules set status='dispatched',version=3 where id='{target}'",'PT409')
for table in ['operation_automation_schedules','operation_automation_schedule_events']:
 check(table+' RLS',f"select relrowsecurity and not exists(select 1 from pg_policy where polrelid=pg_class.oid) from pg_class where oid='public.{table}'::regclass")
 for role in ['anon','authenticated','service_role']:
  for verb in ['select * from','insert into','update','delete from']:
   command=f"{verb} public.{table}"+(' default values' if verb=='insert into' else ' set id=id' if verb=='update' else '')
   check(role+' '+verb+' '+table,f'set role {role};'+command,'42501')
check('no helper definer or execute grants',"select bool_and(not p.prosecdef and p.proconfig @> array['search_path='||chr(34)||chr(34)] and not has_function_privilege('anon',p.oid,'EXECUTE') and not has_function_privilege('authenticated',p.oid,'EXECUTE') and not has_function_privilege('service_role',p.oid,'EXECUTE')) from pg_proc p where p.pronamespace='operation_automation_private'::regnamespace and p.proname in ('guard_schedule','guard_schedule_event','seed_schedule_event')")
# Real two-session quota race: exactly one insertion can occupy the last slot.
count=int(good("select count(*) from operation_automation_schedules where status='pending'"))
for _ in range(99-count):good(insert())
with concurrent.futures.ThreadPoolExecutor(2) as pool: results=list(pool.map(sql,[insert(),insert()]))
assert sum(p.returncode==0 for p in results)==1 and sum('54000' in p.stderr for p in results)==1
checks.append({'name':'concurrent quota last slot','passed':True})
check('rollback refuses data',rollback,'55000')
old_functions=good("select md5(string_agg(pg_get_functiondef(oid),'' order by oid)) from pg_proc where pronamespace='operation_automation_private'::regnamespace and proname not in ('guard_schedule','guard_schedule_event','seed_schedule_event')")
assert old_functions==prior_hash
checks.append({'name':'existing functions preserved','passed':True})
(out/'GEOFIELD_AUTOMATION_STAGE7IA_SQL_TESTS.json').write_text(json.dumps({'postgres':good('show server_version'),'network':'none','checks':checks,'passed':len(checks),'fixture_clock_shift':True},indent=2),encoding='utf-8')
print(json.dumps({'passed':len(checks),'failed':0}))

