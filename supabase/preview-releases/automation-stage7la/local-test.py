from pathlib import Path
import sys,json,uuid,concurrent.futures
folder=Path(__file__).resolve().parent
base=folder.parent/'automation-stage7ja/local-test.py'
ns={'__file__':str(base),'__name__':'bootstrap'}
# Reuse existing foundation migrations, but only in this dedicated no-network container.
bootstrap=base.read_text(encoding='utf-8').split('prior=good(')[0].replace('geofield-stage7ja-local','geofield-stage7la-local')
exec(compile(bootstrap,str(base),'exec'),ns)
good,sql,repo,out=[ns[k] for k in ['good','sql','repo','out']]
prior=good("select md5(string_agg(pg_get_functiondef(oid),'' order by oid)) from pg_proc where pronamespace in ('public'::regnamespace,'operation_automation_private'::regnamespace)")
migration=(folder/'proposed.sql').read_text(encoding='utf-8'); rollback=(folder/'rollback-empty.sql').read_text(encoding='utf-8')
good(migration);good(rollback);good(migration)
checks=[{'name':'compile empty rollback reapply','passed':True}]
def check(name,q,code=None):
 p=sql(q); ok=(p.returncode!=0 and code in p.stderr) if code else (p.returncode==0 and p.stdout.strip()=='t')
 checks.append({'name':name,'passed':ok})
 if not ok:raise AssertionError(name+' '+p.stderr+' '+p.stdout)
def expect(name,ok):
 checks.append({'name':name,'passed':bool(ok)})
 if not ok:raise AssertionError(name)
org='10000000-0000-4000-8000-000000000001'; other='10000000-0000-4000-8000-000000000002'
owner='20000000-0000-4000-8000-000000000001';admin='20000000-0000-4000-8000-000000000002';tracker='20000000-0000-4000-8000-000000000003'
good(f"insert into organizations values('{org}',true,false),('{other}',true,false);insert into org_members values('{org}','{owner}','owner',true),('{org}','{admin}','admin',true),('{org}','{tracker}','tracker',true);insert into memberships select org_id,user_id,role,null::timestamptz from org_members;")
prefix="set request.jwt.claims='{\"role\":\"service_role\"}';"
def create(**kw):
 v=dict(org_id=f"'{org}'",operation_id=f"'{uuid.uuid4()}'",created_by=f"'{owner}'",last_actor_id=f"'{owner}'",kind="'materialize_only'",status="'running'",version='1',attempt='1');v.update(kw)
 return prefix+f"insert into operation_automation_cycles({','.join(v)}) values({','.join(v.values())}) returning id;"
def update(rid,**kw):
 v={'version':'version+1',**kw}
 return prefix+f"update operation_automation_cycles set "+','.join(f'{k}={v}' for k,v in v.items())+f" where id='{rid}';"
for name,kw,code in [('tracker',dict(created_by=f"'{tracker}'",last_actor_id=f"'{tracker}'"),'42501'),('cross org',dict(org_id=f"'{other}'"),'42501'),('unknown actor',dict(last_actor_id=f"'{uuid.uuid4()}'"),'42501'),('terminal insert',dict(status="'completed'"),'22023'),('version2 insert',dict(version='2'),'22023'),('attempt2 insert',dict(attempt='2'),'22023'),('wrong kind',dict(kind="'dispatch'"),'22023'),('mixed actor create',dict(last_actor_id=f"'{admin}'"),'22023'),('reason on insert',dict(stop_reason="'operator_stop'"),'22023')]:
 check(name,create(**kw),code)
