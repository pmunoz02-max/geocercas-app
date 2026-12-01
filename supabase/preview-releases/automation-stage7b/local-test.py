from pathlib import Path
import subprocess,json,time,sys,uuid,concurrent.futures
repo=Path(__file__).resolve().parents[3];out=Path(sys.argv[1]);out.mkdir(parents=True,exist_ok=True);container='geofield-stage7b-local'
assert subprocess.check_output(['docker','inspect','--format','{{.HostConfig.NetworkMode}}',container],text=True).strip()=='none'
def sql(q):return subprocess.run(['docker','exec','-i',container,'psql','-X','-qAt','-U','postgres','-v','ON_ERROR_STOP=1','-v','VERBOSITY=verbose'],input=q,text=True,capture_output=True,timeout=40)
def good(q):
 p=sql(q)
 if p.returncode:raise RuntimeError(p.stderr)
 return p.stdout.strip()
for _ in range(20):
 if sql('select 1').returncode==0:break
 time.sleep(.5)
good('DROP SCHEMA public CASCADE;CREATE SCHEMA public;DROP SCHEMA IF EXISTS operation_automation_private CASCADE;DROP ROLE IF EXISTS anon;DROP ROLE IF EXISTS authenticated;DROP ROLE IF EXISTS service_role;create role anon;create role authenticated;create role service_role;grant usage on schema public to anon,authenticated,service_role;create table public.organizations(id uuid primary key,active boolean,suspended boolean);create table public.org_members(org_id uuid,user_id uuid,role text,is_active boolean,primary key(org_id,user_id));create table public.memberships(org_id uuid,user_id uuid,role text,revoked_at timestamptz,primary key(org_id,user_id));create table public.work_orders(id uuid primary key,org_id uuid,version bigint,title text,unique(org_id,id));')
base=repo/'supabase/migrations/20261201043056_automation_stage7a_preview.sql';migration=repo/'supabase/migrations/20261201110013_automation_stage7b_preview.sql';rollback=repo/'supabase/preview-releases/automation-stage7b/rollback.sql'
good(base.read_text());old_functions=good("select md5(string_agg(pg_get_functiondef(oid),'' order by proname)) from pg_proc where pronamespace='operation_automation_private'::regnamespace")
good(migration.read_text());good(rollback.read_text());good(migration.read_text())
org='10000000-0000-4000-8000-000000000001';other='10000000-0000-4000-8000-000000000002';owner='20000000-0000-4000-8000-000000000001';admin='20000000-0000-4000-8000-000000000003';tracker='20000000-0000-4000-8000-000000000002';order='30000000-0000-4000-8000-000000000001';second='30000000-0000-4000-8000-000000000002';foreign='30000000-0000-4000-8000-000000000003'
good(f"insert into organizations values('{org}',true,false),('{other}',true,false);insert into org_members values('{org}','{owner}','owner',true),('{org}','{admin}','admin',true),('{org}','{tracker}','tracker',true);insert into memberships select org_id,user_id,role,null::timestamptz from org_members;insert into work_orders values('{order}','{org}',9007199254740993,'one'),('{second}','{org}',3,'two'),('{foreign}','{other}',1,'foreign');")
request={'schema_version':1,'format':'csv','group_by':'order','language':'es','time_zone':'America/Guayaquil','from':None,'to':None,'orders':[{'id':second,'version':'3'},{'id':order,'version':'9007199254740993'}]}
prefix="begin;set local role service_role;set local request.jwt.claims='{\"role\":\"service_role\"}';"
def literal(x):return "'"+json.dumps(x).replace("'","''")+"'::jsonb" if x is not None else 'null'
def call(r=None,op=None,actor=owner,o=org):return f"select public.request_operation_automation('{o}','{actor}','{op or uuid.uuid4()}',{literal(r if r is not None else request)});"
def read(mode='requests',id=None,cursor=None,actor=owner,o=org):return f"select public.read_operation_automation('{o}','{actor}','{mode}',"+(f"'{id}'" if id else 'null')+f",{literal(cursor)});"
checks=[{'name':'empty rollback/reapply','passed':True}]
def check(name,q,code=None,condition=None):
 p=sql(q);ok=p.returncode!=0 and code in p.stderr if code else p.returncode==0 and (condition(p.stdout.strip()) if condition else True);checks.append({'name':name,'passed':ok})
 if not ok:raise AssertionError(name+' '+p.stderr+' '+p.stdout)
