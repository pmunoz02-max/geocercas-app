from pathlib import Path
import subprocess,json,sys,time,uuid,datetime,concurrent.futures
repo=Path(__file__).resolve().parents[3];folder=Path(__file__).resolve().parent;out=Path(sys.argv[1]);out.mkdir(parents=True,exist_ok=True);container='geofield-stage7ib-local'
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
for name in ['20261201043056_automation_stage7a_preview.sql','20261201110013_automation_stage7b_preview.sql','20261201112049_automation_stage7c_preview.sql','20261201141315_automation_stage7ia_preview.sql']:good((repo/'supabase/migrations'/name).read_text(encoding='utf-8'))
org='10000000-0000-4000-8000-000000000001';other='10000000-0000-4000-8000-000000000002';owner='20000000-0000-4000-8000-000000000001';admin='20000000-0000-4000-8000-000000000002';tracker='20000000-0000-4000-8000-000000000003';order='30000000-0000-4000-8000-000000000001'
good(f"insert into organizations values('{org}',true,false),('{other}',true,false);insert into org_members values('{org}','{owner}','owner',true),('{org}','{admin}','admin',true),('{org}','{tracker}','tracker',true);insert into memberships select org_id,user_id,role,null::timestamptz from org_members;insert into work_orders values('{order}','{org}',9007199254740993,'Synthetic');")
def lit(v):return "'"+json.dumps(v).replace("'","''")+"'::jsonb"
prefix="begin;set local request.jwt.claims='{\"role\":\"service_role\"}';set local role service_role;"
request={'schema_version':1,'format':'csv','group_by':'order','language':'es','time_zone':'America/Guayaquil','from':None,'to':None,'orders':[{'id':order,'version':'9007199254740993'}]}
job=good(prefix+f"select public.request_operation_automation('{org}','{owner}','{uuid.uuid4()}',{lit(request)})#>>'{{job,id}}';commit;")
before_hash=good("select md5(string_agg(pg_get_functiondef(oid),'' order by oid)) from pg_proc where pronamespace='operation_automation_private'::regnamespace")
migration=(folder/'proposed.sql').read_text(encoding='utf-8');rollback=(folder/'rollback-empty.sql').read_text(encoding='utf-8')
ante=good("begin;set local request.jwt.claims='{\"role\":\"service_role\"}';"+f"insert into operation_automation_schedules(org_id,operation_id,scheduled_by,last_actor_id,template_job_id,due_at,expires_at,status,version) values('{org}',gen_random_uuid(),'{owner}','{owner}','{job}',clock_timestamp()+interval '1 day',clock_timestamp()+interval '25 hours','pending',1) returning id;commit;")
good(migration);good(rollback);assert good(f"select count(*)=1 from operation_automation_schedules where id='{ante}'")=='t';good(migration)
checks=[{'name':'rollback and reapply preserve 7I-A tables','passed':True}]
def check(name,q,code=None):
 p=sql(q);ok=p.returncode!=0 and code in p.stderr if code else p.returncode==0 and p.stdout.strip()=='t';checks.append({'name':name,'passed':ok})
 if not ok:raise AssertionError(name+' '+p.stderr+' '+p.stdout)
def create_command():
 due=datetime.datetime.now(datetime.timezone.utc)+datetime.timedelta(days=1);return {'action':'create','template_job_id':job,'due_at':due.isoformat(),'expires_at':(due+datetime.timedelta(hours=1)).isoformat()}
