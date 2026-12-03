from pathlib import Path
import sys,json,uuid,concurrent.futures
folder=Path(__file__).resolve().parent
base=folder.parent/'automation-stage7ja/local-test.py'
ns={'__file__':str(base),'__name__':'bootstrap'}
exec(compile(base.read_text(encoding='utf-8').split('checks=[')[0].replace('geofield-stage7ja-local','geofield-stage7la-local'),str(base),'exec'),ns)
good,sql,org,owner,admin,tracker,other,prefix,repo,out=[ns[k] for k in ['good','sql','org','owner','admin','tracker','other','prefix','repo','out']]
for name in ['20261201144105_automation_stage7ib_preview.sql','20261201164139_automation_stage7jb_preview.sql','20261201171027_automation_stage7jea_preview.sql','20261201175152_automation_stage7jfa_preview.sql','20261201191409_automation_stage7ka_preview.sql','20261202165704_automation_stage7la_preview.sql','20261202171533_automation_stage7lb_preview.sql']:
 good((repo/'supabase/migrations'/name).read_text(encoding='utf-8'))
prior=good("select md5(string_agg(pg_get_functiondef(oid),'' order by oid)) from pg_proc where pronamespace in ('public'::regnamespace,'operation_automation_private'::regnamespace)")
migration=(folder/'proposed.sql').read_text(encoding='utf-8'); rollback=(folder/'rollback-empty.sql').read_text(encoding='utf-8')
good(migration);good(rollback);good(migration)
checks=[{'name':'compile empty rollback and reapply','passed':True}]
def check(name,q,code=None):
 p=sql(q);ok=(p.returncode!=0 and code in p.stderr) if code else (p.returncode==0 and p.stdout.strip()=='t')
 checks.append({'name':name,'passed':ok})
 if not ok:raise AssertionError(name+' '+p.stderr+' '+p.stdout)
def expect(name,ok):
 checks.append({'name':name,'passed':bool(ok)})
 if not ok:raise AssertionError(name)
def insert(**kw):
 v=dict(org_id=f"'{org}'",version='1',created_by=f"'{owner}'",last_actor_id=f"'{owner}'",change_reason="'Initialize test policy'")
 v.update(kw)
 return prefix+f"insert into operation_automation_settings({','.join(v)}) values({','.join(v.values())});"
def update(changes,version,actor=owner,where=None):
 return prefix+f"update operation_automation_settings set {changes},version={version},last_actor_id='{actor}',change_reason='Local policy test' where "+(where or f"org_id='{org}'")+';'
def current():return json.loads(good(f"select to_jsonb(s) from operation_automation_settings s where org_id='{org}'"))
for name,kw,code in [
 ('admin cannot initialize',dict(created_by=f"'{admin}'",last_actor_id=f"'{admin}'"),'42501'),
 ('tracker cannot initialize',dict(created_by=f"'{tracker}'",last_actor_id=f"'{tracker}'"),'42501'),
 ('cross org actor',dict(org_id=f"'{other}'"),'42501'),
 ('initial enabled',dict(periodic_enabled='true'),'22023'),
 ('initial emergency',dict(emergency_stop='true'),'22023'),
 ('initial delegation',dict(delegated_actor_id=f"'{admin}'",delegation_expires_at="clock_timestamp()+interval '1 day'"),'22023'),
 ('initial version2',dict(version='2'),'22023'),
 ('different creator',dict(created_by=f"'{admin}'"),'22023'),
 ('blank reason',dict(change_reason="' '"),'23514'),
 ('long reason',dict(change_reason="repeat('x',241)"),'23514'),
 ('trim reason',dict(change_reason="' padded '"),'23514'),
 ('zero candidates',dict(max_candidates_per_cycle='0'),'23514'),
 ('six candidates',dict(max_candidates_per_cycle='6'),'23514'),
 ('zero cycles',dict(max_cycles_per_hour='0'),'23514'),
 ('13 cycles',dict(max_cycles_per_hour='13'),'23514'),
 ('interval299',dict(min_cycle_interval_seconds='299'),'23514'),
 ('interval3601',dict(min_cycle_interval_seconds='3601'),'23514'),
 ('zero daily effects',dict(max_materializations_per_utc_day='0'),'23514'),
 ('101 daily effects',dict(max_materializations_per_utc_day='101'),'23514')]:check(name,insert(**kw),code)