check('no JWT denied',create().replace(prefix,''),'42501')
check('revoked membership denied',f"begin;update memberships set revoked_at=now() where user_id='{owner}';"+create(),'42501')
check('inactive membership denied',f"begin;update org_members set is_active=false where user_id='{owner}';"+create(),'42501')
check('suspended org denied','begin;update organizations set suspended=true;'+create(),'42501')
rid=good(create(slot_at="'infinity'",created_at="'2000-01-01'",lease_token="'00000000-0000-0000-0000-000000000000'",lease_until="'infinity'",deadline_at="'infinity'"))
check('server timestamps slot lease deadline and audit',f"select slot_at=date_trunc('minute',created_at) and lease_until-created_at=interval '60 seconds' and deadline_at-created_at=interval '10 minutes' and updated_at=created_at and lease_token<>'00000000-0000-0000-0000-000000000000'::uuid and e.snapshot=to_jsonb(c) from operation_automation_cycles c join operation_automation_cycle_events e on e.cycle_id=c.id where c.id='{rid}'")
check('second running rejected',create(),'23505')
for key,val in [('org_id',f"'{other}'"),('operation_id','gen_random_uuid()'),('created_by',f"'{admin}'"),('slot_at',"slot_at+interval '1 minute'"),('deadline_at',"deadline_at+interval '1 minute'"),('kind',"'dispatch'"),('created_at',"created_at-interval '1 day'")]:
 check('immutable '+key,update(rid,**{key:val}),'55000' if key!='org_id' else '42501')
check('stale version',update(rid,version='1',status="'completed'"),'PT409')
check('early takeover',update(rid,attempt='2',lease_token='gen_random_uuid()'),'PT409')
check('completion changed token',update(rid,status="'completed'",lease_token='gen_random_uuid()'),'PT409')
check('completion changed attempt',update(rid,status="'completed'",attempt='2'),'PT409')
check('completion changed lease',update(rid,status="'completed'",lease_until="lease_until+interval '1 second'"),'PT409')
check('premature expired stop',update(rid,status="'stopped'",stop_reason="'lease_expired'"),'PT409')
check('stop missing reason',update(rid,status="'stopped'"),'PT409')
check('revoked creator completion denied',f"begin;update memberships set revoked_at=now() where user_id='{owner}';"+update(rid,status="'completed'",last_actor_id=f"'{admin}'"),'42501')
check('admin can stop after creator revocation',f"begin;update memberships set revoked_at=now() where user_id='{owner}';"+update(rid,status="'stopped'",stop_reason="'operator_stop'",last_actor_id=f"'{admin}'")+f"select status='stopped' from operation_automation_cycles where id='{rid}';rollback")
good(update(rid,status="'completed'"))
check('terminal immutable',update(rid,status="'running'",attempt='2',lease_token='gen_random_uuid()'),'PT409')
check('same minute duplicate rejected',create(),'23505')
# Synthetic local time fixtures only: exercise expiry/deadline without changing the system clock.
# No such fixture manipulation is performed on Preview, and the report labels this boundary.
def fixture(**kw):
 v={'status':"'running'",'version':'1','attempt':'1','stop_reason':'null',"slot_at":"slot_at-interval '1 day'","created_at":"clock_timestamp()-interval '2 minutes'","updated_at":"clock_timestamp()-interval '2 minutes'","lease_until":"clock_timestamp()-interval '1 second'","deadline_at":"clock_timestamp()+interval '8 minutes'",**kw}
 good('begin;alter table operation_automation_cycles disable trigger user;update operation_automation_cycles set '+','.join(f'{k}={v}' for k,v in v.items())+f" where id='{rid}';alter table operation_automation_cycles enable trigger user;commit;")
 # Remove no audit: reserve a fresh version above all previous snapshots for synthetic branches.
 good('begin;alter table operation_automation_cycles disable trigger user;update operation_automation_cycles set version=(select max(version)+1 from operation_automation_cycle_events where cycle_id='+f"'{rid}') where id='{rid}';alter table operation_automation_cycles enable trigger user;commit;")
