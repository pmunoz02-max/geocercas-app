from pathlib import Path
import sys,json,uuid,concurrent.futures,subprocess
folder=Path(__file__).resolve().parent
base=folder.parent/'automation-stage7ldb/local-test.py'
ns={'__file__':str(base),'__name__':'bootstrap'}
exec(compile(base.read_text(encoding='utf-8').split('prior=good(')[0],str(base),'exec'),ns)
good,sql,org,owner,admin,tracker,other,job,prefix,repo,out=[ns[k] for k in ['good','sql','org','owner','admin','tracker','other','job','prefix','repo','out']]
good((folder.parent/'automation-stage7ldb/proposed.sql').read_text(encoding='utf-8'))
prior=good("select md5(string_agg(pg_get_functiondef(oid),'' order by oid)) from pg_proc where pronamespace in ('public'::regnamespace,'operation_automation_private'::regnamespace)")
migration=(folder/'proposed.sql').read_text(encoding='utf-8');rollback=(folder/'rollback-empty.sql').read_text(encoding='utf-8')
good(migration);good(rollback)
assert good("select md5(string_agg(pg_get_functiondef(oid),'' order by oid)) from pg_proc where pronamespace in ('public'::regnamespace,'operation_automation_private'::regnamespace)")==prior
good(migration)
checks=[{'name':'compile guarded rollback restores exact prior functions and reapply','passed':True}]
def expect(name,ok):
 checks.append({'name':name,'passed':bool(ok)})
 if not ok:raise AssertionError(name)
def check(name,q,code=None):
 r=sql(q);ok=(r.returncode!=0 and code in r.stderr) if code else (r.returncode==0 and r.stdout.strip()=='t')
 if not ok:print(name,r.stderr,r.stdout,flush=True)
 expect(name,ok)
def literal(v):return "'"+json.dumps(v).replace("'","''")+"'::jsonb"
def settings():return json.loads(good(prefix+f"select public.read_operation_automation_settings('{org}','{owner}',null)"))['settings']
def sw(c):return prefix+f"select public.write_operation_automation_settings('{org}','{owner}','{uuid.uuid4()}',{literal(c)})"
def transition(action):return json.loads(good(sw(dict(action=action,expected_version=settings()['version'],reason='Local fairness test'))))
def configure(limit=2,actor=admin):
 expiry=good("select to_char((clock_timestamp()+interval '1 day') at time zone 'UTC','YYYY-MM-DD\"T\"HH24:MI:SS.US\"Z\"')")
 return json.loads(good(sw(dict(action='configure',expected_version=settings()['version'],reason='Local fair page limits',delegated_actor_id=actor,delegation_expires_at=expiry,min_cycle_interval_seconds=300,max_cycles_per_hour=12,max_candidates_per_cycle=limit,max_materializations_per_utc_day=100))))
def dw(c,op=None,actor=admin,version=None,o=org):return prefix+f"select public.write_operation_automation_delegated_cycle('{o}','{actor}','{op or uuid.uuid4()}',{version or settings()['version']},{literal(c)})"
def dr(cid,actor=admin):return json.loads(good(prefix+f"select public.read_operation_automation_delegated_cycle('{org}','{actor}','{cid}',null)"))['detail']
def command(c,a):return dict(action=a,cycle_id=c['id'],expected_version=c['version'],lease_token=c['lease_token'],**({'reason':'operator_stop'} if a=='stop' else {}))
def position():return good(f"select coalesce(jsonb_agg(to_jsonb(p)),'[]') from operation_automation_page_positions p where org_id='{org}'")
def age():
 # Local-only synthetic aging: never used by migration, remote checks, or application code.
 good("begin;alter table operation_automation_delegated_cycles disable trigger user;update operation_automation_delegated_cycles set admitted_at=admitted_at-interval '2 hours';alter table operation_automation_delegated_cycles enable trigger user;alter table operation_automation_cycles disable trigger user;update operation_automation_cycles set slot_at=slot_at-interval '1 day';alter table operation_automation_cycles enable trigger user;commit;")
def close(c):good(dw(command(c,'stop')));age()
def acquire():
 op=str(uuid.uuid4());r=json.loads(good(dw({'action':'acquire'},op)));c=r['receipt']['cycle'];return op,r,c,dr(c['id'])
good(sw(dict(action='initialize',reason='Local fairness initialize')));configure();transition('enable')
start=good('select current_date::text');end=good('select (current_date+2)::text')
def create_rule(hour=None):
 hour=hour or good("select to_char((clock_timestamp()+interval '2 hours') at time zone 'UTC','HH24:MI:SS')")
 rc=dict(action='create',template_job_id=job,cadence='daily',iso_weekday=None,time_zone='UTC',local_time=hour,starts_on=start,ends_on=end,window_minutes=60,dst_policy='skip_gap_once_earlier',missed_policy='skip')
 rid=json.loads(good(prefix+f"select public.write_operation_automation_recurrence('{org}','{owner}','{uuid.uuid4()}',{literal(rc)})"))['recurrence']['id']
 change_rule(rid,'activate','1');return rid
