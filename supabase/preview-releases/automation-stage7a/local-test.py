from pathlib import Path
import subprocess,json,time,sys,uuid,concurrent.futures
repo=Path(__file__).resolve().parents[3];out=Path(sys.argv[1]);out.mkdir(parents=True,exist_ok=True);container='geofield-stage7a-local'
assert subprocess.check_output(['docker','inspect','--format','{{.HostConfig.NetworkMode}}',container],text=True).strip()=='none'
def sql(query):
 return subprocess.run(['docker','exec','-i',container,'psql','-X','-qAt','-U','postgres','-v','ON_ERROR_STOP=1','-v','VERBOSITY=verbose'],input=query,text=True,capture_output=True,timeout=35)
def good(query):
 p=sql(query)
 if p.returncode:raise RuntimeError(p.stderr)
 return p.stdout.strip()
for _ in range(20):
 if sql('select 1').returncode==0:break
 time.sleep(.5)
good('DROP SCHEMA public CASCADE;CREATE SCHEMA public;DROP SCHEMA IF EXISTS operation_automation_private CASCADE;DROP ROLE IF EXISTS anon;DROP ROLE IF EXISTS authenticated;DROP ROLE IF EXISTS service_role;create role anon;create role authenticated;create role service_role;grant usage on schema public to anon,authenticated,service_role;create table public.organizations(id uuid primary key,active boolean,suspended boolean);create table public.org_members(org_id uuid,user_id uuid,role text,is_active boolean,primary key(org_id,user_id));create table public.memberships(org_id uuid,user_id uuid,role text,revoked_at timestamptz,primary key(org_id,user_id));create table public.work_orders(id uuid primary key,org_id uuid,version bigint,title text,unique(org_id,id));')
migration=repo/'supabase/migrations/20261201043056_automation_stage7a_preview.sql';rollback=repo/'supabase/preview-releases/automation-stage7a/rollback-empty.sql'
good(migration.read_text());good(rollback.read_text());assert good("select to_regclass('public.operation_automation_jobs') is null")=='t';good(migration.read_text())
org='10000000-0000-4000-8000-000000000001';other='10000000-0000-4000-8000-000000000002';owner='20000000-0000-4000-8000-000000000001';tracker='20000000-0000-4000-8000-000000000002';order='30000000-0000-4000-8000-000000000001';second='30000000-0000-4000-8000-000000000002';foreign='30000000-0000-4000-8000-000000000003'
good(f"insert into organizations values('{org}',true,false),('{other}',true,false);insert into org_members values('{org}','{owner}','owner',true),('{org}','{tracker}','tracker',true);insert into memberships select org_id,user_id,role,null::timestamptz from org_members;insert into work_orders values('{order}','{org}',9007199254740993,'one'),('{second}','{org}',3,'two'),('{foreign}','{other}',1,'foreign');")
request={'schema_version':1,'format':'csv','group_by':'order','language':'es','time_zone':'America/Guayaquil','from':None,'to':None,'orders':[{'id':second,'version':'3'},{'id':order,'version':'9007199254740993'}]}
def insert(r=None,op=None,actor=owner,o=org,kind='productivity_export'):
 text=json.dumps(r if r is not None else request).replace("'","''")
 return f"insert into public.operation_automation_jobs(org_id,operation_id,requested_by,kind,request) values('{o}','{op or uuid.uuid4()}','{actor}','{kind}','{text}'::jsonb) returning id;"
checks=[{'name':'empty rollback and reapply','passed':True}]
def check(name,query,code=None,condition=None):
 p=sql(query);ok=(p.returncode!=0 and code in p.stderr) if code else (p.returncode==0 and (condition(p.stdout.strip()) if condition else True));checks.append({'name':name,'passed':ok})
 if not ok:raise AssertionError(name+' '+p.stderr+' '+p.stdout)
