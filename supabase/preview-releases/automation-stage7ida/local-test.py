from pathlib import Path
import subprocess,json,sys,time,uuid,datetime,concurrent.futures
repo=Path(__file__).resolve().parents[3];folder=Path(__file__).resolve().parent
out=Path(sys.argv[1]);out.mkdir(parents=True,exist_ok=True);container='geofield-stage7ida-local'
assert subprocess.check_output(['docker','inspect','--format','{{.HostConfig.NetworkMode}}',container],text=True).strip()=='none'
def sql(q):return subprocess.run(['docker','exec','-i',container,'psql','-X','-qAt','-U','postgres','-v','ON_ERROR_STOP=1','-v','VERBOSITY=verbose'],input=q,text=True,capture_output=True,timeout=40)
def good(q):
 p=sql(q)
 if p.returncode:raise RuntimeError(p.stderr)
 return p.stdout.strip()
for _ in range(20):
 if sql('select 1').returncode==0:break
 time.sleep(.3)
good("create role anon;create role authenticated;create role service_role;grant usage on schema public to anon,authenticated,service_role;create table organizations(id uuid primary key,active boolean,suspended boolean);create table org_members(org_id uuid,user_id uuid,role text,is_active boolean,primary key(org_id,user_id));create table memberships(org_id uuid,user_id uuid,role text,revoked_at timestamptz,primary key(org_id,user_id));create table work_orders(id uuid primary key,org_id uuid,version bigint,title text,unique(org_id,id));")
for name in ['20261201043056_automation_stage7a_preview.sql','20261201110013_automation_stage7b_preview.sql','20261201112049_automation_stage7c_preview.sql','20261201141315_automation_stage7ia_preview.sql','20261201144105_automation_stage7ib_preview.sql','20261201145827_automation_stage7ic_read_fix_preview.sql']:
 good((repo/'supabase/migrations'/name).read_text(encoding='utf-8'))
org='10000000-0000-4000-8000-000000000001';other='10000000-0000-4000-8000-000000000002'
owner='20000000-0000-4000-8000-000000000001';admin='20000000-0000-4000-8000-000000000002';tracker='20000000-0000-4000-8000-000000000003';order='30000000-0000-4000-8000-000000000001'
good(f"insert into organizations values('{org}',true,false),('{other}',true,false);insert into org_members values('{org}','{owner}','owner',true),('{org}','{admin}','admin',true),('{org}','{tracker}','tracker',true),('{other}','{owner}','owner',true);insert into memberships select org_id,user_id,role,null::timestamptz from org_members;insert into work_orders values('{order}','{org}',9007199254740993,'Synthetic');")
def lit(v):return "'"+json.dumps(v).replace("'","''")+"'::jsonb"
prefix="begin;set local request.jwt.claims='{\"role\":\"service_role\"}';set local role service_role;"
read_prefix=prefix.replace('begin;','begin read only;')
request={'schema_version':1,'format':'csv','group_by':'order','language':'es','time_zone':'America/Guayaquil','from':None,'to':None,'orders':[{'id':order,'version':'9007199254740993'}]}
job=good(prefix+f"select public.request_operation_automation('{org}','{owner}','{uuid.uuid4()}',{lit(request)})#>>'{{job,id}}';commit;")
def functions():return good("select md5(string_agg(pg_get_functiondef(p.oid),'' order by p.oid)) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where (n.nspname='operation_automation_private' or n.nspname='public' and p.proname like '%operation_automation%') and p.proname<>'read_operation_automation_dispatch_candidates'")
before_functions=functions();migration=(folder/'proposed.sql').read_text(encoding='utf-8');rollback=(folder/'rollback.sql').read_text(encoding='utf-8')
good(migration);checks=[]
def record(name,ok):
 checks.append({'name':name,'passed':bool(ok)})
 if not ok:raise AssertionError(name)
def denied(name,q,code):
 p=sql(q);record(name,p.returncode!=0 and code in p.stderr)
