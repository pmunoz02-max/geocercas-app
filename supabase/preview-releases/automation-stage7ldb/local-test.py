from pathlib import Path
import sys,json,uuid,time,concurrent.futures
folder=Path(__file__).resolve().parent; base=folder.parent/'automation-stage7ja/local-test.py'
ns={'__file__':str(base),'__name__':'bootstrap'}
exec(compile(base.read_text(encoding='utf-8').split('checks=[')[0].replace('geofield-stage7ja-local','geofield-stage7la-local'),str(base),'exec'),ns)
good,sql,org,owner,admin,tracker,other,job,prefix,repo,out=[ns[k] for k in ['good','sql','org','owner','admin','tracker','other','job','prefix','repo','out']]
for name in ['20261201144105_automation_stage7ib_preview.sql','20261201164139_automation_stage7jb_preview.sql','20261201171027_automation_stage7jea_preview.sql','20261201175152_automation_stage7jfa_preview.sql','20261201191409_automation_stage7ka_preview.sql','20261202165704_automation_stage7la_preview.sql','20261202171533_automation_stage7lb_preview.sql','20261203023502_automation_stage7lda_preview.sql']:
 good((repo/'supabase/migrations'/name).read_text(encoding='utf-8'))
prior=good("select md5(string_agg(pg_get_functiondef(oid),'' order by oid)) from pg_proc where pronamespace in ('public'::regnamespace,'operation_automation_private'::regnamespace)")
migration=(folder/'proposed.sql').read_text(encoding='utf-8'); rollback=(folder/'rollback-empty.sql').read_text(encoding='utf-8')
good(migration);good(rollback)
assert good("select md5(string_agg(pg_get_functiondef(oid),'' order by oid)) from pg_proc where pronamespace in ('public'::regnamespace,'operation_automation_private'::regnamespace)")==prior
good(migration);checks=[{'name':'compile empty rollback exact original function restoration and reapply','passed':True}]
def check(name,q,code=None):
 p=sql(q);ok=(p.returncode!=0 and code in p.stderr) if code else (p.returncode==0 and p.stdout.strip()=='t')
 checks.append({'name':name,'passed':ok})
 if not ok:raise AssertionError(name+' '+p.stderr+' '+p.stdout)
def expect(name,ok):
 checks.append({'name':name,'passed':bool(ok)})
 if not ok:raise AssertionError(name)
def literal(v):return "'"+json.dumps(v).replace("'","''")+"'::jsonb"
def sw(c,op=None,actor=owner,o=org):return prefix+f"select public.write_operation_automation_settings('{o}','{actor}','{op or uuid.uuid4()}',{literal(c)})"
def sr(op=None,actor=owner,o=org):return prefix+f"select public.read_operation_automation_settings('{o}','{actor}',"+(f"'{op}'" if op else 'null')+')'
def dw(c,v,op=None,actor=admin,o=org):return prefix+f"select public.write_operation_automation_delegated_cycle('{o}','{actor}','{op or uuid.uuid4()}',{v},{literal(c)})"
def dr(cid=None,op=None,actor=admin):return prefix+f"select public.read_operation_automation_delegated_cycle('{org}','{actor}',"+(f"'{cid}'" if cid else 'null')+','+(f"'{op}'" if op else 'null')+')'
def mw(c,op=None,actor=admin):return prefix+f"select public.write_operation_automation_cycle('{org}','{actor}','{op or uuid.uuid4()}',{literal(c)})"
def command(c,a,**kw):return dict(action=a,cycle_id=c['id'],expected_version=c['version'],lease_token=c['lease_token'],**kw)
def settings():return json.loads(good(sr()))['settings']
def transition(a,actor=owner):
 return json.loads(good(sw(dict(action=a,expected_version=settings()['version'],reason='Local policy test'),actor=actor)))