check('missing service JWT',insert().replace(prefix,''),'42501')
check('suspended org','begin;update organizations set suspended=true;'+insert(),'42501')
check('revoked owner',f"begin;update memberships set revoked_at=clock_timestamp() where user_id='{owner}';"+insert(),'42501')
check('mismatched owner role',f"begin;update memberships set role='admin' where user_id='{owner}';"+insert(),'42501')
good(insert())
check('default disabled policy',f"select not periodic_enabled and not emergency_stop and delegated_actor_id is null and delegation_expires_at is null and version=1 and min_cycle_interval_seconds=300 and max_cycles_per_hour=6 and max_candidates_per_cycle=5 and max_materializations_per_utc_day=100 and created_at=updated_at from operation_automation_settings where org_id='{org}'")
check('no policy for other org',f"select not exists(select 1 from operation_automation_settings where org_id='{other}')")
check('exact audit snapshot',"select e.snapshot=to_jsonb(s) and e.recorded_at=s.updated_at and e.actor_id=s.last_actor_id from operation_automation_settings s join operation_automation_settings_events e using(org_id,version)")
check('duplicate org rejected',insert(),'23505')
check('no-op rejects version bump',update('emergency_stop=false',2),'PT409')
check('stale version rejects',update('max_candidates_per_cycle=2',1),'PT409')
check('admin cannot configure',update('max_candidates_per_cycle=2',2,admin),'42501')
check('tracker cannot stop',update('emergency_stop=true',2,tracker),'42501')
check('creator immutable',update(f"created_by='{admin}',max_candidates_per_cycle=2",2),'55000')
check('clock identity immutable',update("created_at=created_at-interval '1 minute',max_candidates_per_cycle=2",2),'55000')
check('no org reassignment',update(f"org_id='{other}',max_candidates_per_cycle=2",2),'42501')
check('delegate requires expiry',update(f"delegated_actor_id='{admin}'",2),'22023')
check('expiry requires delegate',update("delegation_expires_at=clock_timestamp()+interval '1 day'",2),'23514')
for name,who,expiry,code in [
 ('tracker delegate',tracker,"clock_timestamp()+interval '1 day'",'42501'),
 ('cross-org delegate',str(uuid.uuid4()),"clock_timestamp()+interval '1 day'",'42501'),
 ('expired delegation',admin,"clock_timestamp()-interval '1 second'",'22023'),
 ('too long delegation',admin,"clock_timestamp()+interval '31 days'",'22023'),
 ('infinite delegation',admin,"'infinity'::timestamptz",'22023')]:
 check(name,update(f"delegated_actor_id='{who}',delegation_expires_at={expiry}",2),code)
check('cannot enable without delegate',update('periodic_enabled=true',2),'23514')
check('cannot configure and enable together',update(f"delegated_actor_id='{admin}',delegation_expires_at=clock_timestamp()+interval '1 day',periodic_enabled=true",2),'PT409')
good(update(f"delegated_actor_id='{admin}',delegation_expires_at=clock_timestamp()+interval '1 day',max_candidates_per_cycle=2",2))
check('admin cannot enable',update('periodic_enabled=true',3,admin),'42501')
check('revoked delegate blocks enable',f"begin;update memberships set revoked_at=clock_timestamp() where user_id='{admin}';"+update('periodic_enabled=true',3),'42501')
check('inactive delegate blocks enable',f"begin;update org_members set is_active=false where user_id='{admin}';"+update('periodic_enabled=true',3),'42501')
good(update('periodic_enabled=true',3))
check('enabled cannot reconfigure',update('max_candidates_per_cycle=3',4),'PT409')
check('disable and reconfigure must be separate',update('periodic_enabled=false,max_candidates_per_cycle=3',4),'PT409')
check('admin cannot silently edit with stop',update('periodic_enabled=false,emergency_stop=true,max_candidates_per_cycle=3',4,admin),'42501')
check('kill works even revoked delegate',f"begin;update memberships set revoked_at=clock_timestamp() where user_id='{admin}';"+update('periodic_enabled=false,emergency_stop=true',4)+"select emergency_stop and not periodic_enabled from operation_automation_settings;rollback")
good(update('periodic_enabled=false,emergency_stop=true',4,admin))
check('emergency latched and audited',"select s.emergency_stop and not s.periodic_enabled and s.version=4 and count(e.*)=4 from operation_automation_settings s join operation_automation_settings_events e using(org_id) group by s.org_id")
check('admin cannot clear emergency',update('emergency_stop=false',5,admin),'42501')
check('clear emergency and enable blocked',update('emergency_stop=false,periodic_enabled=true',5),'PT409')
good(update('emergency_stop=false',5))
check('clear stays disabled',"select not periodic_enabled and not emergency_stop and version=5 from operation_automation_settings")
good(update('periodic_enabled=true',6))
good(update('periodic_enabled=false',7))
check('disable remains possible after delegate revocation',f"begin;update memberships set revoked_at=clock_timestamp() where user_id='{admin}';"+update('emergency_stop=true',8)+"select emergency_stop from operation_automation_settings;rollback")
# Actual concurrent sessions: equal expected version cannot both change policy.
with concurrent.futures.ThreadPoolExecutor(2) as pool:race=list(pool.map(sql,[update('max_candidates_per_cycle=3',8),update('max_candidates_per_cycle=4',8)]))
expect('two-session policy CAS one winner',sum(p.returncode==0 for p in race)==1 and sum('PT409' in p.stderr for p in race)==1)
check('one audit for winning concurrent version',"select count(*)=1 from operation_automation_settings_events where version=8")
# Race enable against stop; loser receives a conflict, never overwrites the winner.
with concurrent.futures.ThreadPoolExecutor(2) as pool:race=list(pool.map(sql,[update('periodic_enabled=true',9),update('emergency_stop=true',9,admin)]))
expect('enable versus emergency CAS one winner',sum(p.returncode==0 for p in race)==1 and sum('PT409' in p.stderr for p in race)==1)
if not current()['emergency_stop']:good(update('periodic_enabled=false,emergency_stop=true',10,admin))
check('final stopped disabled',"select emergency_stop and not periodic_enabled from operation_automation_settings")
check('every accepted version audited exactly',"select count(*)=max(version) from operation_automation_settings_events")
check('audit cannot be forged',"insert into operation_automation_settings_events(org_id,version,actor_id,recorded_at,snapshot) select org_id,99,last_actor_id,updated_at,to_jsonb(s) from operation_automation_settings s",'55000')
# Atomic audit failure also rolls back the configuration update.
good("create function public.test_settings_audit_fail() returns trigger language plpgsql as $$begin raise exception 'test_audit_failure';end$$;create trigger zz_test_fail before insert on operation_automation_settings_events for each row execute function public.test_settings_audit_fail();")
v=current()['version'];check('audit failure rolls back config',update('emergency_stop=false',v+1),'P0001')
good('drop trigger zz_test_fail on operation_automation_settings_events;drop function public.test_settings_audit_fail();')
expect('failed audit unchanged version and stop',current()['version']==v and current()['emergency_stop'])
for table in ['operation_automation_settings','operation_automation_settings_events']:
 check(table+' RLS closed',f"select relrowsecurity and not exists(select 1 from pg_policy where polrelid=pg_class.oid) from pg_class where oid='public.{table}'::regclass")
 for role in ['anon','authenticated','service_role']:
  for q in [f'select * from {table}',f'insert into {table} default values',f'update {table} set org_id=org_id',f'delete from {table}',f'truncate {table}']:
   check(role+' denied '+q,'set role '+role+';'+q,'42501')
 for q in [f'delete from {table}',f'truncate {table}']:
  check('history protected '+q,q,'0A000' if table=='operation_automation_settings' and q.startswith('truncate') else '42501')
