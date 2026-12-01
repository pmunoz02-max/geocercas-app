from pathlib import Path
import sys,json,uuid,concurrent.futures
folder=Path(__file__).resolve().parent;base=folder.parent/'automation-stage7ja/local-test.py'
ns={'__file__':str(base),'__name__':'bootstrap'}
exec(compile(base.read_text(encoding='utf-8').split('checks=[')[0],str(base),'exec'),ns)
good,sql,org,owner,admin,tracker,other,job,prefix,repo=[ns[k] for k in ['good','sql','org','owner','admin','tracker','other','job','prefix','repo']]
good((repo/'supabase/migrations/20261201164139_automation_stage7jb_preview.sql').read_text(encoding='utf-8'))
out=Path(sys.argv[1]);out.mkdir(parents=True,exist_ok=True);checks=[]
def check(name,q,code=None):
 p=sql(q);ok=p.returncode!=0 and code in p.stderr if code else p.returncode==0 and p.stdout.strip()=='t';checks.append({'name':name,'passed':ok})
 if not ok:raise AssertionError(name+' '+p.stderr+' '+p.stdout)
prior=good("select md5(string_agg(pg_get_functiondef(oid),'' order by oid)) from pg_proc where pronamespace='operation_automation_private'::regnamespace")
migration=(folder/'proposed.sql').read_text(encoding='utf-8');rollback=(folder/'rollback-empty.sql').read_text(encoding='utf-8')
good(migration);good(rollback);good(migration);checks.append({'name':'empty rollback and reapply','passed':True})
start=good('select (current_date+1)::text');end=good('select (current_date+31)::text')
command={'action':'create','template_job_id':job,'cadence':'daily','iso_weekday':None,'time_zone':'UTC','local_time':'08:30:00','starts_on':start,'ends_on':end,'window_minutes':60,'dst_policy':'skip_gap_once_earlier','missed_policy':'skip'}
def literal(c):return "'"+json.dumps(c).replace("'","''")+"'::jsonb"
def write(c,op=None,actor=owner,o=org):return prefix+f"select public.write_operation_automation_recurrence('{o}','{actor}','{op or uuid.uuid4()}',{literal(c)})"
def transition(r,action,version):return {'action':action,'recurrence_id':r,'expected_version':str(version)}
op=str(uuid.uuid4());first=json.loads(good(write(command,op)));rid=first['recurrence']['id']
assert first==json.loads(good(write(command,op)));checks.append({'name':'identical create replay same receipt','passed':True})
check('one row event journal',f"select (select count(*) from operation_automation_recurrences)=1 and (select count(*) from operation_automation_recurrence_events)=1 and (select count(*) from operation_automation_recurrence_operations)=1")
check('changed command conflicts',write({**command,'window_minutes':61},op),'PT409')
check('changed actor conflicts',write(command,op,admin),'PT409')
check('tracker denied',write(command,actor=tracker),'42501')
check('foreign org denied',write(command,o=other),'42501')
check('no JWT denied',write(command).replace(prefix,''),'42501')
check('revoked replay denied',f"begin;update memberships set revoked_at=clock_timestamp() where user_id='{owner}';"+write(command,op),'42501')
check('stale source new create denied','begin;update work_orders set version=2;'+write(command),'40001')
check('stale source historical replay allowed','begin;update work_orders set version=2;'+write(command,op)+f"->>'operation_id'='{op}'")
cases=[('extra actor',{**command,'actor':owner}),('missing policy',{k:v for k,v in command.items() if k!='dst_policy'}),('numeric version',{'action':'activate','recurrence_id':rid,'expected_version':1}),('overflow version',transition(rid,'activate','9223372036854775808')),('exhausted bigint',transition(rid,'activate','9223372036854775807')),('zero version',transition(rid,'activate',0)),('unknown action',{'action':'dispatch','recurrence_id':rid,'expected_version':'1'}),('bad UUID',{**command,'template_job_id':'bad'}),('time rounded forbidden',{**command,'local_time':'08:30:00.5'}),('24 hour',{**command,'local_time':'24:00:00'}),('date invalid',{**command,'starts_on':'2026-02-30'}),('date free text',{**command,'starts_on':'tomorrow'}),('timezone abbreviation',{**command,'time_zone':'EST'}),('timezone missing',{**command,'time_zone':'Area/Nowhere'}),('weekday daily',{**command,'iso_weekday':1}),('weekday weekly missing',{**command,'cadence':'weekly'}),('weekday weekly string',{**command,'cadence':'weekly','iso_weekday':'1'}),('weekday weekly8',{**command,'cadence':'weekly','iso_weekday':8}),('window string',{**command,'window_minutes':'60'}),('window fraction',{**command,'window_minutes':1.5}),('window zero',{**command,'window_minutes':0}),('window large',{**command,'window_minutes':1441}),('wrong DST',{**command,'dst_policy':'later'}),('catch up forbidden',{**command,'missed_policy':'catch_up'})]
for name,c in cases:check(name,write(c),'22')
weekly=json.loads(good(write({**command,'cadence':'weekly','iso_weekday':7})))
assert weekly['recurrence']['iso_weekday']==7;checks.append({'name':'weekly create','passed':True})
upper={**command,'template_job_id':job.upper()}
assert first==json.loads(good(write(upper,op)));checks.append({'name':'UUID case canonical replay','passed':True})
check('missing recurrence',write(transition(str(uuid.uuid4()),'activate',1)),'P0002')
check('wrong expected version',write(transition(rid,'activate',2)),'PT409')
check('same state rejected',write(transition(rid,'pause',1)),'PT409')
check('stale source activate denied','begin;update work_orders set version=2;'+write(transition(rid,'activate',1)),'40001')
check('revoked creator activate denied',f"begin;update memberships set revoked_at=clock_timestamp() where user_id='{owner}';"+write(transition(rid,'activate',1),actor=admin),'42501')
active_op=str(uuid.uuid4());active_cmd=transition(rid,'activate',1);active=json.loads(good(write(active_cmd,active_op)))
good(write(transition(rid,'pause',2)));good(write(transition(rid,'retire',3),actor=admin))
assert first==json.loads(good(write(command,op))) and active==json.loads(good(write(active_cmd,active_op)))
checks.append({'name':'historical replay after later transitions','passed':True})
check('terminal cannot reopen',write(transition(rid,'activate',4)),'PT409')
check('four versions exactly audited',f"select version=4 and status='retired' and (select count(*) from operation_automation_recurrence_events where recurrence_id=r.id)=4 and (select count(*) from operation_automation_recurrence_operations where recurrence_id=r.id)=4 from operation_automation_recurrences r where id='{rid}'")
check('receipt read READ ONLY',f"begin read only;set local role service_role;{prefix}select public.read_operation_automation_recurrence_operation('{org}','{owner}','{op}')->>'operation_id'='{op}';rollback")
check('other admin cannot read receipt',prefix+f"select public.read_operation_automation_recurrence_operation('{org}','{admin}','{op}')",'42501')
check('unknown receipt',prefix+f"select public.read_operation_automation_recurrence_operation('{org}','{owner}','{uuid.uuid4()}')",'P0002')
check('null operation',prefix+f"select public.write_operation_automation_recurrence('{org}','{owner}',null,{literal(command)})",'22023')
for role in ['anon','authenticated','service_role']:
 for cmd in ['select * from operation_automation_recurrence_operations','insert into operation_automation_recurrence_operations default values','update operation_automation_recurrence_operations set actor_id=actor_id','delete from operation_automation_recurrence_operations','truncate operation_automation_recurrence_operations']:
  check(role+' direct access '+cmd,'set role '+role+';'+cmd,'42501')
