from pathlib import Path
import sys,json,time,uuid
folder=Path(__file__).resolve().parent
# Reuse the exact isolated 7J-A bootstrap, stopping before its test fixtures.
base=folder.parent/'automation-stage7ja/local-test.py'
ns={'__file__':str(base),'__name__':'bootstrap'}
exec(compile(base.read_text(encoding='utf-8').split('checks=[')[0],str(base),'exec'),ns)
good,sql,org,owner,admin,tracker,other,job,prefix=[ns[k] for k in ['good','sql','org','owner','admin','tracker','other','job','prefix']]
out=Path(sys.argv[1]);out.mkdir(parents=True,exist_ok=True)
checks=[]
def check(name,q,code=None):
 p=sql(q);ok=p.returncode!=0 and code in p.stderr if code else p.returncode==0 and p.stdout.strip()=='t'
 checks.append({'name':name,'passed':ok})
 if not ok:raise AssertionError(name+' '+p.stderr+' '+p.stdout)
prior=good("select md5(string_agg(pg_get_functiondef(oid),'' order by oid)) from pg_proc where pronamespace='operation_automation_private'::regnamespace")
migration=(folder/'proposed.sql').read_text(encoding='utf-8');rollback=(folder/'rollback.sql').read_text(encoding='utf-8')
good(migration)
for name,local,zone,expected in [
 ('NY spring gap','2027-03-14 02:30','America/New_York',None),
 ('NY repeated earlier','2027-11-07 01:30','America/New_York','2027-11-07 05:30:00+00'),
 ('Lord Howe 30-minute gap','2027-10-03 02:15','Australia/Lord_Howe',None),
 ('Lord Howe repeated earlier','2027-04-04 01:45','Australia/Lord_Howe','2027-04-03 14:45:00+00'),
 ('Apia skipped date','2011-12-30 12:00','Pacific/Apia',None),
 ('Kathmandu quarter hour','2027-01-01 08:30','Asia/Kathmandu','2027-01-01 02:45:00+00'),
 ('Chatham repeated earlier','2027-04-04 03:15','Pacific/Chatham','2027eins-04-03 13:30:00+00'),
 ('Guayaquil midnight','2027-01-01 00:00','America/Guayaquil','2027-01-01 05:00:00+00'),
 ('UTC leap date','2028-02-29 23:59:59','UTC','2028-02-29 23:59:59+00')]:
 expected=expected.replace('2027eins','2027') if expected else None
 q=f"operation_automation_private.recurrence_local_instant('{local}','{zone}')"
 check(name,'select '+q+(' is null' if expected is None else f"='{expected}'::timestamptz"))
def create():
 return good(prefix+f"insert into operation_automation_recurrences(org_id,operation_id,created_by,last_actor_id,template_job_id,cadence,time_zone,local_time,starts_on,ends_on,window_minutes,dst_policy,missed_policy,status,version) values('{org}','{uuid.uuid4()}','{owner}','{owner}','{job}','daily','UTC','08:30',current_date+1,current_date+31,60,'skip_gap_once_earlier','skip','paused',1) returning id")
rid=create();second=create()
read=f"public.read_operation_automation_recurrences('{org}','{owner}')"
detail=f"public.read_operation_automation_recurrences('{org}','{owner}','{rid}')"
projection=f"public.resolve_operation_automation_recurrence('{org}','{owner}','{rid}',(current_date+1)::timestamp at time zone 'UTC',7,3)"
check('read only transaction works',f"begin read only;{prefix}select ({read}->>'read_only')::boolean and jsonb_array_length({read}->'items')=2;rollback")
check('version strings and snapshot',prefix+f"select {detail}#>>'{{item,version}}'='1' and {detail}#>>'{{events,0,snapshot,version}}'='1'")
page=f"public.read_operation_automation_recurrences('{org}','{owner}',null,null,1)"
check('list truncation explicit',prefix+f"select jsonb_array_length({page}->'items')=1 and ({page}->>'has_more')::boolean and {page}->>'next_after' is not null")
check('cursor stable and no duplicates',prefix+f"select public.read_operation_automation_recurrences('{org}','{owner}',null,({page}->>'next_after')::uuid,1)#>>'{{items,0,id}}' <> {page}#>>'{{items,0,id}}'")
check('future cursor empty',prefix+f"select public.read_operation_automation_recurrences('{org}','{owner}',null,'ffffffff-ffff-ffff-ffff-ffffffffffff',1)->'items'='[]'::jsonb")
check('projection bounds count and truncation',prefix+f"select ({projection}->>'count')::int=7 and ({projection}->>'has_more')::boolean and jsonb_array_length({projection}->'slots')=3 and not ({projection}->>'rule_authorized_and_current')::boolean")
check('same input slots deterministic',prefix+f"select {projection}->'slots'={projection}->'slots'")
check('daily inclusion exact instant',prefix+f"select (public.resolve_operation_automation_recurrence('{org}','{owner}','{rid}',((current_date+1)+time '08:30') at time zone 'UTC',1,10)#>>'{{slots,0,local_date}}')=(current_date+1)::text")
check('missed earlier occurrence omitted',prefix+f"select (public.resolve_operation_automation_recurrence('{org}','{owner}','{rid}',((current_date+1)+time '08:30:01') at time zone 'UTC',1,10)#>>'{{slots,0,local_date}}')=(current_date+2)::text")
check('empty range',prefix+f"select (public.resolve_operation_automation_recurrence('{org}','{owner}','{rid}',(current_date+40)::timestamp at time zone 'UTC',1,10)->>'count')::int=0")
# Synthetic historical calendar fixture only in this disposable database.
good(f"alter table operation_automation_recurrences disable trigger user; update operation_automation_recurrences set cadence='weekly',iso_weekday=7,time_zone='America/New_York',local_time='01:30',starts_on='2027-11-01',ends_on='2027-11-07' where id='{second}';alter table operation_automation_recurrences enable trigger user;")
weekly=f"public.resolve_operation_automation_recurrence('{org}','{owner}','{second}','2027-11-01T00:00:00Z',7,10)"
check('weekly inclusive end and earlier repeated slot',prefix+f"select ({weekly}->>'count')::int=1 and {weekly}#>>'{{slots,0,due_at}}'='2027-11-07T05:30:00.000000Z'")
check('elapsed window exact across DST',prefix+f"select ({weekly}#>>'{{slots,0,expires_at}}')::timestamptz=({weekly}#>>'{{slots,0,due_at}}')::timestamptz+interval '60 minutes'")
for name,args in [('zero days','0,3'),('eight days','8,3'),('zero limit','1,0'),('eleven limit','1,11'),('null days','null,3')]:
 check(name,prefix+f"select public.resolve_operation_automation_recurrence('{org}','{owner}','{rid}',clock_timestamp(),{args})",'22023')