source_hash=good('select md5(jsonb_agg(to_jsonb(w) order by id)::text) from work_orders w')
first_op=str(uuid.uuid4());first=good(insert(op=first_op))
check('atomic request sources and audit',f"select (select count(*) from operation_automation_jobs where id='{first}')=1 and (select count(*) from operation_automation_job_orders where job_id='{first}')=2 and (select count(*) from operation_automation_events where job_id='{first}')=1",condition=lambda s:s=='t')
check('canonical source order and exact bigint',f"select request#>>'{{orders,0,version}}' from operation_automation_jobs where id='{first}'",condition=lambda s:s=='9007199254740993')
rev={**request,'orders':list(reversed(request['orders']))};second_job=good(insert(rev))
check('equivalent requests share canonical hash',f"select a.request_sha256=b.request_sha256 from operation_automation_jobs a,operation_automation_jobs b where a.id='{first}' and b.id='{second_job}'",condition=lambda s:s=='t')
check('duplicate operation cannot create second request',insert(op=first_op),'23505')
for name,patch in [('unknown key',{'email':'nobody@example.test'}),('unsupported PDF',{'format':'pdf'}),('invalid language',{'language':'xx'}),('invalid zone',{'time_zone':'Mars/Unknown'}),('invalid grouping',{'group_by':'billing'}),('wrong schema',{'schema_version':'1'}),('empty orders',{'orders':[]}),('too many orders',{'orders':request['orders']*26}),('duplicate source',{'orders':[request['orders'][0]]*2}),('numeric version',{'orders':[{'id':order,'version':9007199254740993}]}),('missing version',{'orders':[{'id':order}]}),('extra source key',{'orders':[{'id':order,'version':'9007199254740993','url':'https://example.test'}]}),('invalid UUID',{'orders':[{'id':'bad','version':'1'}]}),('null orders',{'orders':None}),('one-sided period',{'from':'2026-11-28T00:00:00Z'}),('reverse period',{'from':'2026-11-29T00:00:00Z','to':'2026-11-28T00:00:00Z'}),('non ISO period',{'from':'infinity','to':'infinity'}),('oversized request',{'extra':'x'*65536})]:
 check(name,insert({**request,**patch}),'22023')
check('foreign source denied',insert({**request,'orders':[{'id':foreign,'version':'1'}]}),'42501')
check('stale source version denied',insert({**request,'orders':[{'id':second,'version':'2'}]}),'40001')
check('tracker denied',insert(actor=tracker),'42501')
check('inactive manager denied',f"begin;update org_members set is_active=false where user_id='{owner}';"+insert(),'42501')
check('revoked legacy membership denied',f"begin;update memberships set revoked_at=now() where user_id='{owner}';"+insert(),'42501')
check('suspended org denied',f"begin;update organizations set suspended=true where id='{org}';"+insert(),'42501')
check('unknown kind denied',insert(kind='email'),'23514')
check('unsupported initial event denied',f"insert into operation_automation_events(org_id,job_id,event_version,event_type,actor_id,recorded_at,request_sha256) select org_id,id,2,'succeeded',requested_by,requested_at,request_sha256 from operation_automation_jobs where id='{first}'",'23514')
check('cross org child denied',f"insert into operation_automation_job_orders values('{other}','{first}','{foreign}',1)",'23503')
check('invented source reference denied',f"insert into operation_automation_job_orders values('{org}','{first}','{foreign}',1)",'23514')
for table in ('operation_automation_jobs','operation_automation_job_orders','operation_automation_events'):
 for statement in (f'update {table} set org_id=org_id',f'delete from {table}',f'truncate {table}'):
  check('immutable '+statement,statement,'0A000' if statement=='truncate operation_automation_jobs' else '42501')
 for role in ('anon','authenticated','service_role'):
  for statement in (f'select * from {table}',f'insert into {table} default values',f'update {table} set org_id=org_id',f'delete from {table}',f'truncate {table}'):
   check(role+' denied '+statement,f'begin;set local role {role};'+statement,'42501')