def change_rule(rid,action,version):
 return good(prefix+f"select public.write_operation_automation_recurrence('{org}','{owner}','{uuid.uuid4()}',{literal(dict(action=action,recurrence_id=rid,expected_version=version))})")
rules=sorted(create_rule() for _ in range(9))
op,receipt,c,d=acquire();first=position()
expect('first bounded page visits first two of nine rules',[r['id'] for r in d['selection']['rules']]==rules[:2] and len(d['items'])==2)
expect('selection keeps unchanged strict contract and fresh horizon',d['selection']['limit']==2 and d['selection']['ordering_scope']=='page')
expect('acquire replay exact receipt',json.loads(good(dw({'action':'acquire'},op)))==receipt)
expect('replay never advances cursor',position()==first)
check('second acquisition cannot bypass running cycle',dw({'action':'acquire'}),'PT409')
expect('rejected admission does not advance',position()==first)
check('wrong actor cannot advance',dw({'action':'acquire'},actor=owner),'PT409')
check('tracker cannot advance',dw({'action':'acquire'},actor=tracker),'42501')
check('wrong org cannot advance',dw({'action':'acquire'},o=other),'42501')
check('old generation cannot advance',dw({'action':'acquire'},version='1'),'PT409')
expect('denied admissions preserve exact cursor',position()==first)
# Materialization and completion are not page advances; every effect is still fenced.
for item in d['items']:good(dw(command(c,'materialize'),item['operation_id']))
good(dw(command(c,'complete')))
expect('materialize and complete preserve cursor',position()==first)
expect('GET after simulated process restart retains same plan',dr(c['id'])['selection']==d['selection'])
age()
visited=rules[:2]
for n in range(4):
 _,_,c,d=acquire();visited += [r['id'] for r in d['selection']['rules']];close(c)
