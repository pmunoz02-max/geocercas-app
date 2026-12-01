from pathlib import Path
import sys,json,uuid,concurrent.futures,datetime,time
folder=Path(__file__).resolve().parent;base=folder.parent/'automation-stage7ja/local-test.py'
ns={'__file__':str(base),'__name__':'bootstrap'}
exec(compile(base.read_text(encoding='utf-8').split('checks=[')[0],str(base),'exec'),ns)
good,sql,org,owner,admin,tracker,other,job,prefix,repo=[ns[k] for k in ['good','sql','org','owner','admin','tracker','other','job','prefix','repo']]
out=Path(sys.argv[1]);out.mkdir(parents=True,exist_ok=True);checks=[]
for name in ['20261201144105_automation_stage7ib_preview.sql','20261201164139_automation_stage7jb_preview.sql','20261201171027_automation_stage7jea_preview.sql']:
 path=repo/'supabase/migrations'/name
 good(path.read_text(encoding='utf-8'))
def check(name,q,code=None):
 p=sql(q);ok=p.returncode!=0 and code in p.stderr if code else p.returncode==0 and p.stdout.strip()=='t'
 checks.append({'name':name,'passed':ok})
 if not ok:raise AssertionError(name+' '+p.stderr+' '+p.stdout)
def literal(c):return "'"+json.dumps(c).replace("'","''")+"'::jsonb"
def write(c,op=None,actor=owner,o=org):return prefix+f"select public.materialize_operation_automation_occurrence('{o}','{actor}','{op or uuid.uuid4()}',{literal(c)})"
def transition(r,action,v):return prefix+f"select public.write_operation_automation_recurrence('{org}','{owner}','{uuid.uuid4()}',{literal({'action':action,'recurrence_id':r,'expected_version':str(v)})})"
start=good('select (current_date)::text');end=good('select (current_date+31)::text')
def create(zone='UTC',hour='08:30:00',cadence='daily',weekday=None):
 c={'action':'create','template_job_id':job,'cadence':cadence,'iso_weekday':weekday,'time_zone':zone,'local_time':hour,'starts_on':start,'ends_on':end,'window_minutes':60,'dst_policy':'skip_gap_once_earlier','missed_policy':'skip'}
 r=json.loads(good(prefix+f"select public.write_operation_automation_recurrence('{org}','{owner}','{uuid.uuid4()}',{literal(c)})"))['recurrence']['id']
 good(transition(r,'activate',1));return r
def command(r,days=1,v='2',date=None):
 d=date or good(f'select (current_date+{days})::text')
 due=good(f"select to_char(operation_automation_private.recurrence_local_instant('{d}'::date+local_time,time_zone) at time zone 'UTC','YYYY-MM-DD\"T\"HH24:MI:SS.US\"Z\"') from operation_automation_recurrences where id='{r}'")
 return {'action':'materialize','recurrence_id':r,'expected_version':v,'local_date':d,'expected_due_at':due}