expiry=good("select to_char((clock_timestamp()+interval '1 day') at time zone 'UTC','YYYY-MM-DD\"T\"HH24:MI:SS.US\"Z\"')")
def config(**kw):
 v=dict(action='configure',expected_version=settings()['version'],reason='Local delegation limits',delegated_actor_id=admin,delegation_expires_at=expiry,min_cycle_interval_seconds=300,max_cycles_per_hour=2,max_candidates_per_cycle=2,max_materializations_per_utc_day=1);v.update(kw);return v
check('missing policy disabled read only',"begin read only;"+sr()+"->>'effective_periodic_enabled'='false';rollback")
check('tracker read denied',sr(actor=tracker),'42501')
check('cross org read denied',sr(o=other),'42501')
check('no JWT denied',sr().replace(prefix,''),'42501')
check('missing policy admission denied',dw({'action':'acquire'},1),'PT409')
invalid=[None,[],{},dict(action='initialize'),dict(action='initialize',reason=''),dict(action='initialize',reason=' padded '),dict(action='initialize',reason='x',extra=True),dict(action='enable',reason='x',expected_version=1),dict(action='enable',reason='x',expected_version='9223372036854775808'),dict(action='dispatch',reason='x',expected_version='1')]
for c in invalid:check('invalid settings '+str(c),sw(c),'22023')
init=dict(action='initialize',reason='Local policy initialization');iop=str(uuid.uuid4())
check('admin initialize denied',sw(init,actor=admin),'42501')
with concurrent.futures.ThreadPoolExecutor(2) as pool:rs=list(pool.map(sql,[sw(init,iop)]*2))
expect('concurrent initialize same operation same receipt',all(r.returncode==0 for r in rs) and json.loads(rs[0].stdout)==json.loads(rs[1].stdout))
initial=json.loads(rs[0].stdout)
expect('initialize one disabled row and receipt',initial['settings']['version']=='1' and not initial['settings']['periodic_enabled'])
expect('historical settings GET exact',json.loads(good(sr(iop)))==initial)
check('another actor receipt denied',sr(iop,actor=admin),'42501')
check('changed command same operation conflicts',sw(dict(action='initialize',reason='changed'),iop),'PT409')
check('second initialize conflicts',sw(init),'PT409')
for changes in [dict(max_candidates_per_cycle=6),dict(max_cycles_per_hour=13),dict(min_cycle_interval_seconds=299),dict(max_materializations_per_utc_day=101),dict(delegated_actor_id=None,delegation_expires_at=expiry),dict(delegation_expires_at='2026-01-01'),dict(max_candidates_per_cycle='2')]:
 check('invalid config '+str(changes),sw(config(**changes)),'22023')
check('admin configure denied',sw(config(),actor=admin),'42501')
check('tracker delegate denied',sw(config(delegated_actor_id=tracker)),'42501')
check('stale config version',sw(config(expected_version='99')),'PT409')
conf=json.loads(good(sw(config())));transition('enable');v=settings()['version']
check('effective flag derived',sr()+"->>'effective_periodic_enabled'='true'")
check('revoked delegate effective flag false',f"begin;update memberships set revoked_at=clock_timestamp() where user_id='{admin}';"+sr()+"->>'effective_periodic_enabled'='false';rollback")
check('current owner only receipt recovery',f"begin;update memberships set role='admin' where user_id='{owner}';"+sr(iop),'42501')
check('wrong delegate acquire denied',dw({'action':'acquire'},v,actor=owner),'PT409')
check('wrong generation acquire denied',dw({'action':'acquire'},1),'PT409')
check('revoked delegate acquire denied',f"begin;update memberships set revoked_at=clock_timestamp() where user_id='{admin}';"+dw({'action':'acquire'},v),'42501')
# Real recurrence writers; all fixtures are local and synthetic. Horizon deliberately future.
start=good('select current_date::text');end=good('select (current_date+2)::text')
rules=[]
for n in range(3):
 hour=good(f"select to_char((clock_timestamp()+interval '{n+2} hours') at time zone 'UTC','HH24:MI:SS')")
 rc=dict(action='create',template_job_id=job,cadence='daily',iso_weekday=None,time_zone='UTC',local_time=hour,starts_on=start,ends_on=end,window_minutes=60,dst_policy='skip_gap_once_earlier',missed_policy='skip')
 r=json.loads(good(prefix+f"select public.write_operation_automation_recurrence('{org}','{owner}','{uuid.uuid4()}',{literal(rc)})"))['recurrence']['id'];rules.append(r)
 good(prefix+f"select public.write_operation_automation_recurrence('{org}','{owner}','{uuid.uuid4()}',{literal(dict(action='activate',recurrence_id=r,expected_version='1'))})")