expect('all nine rules visited exactly once across five admissions',visited==rules)
expect('last partial page wraps durably to start',json.loads(position())[0]['after_id'] is None)
_,_,c,d=acquire()
expect('next sweep restarts at first rules',[r['id'] for r in d['selection']['rules']]==rules[:2])
expect('already materialized slots excluded without blocking page',len(d['items'])==0)
close(c)
# No eligible sources still advances to later pages; nothing is silently materialized.
good('update work_orders set version=version+1')
before=position();_,_,c,d=acquire()
expect('ineligible source page explicit and empty',not d['items'] and len(d['selection']['rules'])==2 and all(not r['eligible'] for r in d['selection']['rules']))
expect('empty page advances rather than returning to first page',position()!=before and [r['id'] for r in d['selection']['rules']]==rules[2:4])
close(c);good('update work_orders set version=version-1')
# Rotation is organization-scoped and survives policy generation and delegate change.
before=position();transition('disable');configure(limit=1,actor=owner);transition('enable')
expect('policy generation changes do not reset position',position()==before)
op=str(uuid.uuid4());r=json.loads(good(dw({'action':'acquire'},op,actor=owner)));c=r['receipt']['cycle'];d=dr(c['id'],owner)
expect('new actor and smaller limit continue after prior cursor',[r['id'] for r in d['selection']['rules']]==rules[4:5])
good(dw(command(c,'stop'),actor=owner));age()
transition('disable');configure();transition('enable')
# If the remaining upper IDs disappear, one bounded wrap must find surviving lower IDs.
for rid in rules[5:]:change_rule(rid,'pause','2')
_,_,c,d=acquire()
expect('paused tail wraps once to surviving head',[r['id'] for r in d['selection']['rules']]==rules[:2])
close(c)
for rid in rules[:5]:change_rule(rid,'pause','2')
_,_,c,d=acquire()
expect('zero active rules yields explicit empty page',d['selection']['rules']==[] and d['items']==[])
close(c)
added=create_rule();_,_,c,d=acquire()
expect('rule added after empty sweep is not starved',[r['id'] for r in d['selection']['rules']]==[added])
close(c)
# Failed journal write must undo plan, binding, cycle, cursor and fair-visit history.
before=position();counts=good('select (select count(*) from operation_automation_cycles)||\':\'||(select count(*) from operation_automation_page_turns)')
good("create function public.test_page_fail() returns trigger language plpgsql as $$begin raise exception 'local_page_failure';end$$;create trigger zz_fail after insert on operation_automation_page_turns for each row execute function public.test_page_fail();")
check('page journal failure aborts entire acquisition',dw({'action':'acquire'}),'P0001')
good('drop trigger zz_fail on operation_automation_page_turns;drop function public.test_page_fail();')
expect('failed acquisition retains exact cursor and no partial cycle',position()==before and good('select (select count(*) from operation_automation_cycles)||\':\'||(select count(*) from operation_automation_page_turns)')==counts)
# Concurrent same UUID gives one admission and one page turn; distinct UUIDs cannot both acquire.
op=str(uuid.uuid4());q=dw({'action':'acquire'},op)
with concurrent.futures.ThreadPoolExecutor(2) as pool: rs=list(pool.map(sql,[q,q]))
expect('two sessions same command get identical receipt',all(x.returncode==0 for x in rs) and json.loads(rs[0].stdout)==json.loads(rs[1].stdout))
c=json.loads(rs[0].stdout)['receipt']['cycle']
check('one page turn per accepted acquisition',f"select count(*)=1 from operation_automation_page_turns where cycle_id='{c['id']}'")
close(c)
with concurrent.futures.ThreadPoolExecutor(2) as pool:rs=list(pool.map(sql,[dw({'action':'acquire'}),dw({'action':'acquire'})]))
expect('different concurrent commands admit exactly one',sum(x.returncode==0 for x in rs)==1 and sum('PT409' in x.stderr for x in rs)==1)
c=json.loads(next(x.stdout for x in rs if x.returncode==0))['receipt']['cycle'];close(c)
before=position();transition('emergency_stop')
check('cut blocks acquisition before rotation',dw({'action':'acquire'}),'PT409')
expect('cut and rejected acquisition preserve position',position()==before)
transition('clear_emergency');transition('enable')
# Manual cycles still start at first page, with no delegated rotation side effect.
op=str(uuid.uuid4());r=json.loads(good(prefix+f"select public.write_operation_automation_cycle('{org}','{owner}','{op}','{{\"action\":\"acquire\"}}')"));c=r['cycle']
expect('manual cycle never moves delegated cursor',position()==before)
good(prefix+f"select public.write_operation_automation_cycle('{org}','{owner}','{uuid.uuid4()}',{literal(command(c,'stop'))})")
for table in ['operation_automation_page_positions','operation_automation_page_turns']:
 check(table+' RLS closed',f"select relrowsecurity and not exists(select 1 from pg_policy where polrelid=pg_class.oid) from pg_class where oid='public.{table}'::regclass")
 for role in ['anon','authenticated','service_role']:
  for q in [f'select * from {table}',f'insert into {table} default values',f'update {table} set org_id=org_id',f'delete from {table}',f'truncate {table}']:
   check(role+' denied '+q,'set role '+role+';'+q,'42501')
 check('history delete frozen '+table,'delete from '+table,'42501')
 if table.endswith('positions'):check('history truncate frozen '+table,'truncate '+table,'42501')
 else:check('referenced history cannot be truncated alone','truncate '+table,'0A000')
check('joint truncate still rejected by freeze trigger','truncate operation_automation_page_positions,operation_automation_page_turns','42501')
check('cursor rewind rejected','update operation_automation_page_positions set revision=revision-1','55000')
check('visit history update frozen','update operation_automation_page_turns set next_after_id=null','42501')
check('rollback refuses to erase fair history',rollback,'55000')
check('private helpers inaccessible to all API roles',"select count(*)=4 and bool_and(not prosecdef and not has_function_privilege('anon',oid,'EXECUTE') and not has_function_privilege('authenticated',oid,'EXECUTE') and not has_function_privilege('service_role',oid,'EXECUTE')) from pg_proc where pronamespace='operation_automation_private'::regnamespace and proname in ('delegated_candidates_page','record_delegated_page','guard_page_turn','guard_page_position')")
check('every fair turn has confirmed delegated acquisition and frozen plan','select not exists(select 1 from operation_automation_page_turns t left join operation_automation_cycle_plans p using(org_id,cycle_id) left join operation_automation_delegated_cycles d using(org_id,cycle_id) where p.cycle_id is null or d.cycle_id is null)')
check('no reports or dispatch',"select (select count(*) from operation_automation_jobs)=1 and (select count(*) from operation_automation_executions)=0 and not exists(select 1 from operation_automation_schedules where dispatched_job_id is not null)")
report={'stage':'7L-E','postgres':good('show server_version'),'network':'none','passed':len(checks),'failed':0,'checks':checks,'synthetic_local_aging':True,'real_concurrent_sessions':True,'remote_applied':False,'periodic_trigger_installed':False}
(out/'GEOFIELD_AUTOMATION_STAGE7LE_SELECTION_FIXTURES.json').write_text(good('select jsonb_agg(selection) from operation_automation_cycle_plans'),encoding='utf-8')
(out/'GEOFIELD_AUTOMATION_STAGE7LE_SQL_TESTS.json').write_text(json.dumps(report,indent=2),encoding='utf-8')
print(json.dumps({'passed':len(checks),'failed':0}))