fixture()
oldtoken=good(f"select lease_token from operation_automation_cycles where id='{rid}'")
good(update(rid,attempt='2',lease_token='gen_random_uuid()'))
check('reclaimed server lease new token',f"select attempt=2 and lease_token<>'{oldtoken}'::uuid and lease_until-updated_at=interval '60 seconds' from operation_automation_cycles where id='{rid}'")
check('stale worker completion rejected',update(rid,status="'completed'",lease_token=f"'{oldtoken}'"),'PT409')
fixture(attempt='2');good(update(rid,attempt='3',lease_token='gen_random_uuid()'))
fixture(attempt='3');check('attempt limit',update(rid,attempt='4',lease_token='gen_random_uuid()'),'PT409')
fixture(deadline_at="clock_timestamp()-interval '1 millisecond'")
check('deadline expired reclaim denied',update(rid,attempt='2',lease_token='gen_random_uuid()'),'PT409')
check('expired completion denied',update(rid,status="'completed'"),'PT409')
check('expired operator reason rejected',update(rid,status="'stopped'",stop_reason="'operator_stop'"),'PT409')
good(update(rid,status="'stopped'",stop_reason="'lease_expired'"))
# Real concurrent creates: unique open-cycle index allows exactly one winner.
with concurrent.futures.ThreadPoolExecutor(2) as pool:results=list(pool.map(sql,[create(),create()]))
expect('two session create race single winner',sum(p.returncode==0 for p in results)==1 and sum('23505' in p.stderr for p in results)==1)
raceid=good("select id from operation_automation_cycles where status='running'")
with concurrent.futures.ThreadPoolExecutor(2) as pool:results=list(pool.map(sql,[update(raceid,version='2',status="'completed'"),update(raceid,version='2',status="'stopped'",stop_reason="'operator_stop'")]))
expect('two session terminal race single winner',sum(p.returncode==0 for p in results)==1 and sum('PT409' in p.stderr for p in results)==1)
for table in ['operation_automation_cycles','operation_automation_cycle_events']:
 check(table+' RLS closed',f"select relrowsecurity and not exists(select 1 from pg_policy where polrelid=pg_class.oid) from pg_class where oid='public.{table}'::regclass")
 for role in ['anon','authenticated','service_role']:
  for q in [f'select * from {table}',f'insert into {table} default values',f'update {table} set id=id',f'delete from {table}',f'truncate {table}']:
   check(role+' denied '+q,'set role '+role+';'+q,'42501')
check('history delete blocked','delete from operation_automation_cycle_events','42501')
check('cycle delete blocked','delete from operation_automation_cycles','42501')
check('audit update blocked',"update operation_automation_cycle_events set snapshot='{}'::jsonb",'42501')
check('combined truncate blocked','truncate operation_automation_cycles,operation_automation_cycle_events','42501')
check('forged audit rejected',f"insert into operation_automation_cycle_events(org_id,cycle_id,version,actor_id,recorded_at,snapshot) select org_id,id,999,last_actor_id,updated_at,to_jsonb(c) from operation_automation_cycles c where id='{rid}'",'55000')
check('rollback with history refused',rollback,'55000')
check('existing private and public functions unchanged',"select md5(string_agg(pg_get_functiondef(oid),'' order by oid))='"+prior+"' from pg_proc where pronamespace in ('public'::regnamespace,'operation_automation_private'::regnamespace) and proname not in ('guard_cycle','guard_cycle_event','seed_cycle_event')")
check('private helpers no privilege or definer',"select count(*)=3 and bool_and(not prosecdef and not has_function_privilege('anon',oid,'EXECUTE') and not has_function_privilege('authenticated',oid,'EXECUTE') and not has_function_privilege('service_role',oid,'EXECUTE')) from pg_proc where pronamespace='operation_automation_private'::regnamespace and proname in ('guard_cycle','guard_cycle_event','seed_cycle_event')")
check('no requests or schedules generated','select (select count(*) from operation_automation_jobs)=0 and (select count(*) from operation_automation_schedules)=0')
report={'stage':'7L-A','postgres':good('show server_version'),'network':'none','container':'geofield-stage7la-local','passed':len(checks),'failed':0,'checks':checks,'synthetic_minimal_dependencies':True,'synthetic_expiry_fixtures':True,'real_concurrent_sessions':True,'remote_applied':False,'periodic_worker_tested':False}
(out/'GEOFIELD_AUTOMATION_STAGE7LA_SQL_TESTS.json').write_text(json.dumps(report,indent=2),encoding='utf-8')
print(json.dumps({'passed':len(checks),'failed':0}))