aop=str(uuid.uuid4());acq=json.loads(good(dw({'action':'acquire'},v,aop)));c=acq['receipt']['cycle'];cid=c['id'];d=json.loads(good(dr(cid)))['detail']
expect('acquire bounded plan and binding',len(d['items'])==2 and len(d['selection']['rules'])==2 and d['selection']['limit']==2)
expect('acquire replay exact',json.loads(good(dw({'action':'acquire'},v,aop)))==acq)
check('early delegated reclaim rejected',dw(command(c,'reclaim'),v),'PT409')
# Synthetic local expired lease; a real wrapper reclaim must retain plan and policy generation.
good(f"begin;alter table operation_automation_cycles disable trigger user;update operation_automation_cycles set lease_until=clock_timestamp()-interval '0.01 seconds' where id='{cid}';alter table operation_automation_cycles enable trigger user;commit;")
reclaimed=json.loads(good(dw(command(c,'reclaim'),v)));c=reclaimed['receipt']['cycle']
expect('delegated reclaim preserves binding and child UUIDs',c['attempt']==2 and json.loads(good(dr(cid)))['detail']['items']==d['items'])
check('reclaim does not charge another acquisition',"select count(*)=1 from operation_automation_delegated_cycles")
check('interval applies even empty/closed attempts',dw({'action':'acquire'},v),'PT409')
check('manual acquisition operation cannot recover delegated receipt',mw({'action':'acquire'},aop),'42501')
for action in ['materialize','reclaim','complete']:
 check('manual RPC cannot operate delegated '+action,mw(command(c,action),d['items'][0]['operation_id'] if action=='materialize' else None),'42501')
