from pathlib import Path
import subprocess,json,time,sys,uuid,concurrent.futures
repo=Path(__file__).resolve().parents[3];out=Path(sys.argv[1]);out.mkdir(parents=True,exist_ok=True);container='geofield-stage7c-local'
assert subprocess.check_output(['docker','inspect','--format','{{.HostConfig.NetworkMode}}',container],text=True).strip()=='none'
def sql(q):return subprocess.run(['docker','exec','-i',container,'psql','-X','-qAt','-U','postgres','-v','ON_ERROR_STOP=1','-v','VERBOSITY=verbose'],input=q,text=True,capture_output=True,timeout=45)
def good(q):
 p=sql(q)
 if p.returncode:raise RuntimeError(p.stderr)
 return p.stdout.strip()
for _ in range(20):
 if sql('select 1').returncode==0:break
 time.sleep(.5)
good("DROP SCHEMA public CASCADE;CREATE SCHEMA public;DROP SCHEMA IF EXISTS operation_automation_private CASCADE;DROP ROLE IF EXISTS anon;DROP ROLE IF EXISTS authenticated;DROP ROLE IF EXISTS service_role;create role anon;create role authenticated;create role service_role;grant usage on schema public to anon,authenticated,service_role;create table organizations(id uuid primary key,active boolean,suspended boolean);create table org_members(org_id uuid,user_id uuid,role text,is_active boolean,primary key(org_id,user_id));create table memberships(org_id uuid,user_id uuid,role text,revoked_at timestamptz,primary key(org_id,user_id));create table work_orders(id uuid primary key,org_id uuid,version bigint,title text,unique(org_id,id));")
for name in ('20261201043056_automation_stage7a_preview.sql','20261201110013_automation_stage7b_preview.sql'):good((repo/'supabase/migrations'/name).read_text())
old_hash=good("select md5(string_agg(pg_get_functiondef(oid),'' order by proname)) from pg_proc where pronamespace='operation_automation_private'::regnamespace or proname in ('request_operation_automation','read_operation_automation')")
migration=repo/'supabase/migrations/20261201112049_automation_stage7c_preview.sql';rollback=repo/'supabase/preview-releases/automation-stage7c/rollback-empty.sql'
good(migration.read_text());good(rollback.read_text());good(migration.read_text())
org='10000000-0000-4000-8000-000000000001';other='10000000-0000-4000-8000-000000000002';owner='20000000-0000-4000-8000-000000000001';admin='20000000-0000-4000-8000-000000000003';tracker='20000000-0000-4000-8000-000000000002';order='30000000-0000-4000-8000-000000000001';second='30000000-0000-4000-8000-000000000002';worker=str(uuid.uuid4());worker2=str(uuid.uuid4())
good(f"insert into organizations values('{org}',true,false),('{other}',true,false);insert into org_members values('{org}','{owner}','owner',true),('{org}','{admin}','admin',true),('{org}','{tracker}','tracker',true);insert into memberships select org_id,user_id,role,null::timestamptz from org_members;insert into work_orders values('{order}','{org}',9007199254740993,'one'),('{second}','{org}',3,'two');")
prefix="begin;set local role service_role;set local request.jwt.claims='{\"role\":\"service_role\"}';"
def literal(x):return "'"+json.dumps(x).replace("'","''")+"'::jsonb"
request={'schema_version':1,'format':'csv','group_by':'order','language':'es','time_zone':'America/Guayaquil','from':None,'to':None,'orders':[{'id':second,'version':'3'},{'id':order,'version':'9007199254740993'}]}
def job():return json.loads(good(prefix+f"select request_operation_automation('{org}','{owner}','{uuid.uuid4()}',{literal(request)});commit;"))['job']['id']
def command(action='claim',receipt=None,w=worker):
 e=receipt['execution'] if receipt else {};return {'action':action,'worker_id':None if action=='cancel' else w,'lease_id':e.get('lease_id') if action in ('renew','fail') else None,'fence':e.get('fence') if action in ('renew','fail') else None,'failure_code':'transient_timeout' if action=='fail' else None}