def query(limit='5',actor=owner,organization=org,pre=read_prefix):return pre+f"select public.read_operation_automation_dispatch_candidates('{organization}','{actor}',{limit});commit;"
def read(limit='5',actor=owner,organization=org):return json.loads(good(query(limit,actor,organization)))
empty=read();record('empty read-only selection',empty['items']==[] and empty['due_count']==0 and empty['expired_count']==0 and empty['next_due_at'] is None and not empty['has_more'])
record('selection explicitly non-executable',empty['selection_only'] and empty['requires_revalidation'] and empty['execution_enabled'] is False)
for v in ['null','0','6','-1','2147483647']:denied('invalid limit '+v,query(v),'22023')
for role in ['anon','authenticated']:denied(role+' cannot execute',f"set role {role};select public.read_operation_automation_dispatch_candidates('{org}','{owner}',5)",'42501')
denied('service requires service JWT claim',query(pre='begin;set role service_role;'),'42501')
denied('tracker denied',query(actor=tracker),'42501')
denied('actor not member of target org',query(actor=admin,organization=other),'42501')
for name,change in [
 ('inactive org',f"update organizations set active=false where id='{org}';"),
 ('suspended org',f"update organizations set suspended=true where id='{org}';"),
 ('inactive canonical membership',f"update org_members set is_active=false where org_id='{org}' and user_id='{owner}';"),
 ('tracker canonical role',f"update org_members set role='tracker' where org_id='{org}' and user_id='{owner}';"),
 ('revoked legacy membership',f"update memberships set revoked_at=clock_timestamp() where org_id='{org}' and user_id='{owner}';"),
 ('viewer legacy role',f"update memberships set role='viewer' where org_id='{org}' and user_id='{owner}';")]:
 denied(name,query(pre="begin;"+change+"set local request.jwt.claims='{\"role\":\"service_role\"}';set local role service_role;"),'42501')
def create():
 due=datetime.datetime.now(datetime.timezone.utc)+datetime.timedelta(days=1)
 command={'action':'create','template_job_id':job,'due_at':due.isoformat(),'expires_at':(due+datetime.timedelta(hours=1)).isoformat()}
 return json.loads(good(prefix+f"select public.write_operation_automation_schedule('{org}','{owner}','{uuid.uuid4()}',{lit(command)});commit;"))['schedule']['id']
# Fixture-only clock maturation in an isolated local database. Never run against Preview.
anchor=datetime.datetime.now(datetime.timezone.utc)
def mature(ids,due_minutes=-30,expires_minutes=60):
 ids_sql=','.join("'"+x+"'" for x in ids)
 due=(anchor+datetime.timedelta(minutes=due_minutes)).isoformat();expires=(anchor+datetime.timedelta(minutes=expires_minutes)).isoformat();created=(anchor-datetime.timedelta(hours=3)).isoformat()
 good(f"alter table operation_automation_schedules disable trigger user;alter table operation_automation_schedule_events disable trigger user;update operation_automation_schedules set created_at='{created}',updated_at='{created}',due_at='{due}',expires_at='{expires}' where id in ({ids_sql});update operation_automation_schedule_events e set recorded_at=s.created_at,due_at=s.due_at,expires_at=s.expires_at from operation_automation_schedules s where e.schedule_id=s.id and s.id in ({ids_sql});alter table operation_automation_schedule_events enable trigger user;alter table operation_automation_schedules enable trigger user;")