check('combined truncate protected','truncate operation_automation_settings,operation_automation_settings_events','42501')
check('audit update protected',"update operation_automation_settings_events set snapshot='{}'::jsonb",'42501')
check('rollback refuses history',rollback,'55000')
added=['require_automation_settings_owner','guard_automation_settings','guard_automation_settings_event','seed_automation_settings_event']
check('helpers private invoker',"select count(*)=4 and bool_and(not prosecdef and not has_function_privilege('anon',oid,'EXECUTE') and not has_function_privilege('authenticated',oid,'EXECUTE') and not has_function_privilege('service_role',oid,'EXECUTE')) from pg_proc where pronamespace='operation_automation_private'::regnamespace and proname in ("+','.join("'"+n+"'" for n in added)+')')
check('all prior functions unchanged',"select md5(string_agg(pg_get_functiondef(oid),'' order by oid))='"+prior+"' from pg_proc where pronamespace in ('public'::regnamespace,'operation_automation_private'::regnamespace) and proname not in ("+','.join("'"+n+"'" for n in added)+')')
check('no coordination or report effects',"select (select count(*) from operation_automation_jobs)=1 and (select count(*) from operation_automation_cycles)=0 and (select count(*) from operation_automation_schedules)=0 and (select count(*) from operation_automation_occurrences)=0")
check('owner-only helper denies admin',prefix+f"select operation_automation_private.require_automation_settings_owner('{org}','{admin}')",'42501')
good(prefix+f"select operation_automation_private.require_automation_settings_owner('{org}','{owner}')")
expect('owner-only helper accepts current owner',True)
# Compile and execute the future remote verification script against a second synthetic organization.
good(f"insert into org_members values('{other}','{owner}','owner',true);insert into memberships values('{other}','{owner}','owner',null);")
remote=(folder/'remote-checks.sql').read_text(encoding='utf-8').replace('5500b0ab-fa37-4232-89ae-31d70ccc56a9',other).replace('e0075bde-e518-4898-aabe-c34ecc3deb29',owner)
good(remote)
check('future remote verification script fully rolled back',f"select not exists(select 1 from operation_automation_settings where org_id='{other}') and not exists(select 1 from operation_automation_settings_events where org_id='{other}')")
report={'stage':'7L-D-A','postgres':good('show server_version'),'network':'none','passed':len(checks),'failed':0,'checks':checks,'minimal_synthetic_dependencies':True,'real_concurrent_sessions':True,'remote_applied':False,'runtime_enforcement_tested':False,'public_rpc_created':False,'periodic_trigger_created':False}
(out/'GEOFIELD_AUTOMATION_STAGE7LDA_SQL_TESTS.json').write_text(json.dumps(report,indent=2),encoding='utf-8')
print(json.dumps({'passed':len(checks),'failed':0}))