item=d['items'][0]
check('standalone materializer cannot bypass policy',prefix+f"select public.materialize_operation_automation_occurrence('{org}','{admin}','{item['operation_id']}',{literal(item['command'])})",'42501')
# Different child operations race against one remaining daily allowance.
with concurrent.futures.ThreadPoolExecutor(2) as pool:rs=list(pool.map(sql,[dw(command(c,'materialize'),v,i['operation_id']) for i in d['items']]))
expect('two concurrent effects quota admits exactly one',sum(r.returncode==0 for r in rs)==1 and sum('54000' in r.stderr for r in rs)==1)
effect=json.loads(next(r.stdout for r in rs if r.returncode==0));winning=effect['receipt']['occurrence_receipt']['operation_id'];pending=next(i for i in d['items'] if i['operation_id']!=winning)
expect('effect replay does not consume quota twice',json.loads(good(dw(command(c,'materialize'),v,winning)))==effect)
check('remaining effect quota rejects without effects',dw(command(c,'materialize'),v,pending['operation_id']),'54000')
check('exactly one effect schedule and journal',"select (select count(*) from operation_automation_occurrences)=1 and (select count(*) from operation_automation_schedules)=1 and (select count(*) from operation_automation_cycle_operations where occurrence_id is not null)=1")
transition('emergency_stop',admin)
check('cutoff blocks pending effect before budget',dw(command(c,'materialize'),v,pending['operation_id']),'PT409')
expect('receipt GET available during cutoff',json.loads(good(dr(op=winning)))==effect)
expect('POST historical replay available during cutoff',json.loads(good(dw(command(c,'materialize'),v,winning)))==effect)
check('cutoff blocks reclaim',dw(command(c,'reclaim'),v),'PT409')
transition('clear_emergency');transition('enable')
check('reactivation never revives old generation',dw(command(c,'materialize'),v,pending['operation_id']),'PT409')
check('safe stop by owner after delegate revoked',f"begin;update memberships set revoked_at=clock_timestamp() where user_id='{admin}';"+dw(command(c,'stop',reason='operator_stop'),v,actor=owner)+"->'receipt'->'cycle'->>'status'='stopped';rollback")
good(dw(command(c,'stop',reason='operator_stop'),v,actor=owner))
transition('disable');good(sw(config(max_candidates_per_cycle=3,max_materializations_per_utc_day=2)));transition('enable');v=settings()['version']
# Synthetic aging is local fixture setup only; no remote clocks/data are manipulated.
good("begin;alter table operation_automation_delegated_cycles disable trigger user;update operation_automation_delegated_cycles set admitted_at=admitted_at-interval '10 minutes';alter table operation_automation_delegated_cycles enable trigger user;alter table operation_automation_cycles disable trigger user;update operation_automation_cycles set slot_at=slot_at-interval '1 day';alter table operation_automation_cycles enable trigger user;commit;")
acq2=json.loads(good(dw({'action':'acquire'},v)));c2=acq2['receipt']['cycle'];d2=json.loads(good(dr(c2['id'])))['detail']
expect('new generation keeps consumed budget and excluded occurrence',len(d2['items'])==2 and len(d2['selection']['rules'])==3)
check('hourly accepted-cycle quota including stopped cycle',dw({'action':'acquire'},v),'54000')
target=d2['items'][0]['operation_id']
# Error after nested effect rolls back schedule, occurrence, journal and consumption.
good("create function public.test_effect_fail() returns trigger language plpgsql as $$begin if NEW.command->>'action'='materialize' then raise exception 'test_rollback';end if;return NEW;end$$;create trigger zz_test_fail after insert on operation_automation_cycle_operations for each row execute function public.test_effect_fail();")
check('journal failure rolls back all effects',dw(command(c2,'materialize'),v,target),'P0001')
good('drop trigger zz_test_fail on operation_automation_cycle_operations;drop function public.test_effect_fail();')
check('failed effect budget unconsumed',"select (select count(*) from operation_automation_occurrences)=1 and (select count(*) from operation_automation_schedules)=1")
# Actual elapsed clock during effect: delegation expiry checked again after nested writes.
good("begin;alter table operation_automation_settings disable trigger user;update operation_automation_settings set delegation_expires_at=clock_timestamp()+interval '2 seconds';alter table operation_automation_settings enable trigger user;commit;")
good("create function public.test_effect_slow() returns trigger language plpgsql as $$begin perform pg_sleep(3);return NEW;end$$;create trigger zz_test_slow after insert on operation_automation_occurrences for each row execute function public.test_effect_slow();")
check('expiry during nested effect rolls entire effect back',dw(command(c2,'materialize'),v,target),'PT409')
good('drop trigger zz_test_slow on operation_automation_occurrences;drop function public.test_effect_slow();')
good("begin;alter table operation_automation_settings disable trigger user;update operation_automation_settings set delegation_expires_at=clock_timestamp()+interval '1 day';alter table operation_automation_settings enable trigger user;commit;")
check('expired in-flight effect no consumption',"select (select count(*) from operation_automation_occurrences)=1 and (select count(*) from operation_automation_schedules)=1")
# Effect holds policy lock until commit; an emergency stop must serialize after it.
good("create function public.test_effect_slow() returns trigger language plpgsql as $$begin perform pg_sleep(1);return NEW;end$$;create trigger zz_test_slow after insert on operation_automation_occurrences for each row execute function public.test_effect_slow();")
killcmd=dict(action='emergency_stop',expected_version=v,reason='Concurrent emergency cutoff')
with concurrent.futures.ThreadPoolExecutor(2) as pool:
 f=pool.submit(sql,dw(command(c2,'materialize'),v,target))
 # Wait on database-visible advisory ownership, not guessed timing.
 for _ in range(100):
  if good("select exists(select 1 from pg_locks where locktype='advisory' and granted and pid<>pg_backend_pid())")=='t':break
  time.sleep(.02)
 g=pool.submit(sql,sw(killcmd,actor=owner));rs=[f.result(),g.result()]
