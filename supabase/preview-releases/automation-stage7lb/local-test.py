from pathlib import Path
import sys,json,uuid,time,concurrent.futures
folder=Path(__file__).resolve().parent; base=folder.parent/'automation-stage7ja/local-test.py'
ns={'__file__':str(base),'__name__':'bootstrap'}
exec(compile(base.read_text(encoding='utf-8').split('checks=[')[0].replace('geofield-stage7ja-local','geofield-stage7la-local'),str(base),'exec'),ns)
good,sql,org,owner,admin,tracker,other,job,prefix,repo,out=[ns[k] for k in ['good','sql','org','owner','admin','tracker','other','job','prefix','repo','out']]
for name in ['20261201144105_automation_stage7ib_preview.sql','20261201164139_automation_stage7jb_preview.sql','20261201171027_automation_stage7jea_preview.sql','20261201175152_automation_stage7jfa_preview.sql','20261201191409_automation_stage7ka_preview.sql','20261202165704_automation_stage7la_preview.sql']:
 good((repo/'supabase/migrations'/name).read_text(encoding='utf-8'))
prior=good("select md5(string_agg(pg_get_functiondef(oid),'' order by oid)) from pg_proc where pronamespace in ('public'::regnamespace,'operation_automation_private'::regnamespace)")
migration=(folder/'proposed.sql').read_text(encoding='utf-8');rollback=(folder/'rollback-empty.sql').read_text(encoding='utf-8')
good(migration);good(rollback);good(migration)
checks=[{'name':'compile rollback reapply','passed':True}]
def check(name,q,code=None):
 p=sql(q);ok=(p.returncode!=0 and code in p.stderr) if code else (p.returncode==0 and p.stdout.strip()=='t')
 checks.append({'name':name,'passed':ok})
 if not ok:raise AssertionError(name+' '+p.stderr+' '+p.stdout)
def expect(name,ok):
 checks.append({'name':name,'passed':bool(ok)})
 if not ok:raise AssertionError(name)
def literal(c):return "'"+json.dumps(c).replace("'","''")+"'::jsonb"
def write(c,op=None,actor=owner,o=org):return prefix+f"select public.write_operation_automation_cycle('{o}','{actor}','{op or uuid.uuid4()}',{literal(c)})"
def read(cid=None,op=None,actor=owner,o=org):return prefix+f"select public.read_operation_automation_cycle('{o}','{actor}',"+(f"'{cid}'" if cid else 'null')+','+(f"'{op}'" if op else 'null')+')'
def command(c,action,**kw):return dict(action=action,cycle_id=c['id'],expected_version=c['version'],lease_token=c['lease_token'],**kw)
def current(cid):return json.loads(good(read(cid)))
for c in [None,[],{}, {'action':'dispatch'},{'action':'acquire','actor':owner},{'action':'complete'},{'action':'stop','cycle_id':org,'expected_version':'1','lease_token':owner},{'action':'materialize','cycle_id':org,'expected_version':1,'lease_token':owner},{'action':'materialize','cycle_id':org,'expected_version':'9223372036854775808','lease_token':owner},{'action':'materialize','cycle_id':org,'expected_version':'9223372036854775807','lease_token':owner}]:
 check('invalid command '+str(c),write(c),'22023')