def call(j,c=None,op=None,actor=owner,o=org):return f"select control_operation_automation('{o}','{actor}','{j}','{op or uuid.uuid4()}',{literal(c or command())});"
def control(j,c=None,op=None):return json.loads(good(prefix+call(j,c,op)+'commit;'))
def read(j,actor=owner,o=org):return f"select read_operation_automation_execution('{o}','{actor}','{j}');"
checks=[{'name':'empty rollback/reapply','passed':True}]
def check(name,q,code=None,condition=None):
 p=sql(q);ok=p.returncode!=0 and code in p.stderr if code else p.returncode==0 and (condition(p.stdout.strip()) if condition else True);checks.append({'name':name,'passed':ok})
 if not ok:raise AssertionError(name+' '+p.stderr+' '+p.stdout)
def expire(j):good(f"update operation_automation_executions set attempt_started_at=clock_timestamp()-interval '400 seconds',lease_until=clock_timestamp()-interval '200 seconds' where job_id='{j}'")
def due(j):good(f"update operation_automation_executions set next_attempt_at=clock_timestamp()-interval '1 second' where job_id='{j}'")
j=job();op=str(uuid.uuid4());first=control(j,op=op)
assert first['execution']['state']=='reserved' and first['execution']['attempts']==1 and first['artifact_execution_enabled'] is False
check('claim replay identical no extra attempt',prefix+call(j,op=op)+'commit;',condition=lambda s:json.loads(s)==first)
check('one attempt one immutable event',f"select attempts=1 and version=1 and (select count(*) from operation_automation_execution_operations where job_id='{j}')=1 from operation_automation_executions where job_id='{j}'",condition=lambda s:s=='t')
check('different payload operation conflict',prefix+call(j,command(w=worker2),op),'PT409')
check('different actor operation conflict',prefix+call(j,op=op,actor=admin),'PT409')
check('different job operation conflict',prefix+call(job(),op=op),'PT409')
check('active lease cannot be stolen',prefix+call(j,command(w=worker2)),'PT409')
renew_op=str(uuid.uuid4());renewed=control(j,command('renew',first),renew_op)
check('renew replay historical exact',prefix+call(j,command('renew',first),renew_op)+'commit;',condition=lambda s:json.loads(s)==renewed)
check('renew no new attempt',f"select attempts=1 and version=2 and lease_until<=attempt_started_at+interval '5 minutes' from operation_automation_executions where job_id='{j}'",condition=lambda s:s=='t')
for name,c in [('wrong worker',command('renew',first,w=worker2)),('wrong token',{**command('renew',first),'lease_id':str(uuid.uuid4())}),('wrong fence',{**command('renew',first),'fence':'2'})]:check(name,prefix+call(j,c),'PT409')
expire(j)
check('expired worker cannot renew',prefix+call(j,command('renew',first)),'PT409')
check('expired worker cannot fail',prefix+call(j,command('fail',first)),'PT409')
check('old claim replay stays historical',prefix+call(j,op=op)+'commit;',condition=lambda s:json.loads(s)==first)
second_claim=control(j,command(w=worker2))
assert second_claim['execution']['attempts']==2 and second_claim['execution']['lease_id']!=first['execution']['lease_id']
check('old worker fenced after reclaim',prefix+call(j,command('renew',first)),'PT409')
expire(j);third=control(j);assert third['execution']['attempts']==3
expire(j);exhausted=control(j);assert exhausted['execution']['state']=='exhausted' and exhausted['execution']['attempts']==3
for action in ('claim','renew','fail','cancel'):check('terminal refuses '+action,prefix+call(j,command(action,third)),'PT409')
jfail=job();c1=control(jfail);f1=control(jfail,command('fail',c1));assert f1['execution']['state']=='retry_wait'
check('retry delay enforced',prefix+call(jfail),'PT409')
check('first backoff 30s',f"select next_attempt_at-updated_at=interval '30 seconds' from operation_automation_executions where job_id='{jfail}'",condition=lambda s:s=='t')
due(jfail);c2=control(jfail);f2=control(jfail,command('fail',c2));assert f2['execution']['state']=='retry_wait'
check('second backoff 120s',f"select next_attempt_at-updated_at=interval '120 seconds' from operation_automation_executions where job_id='{jfail}'",condition=lambda s:s=='t')
due(jfail);c3=control(jfail);f3=control(jfail,command('fail',c3));assert f3['execution']['state']=='exhausted'
jperm=job();cp=control(jperm);fp=control(jperm,{**command('fail',cp),'failure_code':'permanent_invalid_source'});assert fp['execution']['state']=='failed'
jcancel=job();cc=control(jcancel);cancel_op=str(uuid.uuid4());cancelled=control(jcancel,command('cancel'),cancel_op)
assert cancelled['execution']['state']=='cancelled' and cancelled['execution']['lease_id'] is None
check('cancel replay identical',prefix+call(jcancel,command('cancel'),cancel_op)+'commit;',condition=lambda s:json.loads(s)==cancelled)
check('cancel immediately fences previous worker',prefix+call(jcancel,command('renew',cc)),'PT409')
jbefore=job();cancel_before=control(jbefore,command('cancel'));assert cancel_before['execution']['attempts']==0
jconf=job();good(f"update work_orders set version=version+1 where id='{second}'");conf=control(jconf);assert conf['execution']['state']=='conflict' and conf['execution']['attempts']==0
good(f"update work_orders set version=version-1 where id='{second}'")
jrenewconf=job();cr=control(jrenewconf);good(f"update work_orders set version=version+1 where id='{order}'");rc=control(jrenewconf,command('renew',cr));assert rc['execution']['state']=='conflict' and rc['execution']['lease_id'] is None
good(f"update work_orders set version=version-1 where id='{order}'")
jexpiry=job();ce=control(jexpiry);good(f"update operation_automation_executions set attempt_started_at=clock_timestamp()-interval '100 seconds',lease_until=clock_timestamp()-interval '1 second' where job_id='{jexpiry}'")
check('expired lease also respects retry delay',prefix+call(jexpiry),'PT409')
jcap=job();cap=control(jcap);good(f"update operation_automation_executions set attempt_started_at=clock_timestamp()-interval '290 seconds',lease_until=clock_timestamp()+interval '9 seconds' where job_id='{jcap}'")
control(jcap,command('renew',cap));check('renew capped at absolute attempt deadline',f"select lease_until=attempt_started_at+interval '5 minutes' from operation_automation_executions where job_id='{jcap}'",condition=lambda s:s=='t')
jsec=job()
for name,change in [('canonical requester disabled',f"update org_members set is_active=false where user_id='{owner}';"),('legacy requester revoked',f"update memberships set revoked_at=now() where user_id='{owner}';"),('org suspended',f"update organizations set suspended=true where id='{org}';")]:
 check(name,'begin;'+change+prefix.replace('begin;','')+call(jsec,actor=admin),'42501')