check('whole foundation truncate denied','truncate operation_automation_events,operation_automation_job_orders,operation_automation_jobs','42501')
check('referenced source deletion denied',f"delete from work_orders where id='{order}'",'23503')
check('RLS and no policies',"select count(*)=3 and bool_and(relrowsecurity) from pg_class where oid in ('public.operation_automation_jobs'::regclass,'public.operation_automation_job_orders'::regclass,'public.operation_automation_events'::regclass)",condition=lambda s:s=='t')
check('no client policies',"select count(*) from pg_policy where polrelid in ('public.operation_automation_jobs'::regclass,'public.operation_automation_job_orders'::regclass,'public.operation_automation_events'::regclass)",condition=lambda s:s=='0')
check('all helpers invoker with closed search_path',"select count(*)=4 and bool_and(not prosecdef and 'search_path=\"\"'=any(proconfig)) from pg_proc where pronamespace='operation_automation_private'::regnamespace",condition=lambda s:s=='t')
for role in ('anon','authenticated','service_role'):
 check('no helper execution '+role,f"select bool_and(not has_function_privilege('{role}',oid,'EXECUTE')) from pg_proc where pronamespace='operation_automation_private'::regnamespace",condition=lambda s:s=='t')
period={**request,'format':'xlsx','language':'fr','group_by':'crew','from':'2026-11-28T00:00:00-05:00','to':'2026-11-29T00:00:00-05:00'};period_job=good(insert(period))
check('canonical UTC period preserves instants',f"select request#>>'{{from}}' from operation_automation_jobs where id='{period_job}'",condition=lambda s:s=='2026-11-28T05:00:00.000000Z')
before=good('select count(*) from operation_automation_jobs')
good("alter table operation_automation_events add constraint local_fault check(event_type<>'requested') not valid")
check('audit failure rolls back entire request',insert(),'23514');good('alter table operation_automation_events drop constraint local_fault')
check('no partial job after audit failure','select count(*) from operation_automation_jobs',condition=lambda s:s==before)
op=str(uuid.uuid4())
with concurrent.futures.ThreadPoolExecutor() as pool:
 a=pool.submit(sql,'begin;'+insert(op=op)+'select pg_sleep(1);commit;');time.sleep(.2);b=pool.submit(sql,insert(op=op));pa,pb=a.result(),b.result()
checks.append({'name':'concurrent operation creates one request', 'passed':pa.returncode==0 and pb.returncode!=0 and '23505' in pb.stderr})
check('concurrent audit and sources not duplicated',f"select (select count(*) from operation_automation_events e join operation_automation_jobs j on j.id=e.job_id where j.operation_id='{op}')=1 and (select count(*) from operation_automation_job_orders o join operation_automation_jobs j on j.id=o.job_id where j.operation_id='{op}')=2",condition=lambda s:s=='t')
with concurrent.futures.ThreadPoolExecutor() as pool:
 a=pool.submit(sql,'begin;'+insert()+'select pg_sleep(1);rollback;');time.sleep(.25);p=sql(f"begin;set local lock_timeout='100ms';update work_orders set version=version+1 where id='{order}';rollback;");a.result()
checks.append({'name':'source versions locked through request transaction','passed':p.returncode!=0 and '55P03' in p.stderr})
check('rollback refuses stored requests',rollback.read_text(),'automation_rollback_requires_empty_tables')
check('sources unchanged','select md5(jsonb_agg(to_jsonb(w) order by id)::text) from work_orders w',condition=lambda s:s==source_hash)
assert all(c['passed'] for c in checks)
result={'synthetic_local_only':True,'postgres':'17','network':'none','passed':len(checks),'failed':0,'checks':checks}
(out/'GEOFIELD_AUTOMATION_STAGE7A_SQL_TESTS.json').write_text(json.dumps(result,indent=2),encoding='utf-8');print(json.dumps({'passed':len(checks),'failed':0}))