for name,args in [('zero list limit',f"'{org}','{owner}',null,null,0"),('large list limit',f"'{org}','{owner}',null,null,26"),('detail cursor',f"'{org}','{owner}','{rid}','{rid}',1")]:
 check(name,prefix+f"select public.read_operation_automation_recurrences({args})",'22023')
check('unknown rule',prefix+f"select public.read_operation_automation_recurrences('{org}','{owner}','{uuid.uuid4()}')",'P0002')
for fn in [f"public.read_operation_automation_recurrences('{org}','{tracker}')",f"public.resolve_operation_automation_recurrence('{org}','{tracker}','{rid}',clock_timestamp(),1,3)"]:
 check('tracker denied '+fn,prefix+'select '+fn,'42501')
check('foreign org denied',prefix+f"select public.read_operation_automation_recurrences('{other}','{owner}')",'42501')
check('no JWT denied','select '+read,'42501')
check('revoked manager denied',f"begin;update memberships set revoked_at=clock_timestamp() where user_id='{owner}';"+prefix+'select '+read,'42501')
check('suspended org denied',"begin;update organizations set suspended=true;"+prefix+'select '+read,'42501')
good(prefix+f"update operation_automation_recurrences set status='active',version=2 where id='{rid}'")
check('active current flag',prefix+f"select ({projection}->>'rule_authorized_and_current')::boolean")
check('revoked creator flagged but admin may read',f"begin;update memberships set revoked_at=clock_timestamp() where user_id='{owner}';"+prefix+f"select not (public.resolve_operation_automation_recurrence('{org}','{admin}','{rid}',clock_timestamp(),1,3)->>'rule_authorized_and_current')::boolean")
check('stale source flagged',"begin;update work_orders set version=2;"+prefix+f"select not ({projection}#>>'{{item,source_versions_current}}')::boolean")
for role in ['anon','authenticated']:
 check(role+' list denied',f'set role {role};'+prefix+'select '+read,'42501')
 check(role+' resolve denied',f'set role {role};'+prefix+'select '+projection,'42501')
check('service role read without direct table privilege','begin read only;set local role service_role;'+prefix+'select ('+read+"->>'read_only')::boolean;rollback")
check('helpers unexposed',"select count(*)=3 and bool_and(not prosecdef and not has_function_privilege('service_role',oid,'EXECUTE') and not has_function_privilege('anon',oid,'EXECUTE') and not has_function_privilege('authenticated',oid,'EXECUTE')) from pg_proc where pronamespace='operation_automation_private'::regnamespace and proname in ('require_recurrence_reader','recurrence_document','recurrence_local_instant')")
check('RPC stable bounded',"select count(*)=2 and bool_and(provolatile='s' and prosecdef and proconfig @> array['statement_timeout=15s','search_path='||chr(34)||chr(34)]) from pg_proc where proname in ('read_operation_automation_recurrences','resolve_operation_automation_recurrence')")
data_hash=good("select md5(string_agg(to_jsonb(r)::text,'' order by id)) from operation_automation_recurrences r")
good(rollback)
assert data_hash==good("select md5(string_agg(to_jsonb(r)::text,'' order by id)) from operation_automation_recurrences r")
assert prior==good("select md5(string_agg(pg_get_functiondef(oid),'' order by oid)) from pg_proc where pronamespace='operation_automation_private'::regnamespace")
checks.append({'name':'rollback preserves definitions history and existing functions','passed':True})
good(migration)
check('no generated schedules or jobs',"select (select count(*) from operation_automation_schedules)=0 and (select count(*) from operation_automation_jobs)=1")
started=time.monotonic();good(prefix+'select '+projection);elapsed=time.monotonic()-started
result={'postgres':good('show server_version'),'network':'none','passed':len(checks),'failed':0,'checks':checks,'no_remote_changes':True,'seven_day_projection_seconds_including_docker':round(elapsed,3),'historical_fixture_trigger_bypass_local_only':True}
(out/'GEOFIELD_AUTOMATION_STAGE7JB_SQL_TESTS.json').write_text(json.dumps(result,indent=2),encoding='utf-8')
print(json.dumps({'passed':len(checks),'failed':0}))