for statement in (call(jsec,actor=tracker),read(jsec,actor=tracker),call(jsec,o=other),read(jsec,o=other)):
 check('tracker or foreign org denied',prefix+statement,'42501')
check('missing job denied',prefix+call(str(uuid.uuid4())),'P0002')
check('wrong JWT role denied',prefix.replace('service_role\"','authenticated\"')+read(jsec),'42501')
for c in ({**command(),'action':'succeed'},{**command(),'duration':9999},{**command(),'worker_id':'bad'},{**command(),'fence':'1'},{**command('cancel'),'failure_code':'free text'},{**command('renew',first),'fence':1},{**command('fail',first),'failure_code':'arbitrary-secret'}):check('invalid control '+str(c),prefix+call(jsec,c),'22023')
for role in ('anon','authenticated','service_role'):
 for table in ('operation_automation_executions','operation_automation_execution_operations'):
  for statement in (f'select * from {table}',f'insert into {table} default values',f'update {table} set org_id=org_id',f'delete from {table}',f'truncate {table}'):
   check('closed '+role+' '+statement,'begin;set local role '+role+';'+statement,'42501')
 for helper in ('sources_current(null,null)','execution_document(null)'):check('private helper '+role+helper,'begin;set local role '+role+';select operation_automation_private.'+helper,'42501')
 if role!='service_role':
  for statement in (call(jsec),read(jsec)):check('client RPC '+role,'begin;set local role '+role+';'+statement,'42501')