op=str(uuid.uuid4());first=json.loads(good(prefix+call(op=op)+'commit;'));job=first['job']['id']
check('one request two source refs one event',"select (select count(*) from operation_automation_jobs)=1 and (select count(*) from operation_automation_job_orders)=2 and (select count(*) from operation_automation_events)=1",condition=lambda s:s=='t')
assert first['orders'][0]['expected_version']=='9007199254740993';assert first['execution_enabled'] is False
(out/'GEOFIELD_AUTOMATION_STAGE7B_SQL_SAMPLE.json').write_text(json.dumps(first,indent=2),encoding='utf-8')
check('identical replay returns original response',prefix+call(op=op)+'commit;',condition=lambda s:json.loads(s)==first)
reverse={**request,'orders':list(reversed(request['orders']))}
check('reordered references canonical replay',prefix+call(reverse,op=op)+'commit;',condition=lambda s:json.loads(s)==first)
check('same operation different payload conflicts',prefix+call({**request,'format':'xlsx'},op=op),'PT409')
check('other manager cannot replay operation as its own',prefix+call(op=op,actor=admin),'PT409')
good(f"update work_orders set version=version+1 where id='{order}'")
check('replay survives later source revision',prefix+call(op=op)+'commit;',condition=lambda s:json.loads(s)==first)
check('new operation with stale source conflicts',prefix+call(),'40001')
good(f"update work_orders set version=version-1 where id='{order}'")
check('lookup by operation recovers uncertain result',prefix+read('operation',op)+'commit;',condition=lambda s:json.loads(s)==first)
check('lookup by job matches original',prefix+read('request',job)+'commit;',condition=lambda s:json.loads(s)==first)
check('missing job returns not found',prefix+read('request',str(uuid.uuid4())),'P0002')
check('org boundary denied',prefix+read('request',job,o=other),'42501')
for role in ('anon','authenticated'):
 for statement in (call(),read()):check(role+' RPC denied','begin;set local role '+role+";set local request.jwt.claims='{\"role\":\"service_role\"}';"+statement,'42501')
check('service requires service claims',"begin;set local role service_role;set local request.jwt.claims='{\"role\":\"authenticated\"}';"+call(),'42501')
check('tracker denied',prefix+call(actor=tracker),'42501')
for mode in ('request','read'):
 statement=call(op=op) if mode=='request' else read()
 for name,change in [('canonical disabled',f"update org_members set is_active=false where user_id='{owner}';"),('legacy revoked',f"update memberships set revoked_at=now() where user_id='{owner}';"),('org suspended',f"update organizations set suspended=true where id='{org}';")]:check(name+' '+mode,'begin;'+change+prefix.replace('begin;','')+statement,'42501')
for name,patch in [('PDF unsupported',{'format':'pdf'}),('external target unsupported',{'destination':'https://example.test'}),('numeric version unsafe',{'orders':[{'id':order,'version':9007199254740993}]}),('duplicate source',{'orders':[request['orders'][0]]*2}),('empty sources',{'orders':[]}),('unknown zone',{'time_zone':'Mars/Unknown'})]:check(name,prefix+call({**request,**patch}),'22023')
check('foreign source denied',prefix+call({**request,'orders':[{'id':foreign,'version':'1'}]}),'42501')
for cursor in ({},{'snapshot_at':'future','after_at':'bad','after_id':job},{'snapshot_at':'2999-01-01T00:00:00.000000Z','after_at':'2999-01-01T00:00:00.000000Z','after_id':job}):check('invalid cursor '+str(cursor),prefix+read(cursor=cursor),'22023')
period={**request,'from':'2026-11-28T00:00:00.000001-05:00','to':'2026-11-29T00:00:00-05:00'};period_op=str(uuid.uuid4());p=json.loads(good(prefix+call(period,period_op)+'commit;'))
period_utc={**period,'from':'2026-11-28T05:00:00.000001Z','to':'2026-11-29T05:00:00Z'}
check('equivalent offsets replay exactly',prefix+call(period_utc,period_op)+'commit;',condition=lambda s:json.loads(s)==p)
with concurrent.futures.ThreadPoolExecutor() as pool:
 race=str(uuid.uuid4());a=pool.submit(sql,prefix+call(op=race)+'select pg_sleep(1);commit;');time.sleep(.2);b=pool.submit(sql,prefix+call(op=race)+'commit;');pa,pb=a.result(),b.result()
 # pg_sleep contributes an empty output line only.
 ok=pa.returncode==pb.returncode==0 and json.loads(pa.stdout.strip())==json.loads(pb.stdout.strip());checks.append({'name':'concurrent identical requests replay one response','passed':ok})
 assert ok,pa.stderr+pb.stderr