prior=good("select md5(string_agg(pg_get_functiondef(oid),'' order by oid)) from pg_proc where pronamespace in ('public'::regnamespace,'operation_automation_private'::regnamespace)")
migration=(folder/'proposed.sql').read_text(encoding='utf-8');rollback=(folder/'rollback-empty.sql').read_text(encoding='utf-8')
good(migration);good(rollback);good(migration);checks.append({'name':'compile empty rollback reapply','passed':True})
r=create();c=command(r);op=str(uuid.uuid4());receipt=json.loads(good(write(c,op)))
oid=receipt['occurrence']['id'];sid=receipt['occurrence']['schedule_id']
assert receipt==json.loads(good(write(c,op)));checks.append({'name':'same UUID actor command identical receipt','passed':True})
check('one occurrence schedule audit receipt',"select (select count(*) from operation_automation_occurrences)=1 and (select count(*) from operation_automation_schedules)=1 and (select count(*) from operation_automation_schedule_events)=1 and (select count(*) from operation_automation_schedule_operations)=1")
check('pending schedule exact source window',f"select s.status='pending' and s.version=1 and s.template_job_id='{job}' and s.operation_id=o.id and s.due_at=o.due_at and s.expires_at=o.expires_at and o.recurrence_snapshot=e.snapshot and o.recurrence_version=2 from operation_automation_occurrences o join operation_automation_schedules s on s.id=o.schedule_id join operation_automation_recurrence_events e on e.recurrence_id=o.recurrence_id and e.version=o.recurrence_version where o.id='{oid}'")
check('different UUID same local date conflicts',write(c),'PT409')
check('changed actor operation conflict',write(c,op,admin),'PT409')
check('changed command operation conflict',write(command(r,2),op),'PT409')
check('tracker denied',write(c,actor=tracker),'42501')
check('foreign org denied',write(c,o=other),'42501')
check('no service JWT',write(c).replace(prefix,''),'42501')
check('revoked replay denied',f"begin;update memberships set revoked_at=clock_timestamp() where user_id='{owner}';"+write(c,op),'42501')
check('suspended denied',"begin;update organizations set suspended=true;"+write(c,op),'42501')
check('stale source fresh date denied',"begin;update work_orders set version=2;"+write(command(r,2)),'40001')
check('historical receipt remains replayable stale source',"begin;update work_orders set version=2;"+write(c,op)+f"->>'operation_id'='{op}'")
check('creator revoked fresh admin denied',f"begin;update memberships set revoked_at=clock_timestamp() where user_id='{owner}';"+write(command(r,2),actor=admin),'42501')
check('stale rule version',write({**command(r,2),'expected_version':'1'}),'PT409')
check('changed projected instant',write({**command(r,2),'expected_due_at':command(r,3)['expected_due_at']}),'PT409')
check('outside rule date',write(command(r,40)),'22023')
check('beyond seven day horizon',write(command(r,8)),'PT409')
check('past slot no catchup',write(command(r,-1)),'22023')
for name,bad in [('extra actor',{**c,'actor':owner}),('missing date',{k:v for k,v in c.items() if k!='local_date'}),('numeric version',{**c,'expected_version':2}),('overflow',{**c,'expected_version':'9223372036854775808'}),('zero version',{**c,'expected_version':'0'}),('unknown action',{**c,'action':'dispatch'}),('bad uuid',{**c,'recurrence_id':'bad'}),('bad date',{**c,'local_date':'2026-02-30'}),('date free text',{**c,'local_date':'tomorrow'}),('due no zone',{**c,'expected_due_at':'2026-12-02T08:30:00'}),('due too precise',{**c,'expected_due_at':'2026-12-02T08:30:00.1234567Z'}),('date mismatch',{**c,'local_date':'2001-01-01'})]:
 check('command '+name,write(bad),'22023')