expect('effect and emergency serialize both confirm in order',all(r.returncode==0 for r in rs))
good('drop trigger zz_test_slow on operation_automation_occurrences;drop function public.test_effect_slow();')
remaining=next(i for i in d2['items'] if i['operation_id']!=target)
check('no later effect after confirmed emergency',dw(command(c2,'materialize'),v,remaining['operation_id']),'PT409')
check('exactly two durable materializations globally',"select (select count(*) from operation_automation_occurrences)=2 and (select count(*) from operation_automation_schedules)=2")
good(dw(command(c2,'stop',reason='operator_stop'),v,actor=owner))
check('delegated stop readable in READ ONLY',"begin read only;"+dr(c2['id'])+"->'detail'->'cycle'->>'status'='stopped';rollback")
# Existing manual manager workflow remains available, including direct manual effects with new operation IDs.
good("begin;alter table operation_automation_cycles disable trigger user;update operation_automation_cycles set slot_at=slot_at-interval '2 days';alter table operation_automation_cycles enable trigger user;commit;")
manual=json.loads(good(mw({'action':'acquire'},actor=owner)));mc=manual['cycle']
md=json.loads(good(prefix+f"select public.read_operation_automation_cycle('{org}','{owner}','{mc['id']}',null)"))
expect('manual positive plan remains available during delegated cutoff',len(md['items'])==1)
manual_effect=json.loads(good(mw(command(mc,'materialize'),md['items'][0]['operation_id'],owner)))
expect('manual materialization remains compatible',manual_effect['occurrence_receipt']['occurrence']['schedule_id'] is not None)
good(mw(command(mc,'complete'),actor=owner))
check('manual cycle not charged as delegated',"select (select count(*) from operation_automation_cycles)=3 and (select count(*) from operation_automation_delegated_cycles)=2")
check('manual effect not charged as delegated',"select count(*)=2 from operation_automation_cycle_operations o join operation_automation_delegated_cycles d using(org_id,cycle_id) where o.occurrence_id is not null")
check('cannot delegated-wrap manual cycle',dw(command(mc,'complete'),v),'P0002')
# Empty accepted cycles are charged; cutoff still permits completion of an already resolved plan.
transition('clear_emergency');good(sw(config(max_candidates_per_cycle=5,max_materializations_per_utc_day=100,max_cycles_per_hour=12)));transition('enable');emptyv=settings()['version']
good("begin;alter table operation_automation_delegated_cycles disable trigger user;update operation_automation_delegated_cycles set admitted_at=admitted_at-interval '10 minutes';alter table operation_automation_delegated_cycles enable trigger user;alter table operation_automation_cycles disable trigger user;update operation_automation_cycles set slot_at=slot_at-interval '3 days';alter table operation_automation_cycles enable trigger user;commit;")
empty=json.loads(good(dw({'action':'acquire'},emptyv)))['receipt']['cycle']
expect('empty bounded plan accepted',json.loads(good(dr(empty['id'])))['detail']['items']==[])
transition('emergency_stop')
emptydone=json.loads(good(dw(command(empty,'complete'),emptyv)))
expect('safe empty completion allowed during cutoff',emptydone['receipt']['cycle']['status']=='completed')
check('empty cycle consumes one accepted acquisition',"select count(*)=3 from operation_automation_delegated_cycles")
pv=settings()['version']
good("create function public.test_settings_journal_fail() returns trigger language plpgsql as $$begin raise exception 'test_policy_journal_rollback';end$$;create trigger zz_test_fail after insert on operation_automation_settings_operations for each row execute function public.test_settings_journal_fail();")
check('settings journal failure rolls back policy and audit',sw(dict(action='clear_emergency',expected_version=pv,reason='Rollback test')),'P0001')
good('drop trigger zz_test_fail on operation_automation_settings_operations;drop function public.test_settings_journal_fail();')
expect('failed settings journal keeps prior version and cutoff',settings()['version']==pv and settings()['emergency_stop'])
for table in ['operation_automation_settings_operations','operation_automation_delegated_cycles']:
 check(table+' RLS closed',f"select relrowsecurity and not exists(select 1 from pg_policy where polrelid=pg_class.oid) from pg_class where oid='public.{table}'::regclass")
 for role in ['anon','authenticated','service_role']:
  for q in [f'select * from {table}',f'insert into {table} default values',f'update {table} set org_id=org_id',f'delete from {table}',f'truncate {table}']:
   check(role+' denied '+q,'set role '+role+';'+q,'42501')
 for q in [f'update {table} set org_id=org_id',f'delete from {table}',f'truncate {table}']:
  check('history protected '+q,q,'42501')