for statement in ('update operation_automation_execution_operations set actor_id=actor_id','delete from operation_automation_execution_operations','truncate operation_automation_execution_operations'):check('immutable journal '+statement,statement,'42501')
atomic=job();good('alter table operation_automation_execution_operations add constraint synthetic_journal_failure check(false) not valid')
check('journal failure aborts reservation atomically',prefix+call(atomic),'23514')
check('failed journal leaves no execution row',f"select count(*)=0 from operation_automation_executions where job_id='{atomic}'",condition=lambda s:s=='t')
good('alter table operation_automation_execution_operations drop constraint synthetic_journal_failure')
race=job()
with concurrent.futures.ThreadPoolExecutor() as pool:
 rop=str(uuid.uuid4());a=pool.submit(sql,prefix+call(race,op=rop)+'select pg_sleep(1);commit;');time.sleep(.2);b=pool.submit(sql,prefix+call(race,op=rop)+'commit;');pa,pb=a.result(),b.result();ok=pa.returncode==pb.returncode==0 and json.loads(pa.stdout.strip())==json.loads(pb.stdout.strip());checks.append({'name':'same operation concurrent claim exact replay','passed':ok});assert ok,pa.stderr+pb.stderr
race2=job()
with concurrent.futures.ThreadPoolExecutor() as pool:
 a=pool.submit(sql,prefix+call(race2)+'select pg_sleep(1);commit;');time.sleep(.2);b=pool.submit(sql,prefix+call(race2,command(w=worker2))+'commit;');pa,pb=a.result(),b.result();ok=pa.returncode==0 and pb.returncode!=0 and 'PT409' in pb.stderr;checks.append({'name':'different concurrent workers cannot share reservation','passed':ok});assert ok,pa.stderr+pb.stderr
history=job();hc=control(history)
good(prefix+call(history,command('renew',hc))+'commit;')
for _ in range(51):control(history,command('renew',hc))
detail=json.loads(good(prefix+read(history)+'commit;'))
assert detail['history_truncated'] and len(detail['latest_events'])==50 and 'lease_id' not in detail['execution']
assert [int(v['version']) for v in detail['latest_events']]==list(range(53,3,-1))
checks.append({'name':'bounded newest-first history uses bigint strings and hides token','passed':True})
check('7AB definitions untouched',"select md5(string_agg(pg_get_functiondef(oid),'' order by proname)) from pg_proc where (pronamespace='operation_automation_private'::regnamespace and proname not in ('execution_document','sources_current')) or proname in ('request_operation_automation','read_operation_automation')",condition=lambda s:s==old_hash)
check('rollback refuses execution history',rollback.read_text(),'55000')
check('schema constraints and closed RLS',"select count(*)=2 and bool_and(relrowsecurity) from pg_class where oid in ('operation_automation_executions'::regclass,'operation_automation_execution_operations'::regclass)",condition=lambda s:s=='t')
assert all(c['passed'] for c in checks)
(out/'GEOFIELD_AUTOMATION_STAGE7C_SQL_TESTS.json').write_text(json.dumps({'synthetic_local_only':True,'network':'none','passed':len(checks),'failed':0,'checks':checks},indent=2),encoding='utf-8')
(out/'GEOFIELD_AUTOMATION_STAGE7C_CONTROL_SAMPLE.json').write_text(json.dumps(first,indent=2),encoding='utf-8')
(out/'GEOFIELD_AUTOMATION_STAGE7C_READ_SAMPLE.json').write_text(json.dumps(detail,indent=2),encoding='utf-8')
print(json.dumps({'passed':len(checks),'failed':0}))