check('null op',prefix+f"select public.materialize_operation_automation_occurrence('{org}','{owner}',null,{literal(c)})",'22023')
good(transition(r,'pause',2))
check('paused fresh materialization rejected',write(command(r,2,v='3')),'PT409')
assert receipt==json.loads(good(write(c,op)));checks.append({'name':'old successful replay after pause','passed':True})
good(transition(r,'activate',3))
check('same local date unique across versions',write(command(r,1,v='4')),'PT409')
read=prefix+f"select public.read_operation_automation_occurrence_operation('{org}','{owner}','{op}')"
check('receipt read in read only transaction',f"begin read only;set local role service_role;{read}->>'operation_id'='{op}';rollback")
check('other actor receipt denied',read.replace(owner,admin),'42501')
check('unknown receipt denied',read.replace(op,str(uuid.uuid4())),'P0002')
# Cancellation is an independent supervised action; historical materialization cannot recreate it.
good(prefix+f"select public.write_operation_automation_schedule('{org}','{owner}','{uuid.uuid4()}',{literal({'action':'cancel','schedule_id':sid,'expected_version':'1'})})")
assert receipt==json.loads(good(write(c,op)));checks.append({'name':'replay after schedule cancellation same historical pending snapshot','passed':True})
check('cancelled schedule not recreated',f"select status='cancelled' and version=2 and (select count(*) from operation_automation_occurrences where schedule_id=s.id)=1 from operation_automation_schedules s where id='{sid}'")
# Two real concurrent sessions with identical operation -> one schedule, identical receipt.
race=command(r,2,v='4');raceop=str(uuid.uuid4());before=int(good('select count(*) from operation_automation_schedules'))
with concurrent.futures.ThreadPoolExecutor(2) as pool:results=list(pool.map(sql,[write(race,raceop),write(race,raceop)]))
assert all(p.returncode==0 for p in results) and json.loads(results[0].stdout)==json.loads(results[1].stdout)
assert int(good('select count(*) from operation_automation_schedules'))==before+1
checks.append({'name':'two-session identical operation exactly one schedule','passed':True})
race=command(r,3,v='4');before=int(good('select count(*) from operation_automation_schedules'))
with concurrent.futures.ThreadPoolExecutor(2) as pool:results=list(pool.map(sql,[write(race),write(race)]))
assert sum(p.returncode==0 for p in results)==1 and sum('PT409' in p.stderr for p in results)==1
assert int(good('select count(*) from operation_automation_schedules'))==before+1
checks.append({'name':'two-session different operation same date exactly one winner','passed':True})
# Simulated ledger failure in local disposable DB must roll back schedule, event and journal.
before=good("select (select count(*) from operation_automation_schedules)||':'||(select count(*) from operation_automation_schedule_events)||':'||(select count(*) from operation_automation_schedule_operations)||':'||(select count(*) from operation_automation_occurrences)")
good("create function public.test_reject_occurrence() returns trigger language plpgsql as $$begin raise exception 'local synthetic failure' using errcode='55000';end$$;create trigger z_test_reject before insert on operation_automation_occurrences for each row execute function public.test_reject_occurrence();")
check('ledger failure rejected',write(command(r,4,v='4')),'55000')
good('drop trigger z_test_reject on operation_automation_occurrences;drop function public.test_reject_occurrence()')
assert before==good("select (select count(*) from operation_automation_schedules)||':'||(select count(*) from operation_automation_schedule_events)||':'||(select count(*) from operation_automation_schedule_operations)||':'||(select count(*) from operation_automation_occurrences)")
checks.append({'name':'ledger failure rolls back schedule event receipt atomically','passed':True})
# Existing schedule quota remains authoritative. Exception block verifies no partial rows.
quota=command(r,4,v='4')
check('pending quota enforced atomically',prefix+f"""begin;
insert into operation_automation_schedules(org_id,operation_id,scheduled_by,last_actor_id,template_job_id,due_at,expires_at,status,version)
select '{org}',gen_random_uuid(),'{owner}','{owner}','{job}',clock_timestamp()+interval '2 days',clock_timestamp()+interval '2 days 1 hour','pending',1
from generate_series(1,100-(select count(*) from operation_automation_schedules where status='pending'));
do $$declare before_count int;begin
 select count(*) into before_count from operation_automation_occurrences;
 begin perform public.materialize_operation_automation_occurrence('{org}','{owner}','{uuid.uuid4()}',{literal(quota)});raise exception 'quota not enforced';exception when sqlstate '54000' then null;end;
 if (select count(*) from operation_automation_occurrences)<>before_count or (select count(*) from operation_automation_schedules where status='pending')<>100 then raise exception 'partial quota write';end if;
end$$;select true;rollback;""")
# Hold the actual rule row through a pause; a concurrent materialization must re-read it.
race=command(r,4,v='4')
pause_sql='begin;'+transition(r,'pause',4)+";select pg_sleep(2) /* 7jfa_pause_race */;commit;"
with concurrent.futures.ThreadPoolExecutor(2) as pool:
 pending=pool.submit(sql,pause_sql)
 observed=False
 for _ in range(30):
  if good("select exists(select 1 from pg_stat_activity where pid<>pg_backend_pid() and query like '%7jfa_pause_race%' and wait_event='PgSleep')")=='t':observed=True;break
  time.sleep(.03)
 assert observed,'pause lock was not observed'
 contender=sql(write(race));winner=pending.result()
 assert winner.returncode==0 and contender.returncode!=0 and 'PT409' in contender.stderr