def call(c,op=None,actor=owner,o=org):return prefix+f"select public.write_operation_automation_schedule('{o}','{actor}','{op or uuid.uuid4()}',{lit(c)});commit;"
def read(mode='schedules',sid=None,c=None,actor=owner,o=org):return prefix+f"select public.read_operation_automation_schedule('{o}','{actor}','{mode}',"+(f"'{sid}'" if sid else 'null')+','+(lit(c) if c else 'null')+');commit;'
command=create_command();operation=str(uuid.uuid4());first=json.loads(good(call(command,operation)));sid=first['schedule']['id']
assert json.loads(good(call(command,operation)))==first
checks.append({'name':'creation replay same receipt and schedule','passed':True})
check('one audit and one journal',f"select (select count(*) from operation_automation_schedule_events where schedule_id='{sid}')=1 and (select count(*) from operation_automation_schedule_operations where schedule_id='{sid}')=1")
check('body conflict',call({**command,'expires_at':(datetime.datetime.fromisoformat(command['expires_at'])+datetime.timedelta(minutes=1)).isoformat()},operation),'PT409')
check('actor conflict',call(command,operation,admin),'PT409')
check('operation recovery limited to actor',read('operation',operation,actor=admin),'42501')
assert json.loads(good(read('operation',operation)))==first
for name,c,code in [('extra field',{**command,'email':'x'},'22023'),('unknown action',{'action':'run'},'22023'),('naive timestamp',{**command,'due_at':'2026-12-02T10:00:00'},'22023'),('invalid timestamp',{**command,'due_at':'2026-02-30T10:00:00Z'},'22008'),('numeric version',{'action':'cancel','schedule_id':sid,'expected_version':1},'22023'),('overflow version',{'action':'cancel','schedule_id':sid,'expected_version':'9999999999999999999'},'22003'),('invalid UUID',{**command,'template_job_id':'bad'},'22023'),('invalid window',{**command,'expires_at':command['due_at']},'22023')]:check(name,call(c),code)
check('tracker write',call(command,actor=tracker),'42501');check('tracker read',read(actor=tracker),'42501');check('cross organization',read('schedule',sid,o=other),'42501')
check('no service claim',f"set role service_role;select public.write_operation_automation_schedule('{org}','{owner}','{uuid.uuid4()}',{lit(command)})",'42501')
check('stale expected version',call({'action':'cancel','schedule_id':sid,'expected_version':'2'}),'PT409')
check('early dispatch no job',call({'action':'dispatch','schedule_id':sid,'expected_version':'1'}),'PT409')
check('early expiry',call({'action':'expire','schedule_id':sid,'expected_version':'1'}),'PT409')
cancel={'action':'cancel','schedule_id':sid,'expected_version':'1'};cancel_op=str(uuid.uuid4());cancelled=json.loads(good(call(cancel,cancel_op,admin)));assert json.loads(good(call(cancel,cancel_op,admin)))==cancelled
checks.append({'name':'admin cancellation replay','passed':True})
assert json.loads(good(call(command,operation)))==first
checks.append({'name':'old create receipt remains historical after cancellation','passed':True})
check('terminal rejects new operations',call(cancel),'PT409')
detail=json.loads(good(read('schedule',sid)));assert len(detail['events'])==2 and detail['schedule']['status']=='cancelled'
# This fixture-only clock shift is local, not a real scheduled wait.
def mature(target,expired=False):
 expiry="clock_timestamp()-interval '30 minutes'" if expired else "clock_timestamp()+interval '1 hour'"
 good(f"alter table operation_automation_schedules disable trigger user;alter table operation_automation_schedule_events disable trigger user;update operation_automation_schedules set created_at=clock_timestamp()-interval '2 hours',updated_at=clock_timestamp()-interval '2 hours',due_at=clock_timestamp()-interval '1 hour',expires_at={expiry} where id='{target}';update operation_automation_schedule_events e set recorded_at=s.created_at,due_at=s.due_at,expires_at=s.expires_at from operation_automation_schedules s where e.schedule_id=s.id and s.id='{target}';alter table operation_automation_schedule_events enable trigger user;alter table operation_automation_schedules enable trigger user;")