check('tracker acquire denied',write({'action':'acquire'},actor=tracker),'42501')
check('cross org denied',write({'action':'acquire'},o=other),'42501')
check('no JWT denied',write({'action':'acquire'}).replace(prefix,''),'42501')
check('revoked membership denied',f"begin;update memberships set revoked_at=now() where user_id='{owner}';"+write({'action':'acquire'}),'42501')
check('suspended org denied','begin;update organizations set suspended=true;'+write({'action':'acquire'}),'42501')
check('invalid read both null',read(),'22023')
check('missing operation',read(op=str(uuid.uuid4())),'P0002')
op=str(uuid.uuid4());receipt=json.loads(good(write({'action':'acquire'},op)));cid=receipt['cycle']['id'];c=receipt['cycle']
expect('acquire idempotent receipt',json.loads(good(write({'action':'acquire'},op)))==receipt)
expect('operation read exact',json.loads(good(read(op=op)))==receipt)
d=current(cid);expect('empty durable plan',d['selection']['items']==[] and d['items']==[] and d['cycle']['version']=='1')
check('changed actor replay denied',write({'action':'acquire'},op,actor=admin),'PT409')
check('other admin cannot recover receipt',read(op=op,actor=admin),'42501')
check('new acquisition busy',write({'action':'acquire'}),'PT409')
check('early reclaim',write(command(c,'reclaim')),'PT409')
check('wrong token stop',write({**command(c,'stop',reason='operator_stop'),'lease_token':str(uuid.uuid4())}),'PT409')
doneop=str(uuid.uuid4());done=json.loads(good(write(command(c,'complete'),doneop)))
expect('complete empty and replay',done['cycle']['status']=='completed' and json.loads(good(write(command(c,'complete'),doneop)))==done)
expect('historical acquire differs from current',json.loads(good(read(op=op)))['cycle']['status']=='running' and current(cid)['cycle']['status']=='completed')
check('terminal rejects fresh action',write(command(done['cycle'],'reclaim')),'PT409')
check('slot same minute blocked',write({'action':'acquire'}),'PT409')
# Time fixtures are synthetic local branches only. No clock or remote state manipulation.
def older_slots():good("begin;alter table operation_automation_cycles disable trigger user;update operation_automation_cycles set slot_at=slot_at-interval '1 day';alter table operation_automation_cycles enable trigger user;commit;")
older_slots()
# Two actual recurrence writers, currently resolvable in a 24h horizon.
start=good('select current_date::text');end=good('select (current_date+2)::text')
for hour in ['18:30:00','18:35:00']:
 rc={'action':'create','template_job_id':job,'cadence':'daily','iso_weekday':None,'time_zone':'UTC','local_time':hour,'starts_on':start,'ends_on':end,'window_minutes':60,'dst_policy':'skip_gap_once_earlier','missed_policy':'skip'}
 rr=json.loads(good(prefix+f"select public.write_operation_automation_recurrence('{org}','{owner}','{uuid.uuid4()}',{literal(rc)})"))['recurrence']['id']
 good(prefix+f"select public.write_operation_automation_recurrence('{org}','{owner}','{uuid.uuid4()}',{literal({'action':'activate','recurrence_id':rr,'expected_version':'1'})})")
acquireop=str(uuid.uuid4());acquired=json.loads(good(write({'action':'acquire'},acquireop)));cid=acquired['cycle']['id'];c=acquired['cycle'];d=current(cid)
expect('two durable candidate UUIDs',len(d['items'])==2 and len(set(i['operation_id'] for i in d['items']))==2 and len(d['selection']['rules'])==2)
expect('replay preserves selection operations',current(cid)['items']==d['items'] and json.loads(good(write({'action':'acquire'},acquireop)))==acquired)
check('pending items block completion',write(command(c,'complete')),'PT409')
check('other admin cannot materialize',write(command(c,'materialize'),d['items'][0]['operation_id'],actor=admin),'42501')
check('unknown child UUID',write(command(c,'materialize')),'P0002')
check('child UUID reserved from stop',write(command(c,'stop',reason='operator_stop'),d['items'][0]['operation_id']),'PT409')
effectop=d['items'][0]['operation_id']
with concurrent.futures.ThreadPoolExecutor(2) as pool:dupes=list(pool.map(sql,[write(command(c,'materialize'),effectop)]*2))
expect('concurrent same child same receipt',all(p.returncode==0 for p in dupes) and json.loads(dupes[0].stdout)==json.loads(dupes[1].stdout))
effect=json.loads(dupes[0].stdout)
expect('first materialization journal and replay',effect['occurrence_receipt']['occurrence']['schedule_id'] is not None and json.loads(good(write(command(c,'materialize'),effectop)))==effect)
check('first exactly once',"select (select count(*) from operation_automation_occurrences)=1 and (select count(*) from operation_automation_schedules)=1")
check('pending second blocks completion',write(command(c,'complete')),'PT409')
check('stale sources reject pending effect',"begin;update work_orders set version=2;"+write(command(c,'materialize'),d['items'][1]['operation_id']),'40001')
check('revoked actor rejects effect',f"begin;update memberships set revoked_at=now() where user_id='{owner}';"+write(command(c,'materialize'),d['items'][1]['operation_id']),'42501')
target=d['items'][1]['command']['recurrence_id']
check('paused rule rejects pending effect',"begin;"+prefix+f"select public.write_operation_automation_recurrence('{org}','{owner}','{uuid.uuid4()}',"+literal({'action':'pause','recurrence_id':target,'expected_version':'2'})+');'+write(command(c,'materialize'),d['items'][1]['operation_id']),'PT409')
# Rollback atomicity: fail after the actual nested materializer but before journaling.
good("create function public.test_fail_cycle_journal() returns trigger language plpgsql as $$ begin if NEW.command->>'action'='materialize' then raise exception 'test_rollback'; end if; return NEW; end $$;create trigger zz_test_fail before insert on operation_automation_cycle_operations for each row execute function public.test_fail_cycle_journal();")
check('effect failure rolls back entire transaction',write(command(c,'materialize'),d['items'][1]['operation_id']),'P0001')
good('drop trigger zz_test_fail on operation_automation_cycle_operations;drop function public.test_fail_cycle_journal();')
check('failed effect no schedule occurrence or journal',f"select (select count(*) from operation_automation_occurrences)=1 and not exists(select 1 from operation_automation_cycle_operations where operation_id='{d['items'][1]['operation_id']}')")
# Real clock passage during a slow local journal trigger; shortened lease is a synthetic fixture.
good(f"begin;alter table operation_automation_cycles disable trigger user;update operation_automation_cycles set lease_until=clock_timestamp()+interval '3 seconds' where id='{cid}';alter table operation_automation_cycles enable trigger user;commit;")
good("create sequence public.test_late_calls;create function public.test_late_cycle_journal() returns trigger language plpgsql as $$ begin perform nextval('public.test_late_calls');perform pg_sleep(4);return NEW;end $$;create trigger zz_test_late before insert on operation_automation_cycle_operations for each row execute function public.test_late_cycle_journal();")
check('lease expires during journal rolls back effects',write(command(c,'materialize'),d['items'][1]['operation_id']),'PT409')
check('late journal actually reached with no durable effects',f"select (select last_value from test_late_calls)=1 and (select count(*) from operation_automation_occurrences)=1 and not exists(select 1 from operation_automation_cycle_operations where operation_id='{d['items'][1]['operation_id']}')")
good('drop trigger zz_test_late on operation_automation_cycle_operations;drop function public.test_late_cycle_journal();drop sequence public.test_late_calls;')
good(f"begin;alter table operation_automation_cycles disable trigger user;update operation_automation_cycles set lease_until=least(clock_timestamp()+interval '60 seconds',deadline_at) where id='{cid}';alter table operation_automation_cycles enable trigger user;commit;")
second=json.loads(good(write(command(c,'materialize'),d['items'][1]['operation_id'])))
completeop=str(uuid.uuid4());complete=json.loads(good(write(command(c,'complete'),completeop)))
expect('complete after both confirmations',complete['cycle']['status']=='completed' and all(i['receipt'] for i in current(cid)['items']))
expect('materialization historical replay after close',json.loads(good(write(command(c,'materialize'),effectop)))==effect)
check('changed token cannot reuse effect operation',write({**command(c,'materialize'),'lease_token':str(uuid.uuid4())},effectop),'PT409')
# New cycle has no candidates already present in ledger, regardless of cancellation status.
older_slots();new=json.loads(good(write({'action':'acquire'})))['cycle'];expect('ledger excludes materialized dates',current(new['id'])['items']==[])
def expire(c,attempt=None,deadline=False):
 rid=c['id']; assigns="lease_until=clock_timestamp()-interval '1 second',created_at=clock_timestamp()-interval '2 minutes',updated_at=clock_timestamp()-interval '2 minutes',deadline_at=clock_timestamp()+interval '8 minutes'"
 if attempt:assigns+=',attempt='+str(attempt)
 if deadline:assigns+=",deadline_at=clock_timestamp()-interval '1 millisecond'"
 good('begin;alter table operation_automation_cycles disable trigger user;update operation_automation_cycles set '+assigns+f" where id='{rid}';alter table operation_automation_cycles enable trigger user;commit;")
 return current(rid)['cycle']