checks.append({'name':'two-session pause wins and materialization revalidates locked version','passed':True})
good(transition(r,'activate',5))
weekly=create(cadence='weekly',weekday=int(good('select extract(isodow from current_date+1)::int')))
good(write(command(weekly)));checks.append({'name':'weekly matching ISO day materializes','passed':True})
check('weekly wrong ISO day rejected',write(command(weekly,2)),'22023')
kathmandu=create(zone='Asia/Kathmandu');good(write(command(kathmandu)));checks.append({'name':'quarter hour timezone materializes exact UTC','passed':True})
# The local resolver is unchanged; explicitly verify DST edge resolution used by materialization.
for name,wall,zone,expected in [('spring gap','2027-03-14 02:30','America/New_York',None),('fall earlier once','2027-11-07 01:30','America/New_York','2027-11-07 05:30:00+00'),('30 minute gap','2027-10-03 02:15','Australia/Lord_Howe',None),('skipped date','2011-12-30 12:00','Pacific/Apia',None)]:
 check(name,f"select operation_automation_private.recurrence_local_instant('{wall}','{zone}')"+(' is null' if expected is None else f"='{expected}'::timestamptz"))
for role in ['anon','authenticated','service_role']:
 for cmd in ['select * from operation_automation_occurrences','insert into operation_automation_occurrences default values','update operation_automation_occurrences set receipt=receipt','delete from operation_automation_occurrences','truncate operation_automation_occurrences']:
  check(role+' direct '+cmd,'set role '+role+';'+cmd,'42501')
for role in ['anon','authenticated']:
 check(role+' materialize RPC','set role '+role+';'+write(c),'42501')
 check(role+' receipt RPC','set role '+role+';'+read,'42501')
for cmd in ['update operation_automation_occurrences set receipt=receipt','delete from operation_automation_occurrences','truncate operation_automation_occurrences']:
 check('immutable ledger '+cmd,cmd,'42501')
check('forged receipt blocked',prefix+"insert into operation_automation_occurrences select id,org_id,gen_random_uuid(),actor_id,recurrence_id,recurrence_version,local_date,due_at,expires_at,schedule_id,recorded_at,command,command_sha256,recurrence_snapshot,schedule_receipt,'{}'::jsonb from operation_automation_occurrences where recurrence_id='"+kathmandu+"'",'55000')
check('rollback preserves nonempty ledger',rollback,'55000')
check('RLS without client policies',"select relrowsecurity and not exists(select 1 from pg_policy where polrelid=pg_class.oid) from pg_class where oid='operation_automation_occurrences'::regclass")
check('helpers private invoker',"select count(*)=3 and bool_and(not prosecdef and not has_function_privilege('anon',oid,'EXECUTE') and not has_function_privilege('authenticated',oid,'EXECUTE') and not has_function_privilege('service_role',oid,'EXECUTE')) from pg_proc where pronamespace='operation_automation_private'::regnamespace and proname in ('occurrence_command','occurrence_receipt','guard_occurrence')")
assert prior==good("select md5(string_agg(pg_get_functiondef(oid),'' order by oid)) from pg_proc where pronamespace in ('public'::regnamespace,'operation_automation_private'::regnamespace) and proname not in ('occurrence_command','occurrence_receipt','guard_occurrence','materialize_operation_automation_occurrence','read_operation_automation_occurrence_operation')")
checks.append({'name':'all existing functions unchanged','passed':True})
check('no jobs or executions generated',"select (select count(*) from operation_automation_jobs)=1 and (select count(*) from operation_automation_executions)=0")
(out/'GEOFIELD_AUTOMATION_STAGE7JFA_SQL_TESTS.json').write_text(json.dumps({'postgres':good('show server_version'),'network':'none','passed':len(checks),'failed':0,'checks':checks,'synthetic_local_dependencies':True,'forced_ledger_failure_local_only':True},indent=2),encoding='utf-8')
print(json.dumps({'passed':len(checks),'failed':0}))