def fresh():return json.loads(good(call(create_command())))['schedule']['id']
target=fresh();mature(target);dispatch={'action':'dispatch','schedule_id':target,'expected_version':'1'};dop=str(uuid.uuid4());dispatched=json.loads(good(call(dispatch,dop,admin)));assert json.loads(good(call(dispatch,dop,admin)))==dispatched
check('one dispatched request, references, audit and receipts',f"select s.status='dispatched' and j.operation_id=s.id and j.requested_by=s.scheduled_by and (select count(*) from operation_automation_jobs where operation_id=s.id)=1 and (select count(*) from operation_automation_schedule_events where schedule_id=s.id)=2 and (select count(*) from operation_automation_schedule_operations where schedule_id=s.id)=2 from operation_automation_schedules s join operation_automation_jobs j on j.id=s.dispatched_job_id where s.id='{target}'")
expired=fresh();mature(expired,True);ec={'action':'expire','schedule_id':expired,'expected_version':'1'};assert json.loads(good(call(ec)))['schedule']['status']=='expired';check('expired cannot dispatch',call({**ec,'action':'dispatch'}),'PT409')
revoked=fresh();mature(revoked)
check('revoked original requester cannot dispatch',f"begin;update memberships set revoked_at=clock_timestamp() where user_id='{owner}';set local request.jwt.claims='{{\"role\":\"service_role\"}}';set local role service_role;select public.write_operation_automation_schedule('{org}','{admin}','{uuid.uuid4()}',{lit({'action':'dispatch','schedule_id':revoked,'expected_version':'1'})});",'42501')
check('source change cannot dispatch',f"begin;update work_orders set version=version+1 where id='{order}';set local request.jwt.claims='{{\"role\":\"service_role\"}}';set local role service_role;select public.write_operation_automation_schedule('{org}','{owner}','{uuid.uuid4()}',{lit({'action':'dispatch','schedule_id':revoked,'expected_version':'1'})});",'40001')
check('failed dispatch leaves no request or new event',f"select status='pending' and (select count(*) from operation_automation_jobs where operation_id='{revoked}')=0 and (select count(*) from operation_automation_schedule_events where schedule_id='{revoked}')=1 from operation_automation_schedules where id='{revoked}'")
race_command=create_command();race_op=str(uuid.uuid4())
with concurrent.futures.ThreadPoolExecutor(2) as pool:results=list(pool.map(sql,[call(race_command,race_op),call(race_command,race_op)]))
assert all(p.returncode==0 for p in results) and json.loads(results[0].stdout)==json.loads(results[1].stdout)
checks.append({'name':'real concurrent identical create','passed':True})
race=fresh();mature(race)
with concurrent.futures.ThreadPoolExecutor(2) as pool:results=list(pool.map(sql,[call({'action':'dispatch','schedule_id':race,'expected_version':'1'}),call({'action':'cancel','schedule_id':race,'expected_version':'1'})]))
assert sum(p.returncode==0 for p in results)==1 and sum('PT409' in p.stderr for p in results)==1
check('cancel dispatch race atomic',f"select (status='dispatched' and (select count(*) from operation_automation_jobs where operation_id='{race}')=1 or status='cancelled' and (select count(*) from operation_automation_jobs where operation_id='{race}')=0) and (select count(*) from operation_automation_schedule_events where schedule_id='{race}')=2 from operation_automation_schedules where id='{race}'")
collision=fresh();mature(collision)
good(prefix+f"select public.request_operation_automation('{org}','{owner}','{collision}',{lit(request)});commit;")
check('manual operation cannot preempt fresh dispatch',call({'action':'dispatch','schedule_id':collision,'expected_version':'1'}),'PT409')
check('preempted schedule remains pending',f"select status='pending' and version=1 from operation_automation_schedules where id='{collision}'")
for _ in range(51):good(call(create_command()))
page=json.loads(good(read()));assert len(page['items'])==50 and page['has_more'];next_page=json.loads(good(read(c=page['next_cursor'])));assert not set(x['id'] for x in page['items'])&set(x['id'] for x in next_page['items'])
checks.append({'name':'real two-page keyset without duplicates','passed':True})
check('invalid future snapshot',read(c={'snapshot_at':'2099-01-01T00:00:00.000000Z','after_at':'2099-01-01T00:00:00.000000Z','after_id':sid}),'22023')
for role in ['anon','authenticated','service_role']:
 for command_sql in ['select * from','insert into','update','delete from','truncate']:
  q=command_sql+' public.operation_automation_schedule_operations'+(' default values' if command_sql=='insert into' else ' set actor_id=actor_id' if command_sql=='update' else '')
  check(role+' journal '+command_sql,'set role '+role+';'+q,'42501')
 for fn in ['schedule_command(null::jsonb)','schedule_document(null::public.operation_automation_schedules)','guard_schedule_operation()']:
  check(role+' helper '+fn,'set role '+role+';select operation_automation_private.'+fn,'42501')
for role in ['anon','authenticated']:
 for fn in [f"write_operation_automation_schedule('{org}','{owner}',gen_random_uuid(),{lit(command)})",f"read_operation_automation_schedule('{org}','{owner}','schedules',null,null)"]:
  check(role+' public RPC','set role '+role+';select public.'+fn,'42501')
check('immutable receipt',"update operation_automation_schedule_operations set command_sha256=repeat('a',64)",'42501')
check('no receipt truncation','truncate operation_automation_schedule_operations','42501')
check('rollback refuses receipt loss',rollback,'55000')
check('read stable, service only',"select provolatile='s' and not has_function_privilege('anon',oid,'EXECUTE') and not has_function_privilege('authenticated',oid,'EXECUTE') and has_function_privilege('service_role',oid,'EXECUTE') from pg_proc where oid='public.read_operation_automation_schedule(uuid,uuid,text,uuid,jsonb)'::regprocedure")
assert before_hash==good("select md5(string_agg(pg_get_functiondef(oid),'' order by oid)) from pg_proc where pronamespace='operation_automation_private'::regnamespace and proname not in ('schedule_command','schedule_document','guard_schedule_operation')")
checks.append({'name':'7A to 7I-A functions unchanged','passed':True})
fixtures=repo/'src/test/fixtures/automation-schedules';fixtures.mkdir(parents=True,exist_ok=True)
for name,v in [('create',first),('cancel',cancelled),('dispatch',dispatched),('detail',detail),('list',page)]:
 (fixtures/(name+'.json')).write_text(json.dumps(v,indent=2),encoding='utf-8')
(out/'GEOFIELD_AUTOMATION_STAGE7IB_SQL_TESTS.json').write_text(json.dumps({'postgres':good('show server_version'),'network':'none','fixture_clock_shift':True,'checks':checks,'passed':len(checks)},indent=2),encoding='utf-8')
print(json.dumps({'passed':len(checks),'failed':0}))