expired=expire(new)
reclaimop=str(uuid.uuid4());reclaimed=json.loads(good(write(command(expired,'reclaim'),reclaimop)))
expect('reclaim new token fixed deadline',reclaimed['cycle']['attempt']==2 and reclaimed['cycle']['version']=='2' and reclaimed['cycle']['lease_token']!=expired['lease_token'] and reclaimed['cycle']['deadline_at']==expired['deadline_at'])
expect('reclaim replay no extra attempt',json.loads(good(write(command(expired,'reclaim'),reclaimop)))==reclaimed)
check('old lease cannot complete after reclaim',write(command(expired,'complete')),'PT409')
expired2=expire(reclaimed['cycle']);r3=json.loads(good(write(command(expired2,'reclaim'))))['cycle'];expired3=expire(r3)
check('fourth lease denied',write(command(expired3,'reclaim')),'PT409')
check('expired completion denied',write(command(expired3,'complete')),'PT409')
stop=json.loads(good(write(command(expired3,'stop',reason='lease_expired'))))
expect('expired stopped terminal',stop['cycle']['status']=='stopped')
# Concurrency: same acquisition UUID and conflicting competing acquisitions.
older_slots();raceop=str(uuid.uuid4())
with concurrent.futures.ThreadPoolExecutor(2) as pool:rs=list(pool.map(sql,[write({'action':'acquire'},raceop)]*2))
expect('same operation concurrent acquisition identical',all(r.returncode==0 for r in rs) and json.loads(rs[0].stdout)==json.loads(rs[1].stdout))
race=json.loads(rs[0].stdout)['cycle']
with concurrent.futures.ThreadPoolExecutor(2) as pool:rs=list(pool.map(sql,[write(command(race,'complete')),write(command(race,'stop',reason='operator_stop'))]))
expect('close race exactly one winner',sum(r.returncode==0 for r in rs)==1 and sum('PT409' in r.stderr for r in rs)==1)
older_slots()
with concurrent.futures.ThreadPoolExecutor(2) as pool:competing=list(pool.map(sql,[write({'action':'acquire'}),write({'action':'acquire'})]))
expect('different acquisition race one winner',sum(p.returncode==0 for p in competing)==1 and sum('PT409' in p.stderr for p in competing)==1)
winner=json.loads(next(p.stdout for p in competing if p.returncode==0))['cycle']
check('revoked creator denied completion',f"begin;update memberships set revoked_at=now() where user_id='{owner}';"+write(command(winner,'complete')),'42501')
check('another current admin can stop revoked creator',f"begin;update memberships set revoked_at=now() where user_id='{owner}';"+write(command(winner,'stop',reason='operator_stop'),actor=admin)+"->'cycle'->>'status'='stopped';rollback")
good(write(command(winner,'stop',reason='operator_stop')))
check('detail works in READ ONLY',"begin read only;"+read(winner['id'])+"->>'kind'='automation_cycle_detail';rollback")
check('receipt recovery works in READ ONLY',"begin read only;"+read(op=acquireop)+"->>'kind'='automation_cycle_receipt';rollback")
for table in ['operation_automation_cycle_plans','operation_automation_cycle_items','operation_automation_cycle_operations']:
 check(table+' RLS closed',f"select relrowsecurity and not exists(select 1 from pg_policy where polrelid=pg_class.oid) from pg_class where oid='public.{table}'::regclass")
 for role in ['anon','authenticated','service_role']:
  for q in [f'select * from {table}',f'insert into {table} default values',f'update {table} set org_id=org_id',f'delete from {table}',f'truncate {table}']:
   check(role+' denied '+q,'set role '+role+';'+q,'42501')
 for q in [f'update {table} set org_id=org_id',f'delete from {table}',f'truncate {table}']:
  check('immutable '+q,q,'0A000' if q.startswith('truncate') and table=='operation_automation_cycle_plans' else '42501')