check('race has exactly one audit',f"select count(*) from operation_automation_events e join operation_automation_jobs j on j.id=e.job_id where j.operation_id='{race}'",condition=lambda s:s=='1')
with concurrent.futures.ThreadPoolExecutor() as pool:
 race=str(uuid.uuid4());a=pool.submit(sql,prefix+call(op=race)+'select pg_sleep(1);commit;');time.sleep(.2);b=pool.submit(sql,prefix+call({**request,'format':'xlsx'},race)+'commit;');pa,pb=a.result(),b.result();checks.append({'name':'concurrent changed payload conflicts without second job','passed':pa.returncode==0 and pb.returncode!=0 and 'PT409' in pb.stderr})
good(prefix+'select public.request_operation_automation(\''+org+'\',\''+owner+'\',gen_random_uuid(),'+literal(request)+') from generate_series(1,55);commit;')
page1=json.loads(good(prefix+read()+'commit;'));assert len(page1['items'])==50 and page1['has_more'];cursor=page1['next_cursor'];latest=str(uuid.uuid4());good(prefix+call(op=latest)+'commit;');page2=json.loads(good(prefix+read(cursor=cursor)+'commit;'))
checks.append({'name':'snapshot keyset has no duplicate or later insertion','passed':not set(x['id'] for x in page1['items'])&set(x['id'] for x in page2['items']) and not page2['has_more'] and all(x['operation_id']!=latest for x in page1['items']+page2['items'])})
checks.append({'name':'microsecond cursor matches last real row','passed':cursor['after_at']==page1['items'][-1]['requested_at'] and cursor['after_id']==page1['items'][-1]['id'] and len(cursor['after_at'].split('.')[1])==7})
(out/'GEOFIELD_AUTOMATION_STAGE7B_SQL_LIST_SAMPLE.json').write_text(json.dumps(page1,indent=2),encoding='utf-8')
for role in ('anon','authenticated','service_role'):
 for table in ('operation_automation_jobs','operation_automation_job_orders','operation_automation_events'):
  for statement in (f'select * from {table}',f'insert into {table} default values',f'update {table} set org_id=org_id',f'delete from {table}'):
   check('closed '+role+' '+statement,'begin;set local role '+role+';'+statement,'42501')
check('old7A helpers untouched',"select md5(string_agg(pg_get_functiondef(oid),'' order by proname)) from pg_proc where pronamespace='operation_automation_private'::regnamespace and proname in ('guard_request','guard_child','seed_request','freeze_record')",condition=lambda s:s==old_functions)
hashes=good("select md5(jsonb_agg(to_jsonb(j) order by id)::text) from operation_automation_jobs j")
good(rollback.read_text());check('rollback preserves stored7A requests',"select md5(jsonb_agg(to_jsonb(j) order by id)::text) from operation_automation_jobs j",condition=lambda s:s==hashes);good(migration.read_text());check('reapply keeps original replay',prefix+call(op=op)+'commit;',condition=lambda s:json.loads(s)==first)
assert all(c['passed'] for c in checks)
(out/'GEOFIELD_AUTOMATION_STAGE7B_SQL_TESTS.json').write_text(json.dumps({'synthetic_local_only':True,'network':'none','passed':len(checks),'failed':0,'checks':checks},indent=2),encoding='utf-8');print(json.dumps({'passed':len(checks),'failed':0}))