for role in ['anon','authenticated']:
 for q in [sr(),sw(init),dw({'action':'acquire'},v),dr(c2['id'])]:check(role+' no direct RPC '+q[:40],'set role '+role+';'+q,'42501')
check('tracker delegated read denied',dr(c2['id'],actor=tracker),'42501')
check('revoked actor cannot recover historical effect',f"begin;update memberships set revoked_at=clock_timestamp() where user_id='{admin}';"+dr(op=target),'42501')
check('rollback refuses history',rollback,'55000')
helpers=['settings_command','settings_document','settings_receipt','guard_settings_operation','assert_delegated_policy','guard_delegated_cycle','write_cycle_core','materialize_occurrence_core']
check('all eight new helpers private invoker',"select count(*)=8 and bool_and(not prosecdef and not has_function_privilege('anon',oid,'EXECUTE') and not has_function_privilege('authenticated',oid,'EXECUTE') and not has_function_privilege('service_role',oid,'EXECUTE')) from pg_proc where pronamespace='operation_automation_private'::regnamespace and proname in ("+','.join("'"+n+"'" for n in helpers)+')')
check('no reports or dispatch',"select (select count(*) from operation_automation_jobs)=1 and (select count(*) from operation_automation_executions)=0 and not exists(select 1 from operation_automation_schedules where status<>'pending' or dispatched_job_id is not null)")
check('actual service SQL role may read configuration','set role service_role;'+sr()+"->>'kind'='automation_settings_detail'")
check('actual service SQL role may recover confirmed delegated receipt','set role service_role;'+dw({'action':'acquire'},acq['settings_version'],aop)+"->>'kind'='automation_delegated_cycle_receipt'")
good(f"insert into org_members values('{other}','{owner}','owner',true);insert into memberships values('{other}','{owner}','owner',null);")
remote=(folder/'remote-checks.sql').read_text(encoding='utf-8').replace('5500b0ab-fa37-4232-89ae-31d70ccc56a9',other).replace('e0075bde-e518-4898-aabe-c34ecc3deb29',owner)
good(remote)
check('future remote script fully reverted locally',f"select not exists(select 1 from operation_automation_settings where org_id='{other}') and not exists(select 1 from operation_automation_delegated_cycles where org_id='{other}') and not exists(select 1 from operation_automation_cycles where org_id='{other}')")
report={'stage':'7L-D-B','postgres':good('show server_version'),'network':'none','passed':len(checks),'failed':0,'checks':checks,'minimal_synthetic_dependencies':True,'synthetic_aging_and_expiry_fixtures':True,'real_concurrent_sessions':True,'remote_applied':False,'http_ui_or_periodic_worker_tested':False}
(out/'GEOFIELD_AUTOMATION_STAGE7LDB_SQL_TESTS.json').write_text(json.dumps(report,indent=2),encoding='utf-8');print(json.dumps({'passed':len(checks),'failed':0}))