due=[create() for _ in range(7)];mature(due)
older=create();mature([older],due_minutes=-60)
future=create();expired=create();mature([expired],due_minutes=-120,expires_minutes=-60)
cancelled=create();mature([cancelled]);good(prefix+f"select public.write_operation_automation_schedule('{org}','{owner}','{uuid.uuid4()}',{lit({'action':'cancel','schedule_id':cancelled,'expected_version':'1'})});commit;")
def data_hash():return good("select md5(jsonb_build_object('schedules',(select jsonb_agg(to_jsonb(s) order by id) from operation_automation_schedules s),'events',(select jsonb_agg(to_jsonb(e) order by id) from operation_automation_schedule_events e),'ops',(select jsonb_agg(to_jsonb(o) order by operation_id) from operation_automation_schedule_operations o),'jobs',(select jsonb_agg(to_jsonb(j) order by id) from operation_automation_jobs j))::text)")
before_data=data_hash();page=read();expected=[older]+sorted(due)
record('due-only ordered oldest then UUID', [x['id'] for x in page['items']]==expected[:5])
record('bounded five and explicit remainder',len(page['items'])==5 and page['limit']==5 and page['due_count']==8 and page['has_more'])
record('future and expired and terminal excluded',not {future,expired,cancelled}&set(x['id'] for x in page['items']))
record('expired counted without mutation',page['expired_count']==1)
record('next future due reported',page['next_due_at']==good(f"select to_char(due_at at time zone 'UTC','YYYY-MM-DD\"T\"HH24:MI:SS.US\"Z\"') from operation_automation_schedules where id='{future}'"))
record('source and original actor flags current',all(x['source_versions_current'] and x['scheduled_actor_active'] for x in page['items']))
one=read('1');record('limit one enforced',len(one['items'])==1 and one['items'][0]['id']==older and one['has_more'])
record('admin can select owner schedules',read(actor=admin)['items']==page['items'])
record('organization data isolated',read(organization=other)['items']==[])
revoked=json.loads(good(query(actor=admin,pre=f"begin;update memberships set revoked_at=clock_timestamp() where org_id='{org}' and user_id='{owner}';set local request.jwt.claims='{{\"role\":\"service_role\"}}';set local role service_role;").replace('commit;','rollback;')))
record('revoked original actor marked but not silently omitted',len(revoked['items'])==5 and all(not x['scheduled_actor_active'] for x in revoked['items']))
stale=json.loads(good(query(pre=f"begin;update work_orders set version=version+1 where id='{order}';set local request.jwt.claims='{{\"role\":\"service_role\"}}';set local role service_role;").replace('commit;','rollback;')))
record('changed sources marked without a dispatch',all(not x['source_versions_current'] for x in stale['items']))
with concurrent.futures.ThreadPoolExecutor(2) as pool:results=list(pool.map(sql,[query(),query()]))
record('concurrent reads are observations not claims',all(p.returncode==0 for p in results) and json.loads(results[0].stdout)['items']==json.loads(results[1].stdout)['items'])
record('all selection data hashes unchanged',data_hash()==before_data)
record('prior function definitions unchanged',functions()==before_functions)
record('STABLE definer limits service-only',good("select provolatile='s' and prosecdef and not has_function_privilege('anon',oid,'EXECUTE') and not has_function_privilege('authenticated',oid,'EXECUTE') and has_function_privilege('service_role',oid,'EXECUTE') and proconfig @> array['search_path=\"\"','TimeZone=UTC','lock_timeout=2s','statement_timeout=15s'] from pg_proc where oid='public.read_operation_automation_dispatch_candidates(uuid,uuid,integer)'::regprocedure")=='t')
good(rollback);record('rollback with data removes only selector',good("select to_regprocedure('public.read_operation_automation_dispatch_candidates(uuid,uuid,integer)') is null")=='t' and data_hash()==before_data and functions()==before_functions)
good(migration);record('reapply preserves stable selection',read()['items']==page['items'])
(out/'GEOFIELD_AUTOMATION_STAGE7IDA_SQL_TESTS.json').write_text(json.dumps({'postgres':good('show server_version'),'network':'none','fixture_clock_shift':True,'checks':checks,'passed':len(checks)},indent=2),encoding='utf-8')
(out/'GEOFIELD_AUTOMATION_STAGE7IDA_FIXTURES.json').write_text(json.dumps({'empty':empty,'candidates':page},indent=2),encoding='utf-8')
print(json.dumps({'passed':len(checks),'failed':0}))