for role in ['anon','authenticated']:
 check(role+' write RPC denied','set role '+role+';'+write({'action':'acquire'}),'42501')
 check(role+' read RPC denied','set role '+role+';'+read(race['id']),'42501')
check('tracker read denied',read(race['id'],actor=tracker),'42501')
check('cross org read denied',read(race['id'],o=other),'42501')
check('forged item outside saved plan',f"insert into operation_automation_cycle_items(org_id,cycle_id,operation_id,ordinal,command) values('{org}','{cid}',gen_random_uuid(),3,'{{}}'::jsonb)",'22023')
check('helpers private invoker',"select count(*)=6 and bool_and(not prosecdef and not has_function_privilege('anon',oid,'EXECUTE') and not has_function_privilege('authenticated',oid,'EXECUTE') and not has_function_privilege('service_role',oid,'EXECUTE')) from pg_proc where pronamespace='operation_automation_private'::regnamespace and proname in ('cycle_command','cycle_document','cycle_receipt','guard_cycle_plan','guard_cycle_item','guard_cycle_operation')")
check('service RPC only execute no direct tables',"select has_function_privilege('service_role','public.write_operation_automation_cycle(uuid,uuid,uuid,jsonb)','EXECUTE') and has_function_privilege('service_role','public.read_operation_automation_cycle(uuid,uuid,uuid,uuid)','EXECUTE') and not has_table_privilege('service_role','public.operation_automation_cycles','SELECT')")
check('rollback refuses coordination history',rollback,'55000')
added=['cycle_command','cycle_document','cycle_receipt','guard_cycle_plan','guard_cycle_item','guard_cycle_operation','write_operation_automation_cycle','read_operation_automation_cycle']
check('prior functions unchanged',"select md5(string_agg(pg_get_functiondef(oid),'' order by oid))='"+prior+"' from pg_proc where pronamespace in ('public'::regnamespace,'operation_automation_private'::regnamespace) and proname not in ("+','.join("'"+n+"'" for n in added)+')')
check('no generated report requests',"select (select count(*) from operation_automation_jobs)=1 and (select count(*) from operation_automation_executions)=0 and not exists(select 1 from operation_automation_schedules where status<>'pending' or dispatched_job_id is not null)")
report={'stage':'7L-B','postgres':good('show server_version'),'network':'none','passed':len(checks),'failed':0,'checks':checks,'minimal_synthetic_dependencies':True,'synthetic_expiry_fixtures':True,'real_concurrent_sessions':True,'remote_applied':False,'http_or_ui_tested':False}
(out/'GEOFIELD_AUTOMATION_STAGE7LB_SQL_TESTS.json').write_text(json.dumps(report,indent=2),encoding='utf-8');print(json.dumps({'passed':len(checks),'failed':0}))