for role in ['anon','authenticated']:
 check(role+' writer RPC','set role '+role+';'+write(command),'42501')
 check(role+' receipt RPC',f"set role {role};{prefix}select public.read_operation_automation_recurrence_operation('{org}','{owner}','{op}')",'42501')
for cmd in ['update operation_automation_recurrence_operations set receipt=receipt','delete from operation_automation_recurrence_operations','truncate operation_automation_recurrence_operations']:
 check('journal immutable '+cmd,cmd,'42501')
check('forged receipt blocked',"insert into operation_automation_recurrence_operations select org_id,gen_random_uuid(),recurrence_id,actor_id,event_version,command,command_sha256,recorded_at,'{}'::jsonb from operation_automation_recurrence_operations limit 1",'55000')
# Real concurrent identical operation: one creation, same receipt returned twice.
race_op=str(uuid.uuid4())
with concurrent.futures.ThreadPoolExecutor(2) as pool:results=list(pool.map(sql,[write(command,race_op),write(command,race_op)]))
assert all(p.returncode==0 for p in results) and json.loads(results[0].stdout)==json.loads(results[1].stdout)
checks.append({'name':'two-session identical operation replay','passed':True})
race_rid=json.loads(results[0].stdout)['recurrence']['id']
with concurrent.futures.ThreadPoolExecutor(2) as pool:results=list(pool.map(sql,[write(transition(race_rid,'activate',1)),write(transition(race_rid,'retire',1))]))
assert sum(p.returncode==0 for p in results)==1 and sum('PT409' in p.stderr for p in results)==1
checks.append({'name':'two-session competing expected version','passed':True})
check('one winner audit and receipt',f"select version=2 and (select count(*) from operation_automation_recurrence_events where recurrence_id=r.id)=2 and (select count(*) from operation_automation_recurrence_operations where recurrence_id=r.id)=2 from operation_automation_recurrences r where id='{race_rid}'")
# Force journal failure only in disposable local DB: verify row/audit atomic rollback.
before=good("select (select count(*) from operation_automation_recurrences)||':'||(select count(*) from operation_automation_recurrence_events)")
good("create function public.test_reject_journal() returns trigger language plpgsql as $$begin raise exception 'synthetic journal failure' using errcode='55000';end$$;create trigger z_test_reject before insert on operation_automation_recurrence_operations for each row execute function public.test_reject_journal();")
check('journal failure atomic',write(command),'55000')
good('drop trigger z_test_reject on operation_automation_recurrence_operations;drop function public.test_reject_journal()')
assert before==good("select (select count(*) from operation_automation_recurrences)||':'||(select count(*) from operation_automation_recurrence_events)");checks.append({'name':'row and audit preserved after journal failure','passed':True})
check('rollback refuses journal history',rollback,'55000')
check('RLS no policies',"select relrowsecurity and not exists(select 1 from pg_policy where polrelid=pg_class.oid) from pg_class where oid='operation_automation_recurrence_operations'::regclass")
check('private helpers no grants',"select count(*)=3 and bool_and(not prosecdef and not has_function_privilege('anon',oid,'EXECUTE') and not has_function_privilege('authenticated',oid,'EXECUTE') and not has_function_privilege('service_role',oid,'EXECUTE')) from pg_proc where pronamespace='operation_automation_private'::regnamespace and proname in ('recurrence_command','recurrence_receipt','guard_recurrence_operation')")
assert prior==good("select md5(string_agg(pg_get_functiondef(oid),'' order by oid)) from pg_proc where pronamespace='operation_automation_private'::regnamespace and proname not in ('recurrence_command','recurrence_receipt','guard_recurrence_operation')")
checks.append({'name':'existing private functions unchanged','passed':True})
check('no jobs or schedules generated',"select (select count(*) from operation_automation_jobs)=1 and (select count(*) from operation_automation_schedules)=0")
(out/'GEOFIELD_AUTOMATION_STAGE7JEA_SQL_TESTS.json').write_text(json.dumps({'postgres':good('show server_version'),'network':'none','passed':len(checks),'failed':0,'checks':checks,'synthetic_local_dependencies':True,'forced_journal_failure_local_only':True},indent=2),encoding='utf-8')
print(json.dumps({'passed':len(checks),'failed':0}))
