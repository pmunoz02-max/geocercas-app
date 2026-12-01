from pathlib import Path
import sys,json,time,uuid
folder=Path(__file__).resolve().parent
base=folder.parent/'automation-stage7jfa/local-test.py'
ns={'__file__':str(base),'__name__':'bootstrap'}
exec(compile(base.read_text(encoding='utf-8').split('prior=good(')[0],str(base),'exec'),ns)
good,sql,org,owner,admin,tracker,other,job,prefix,repo,create,command,literal,write,transition=[ns[k] for k in ['good','sql','org','owner','admin','tracker','other','job','prefix','repo','create','command','literal','write','transition']]
out=Path(sys.argv[1]);out.mkdir(parents=True,exist_ok=True);checks=[];timings=[]
good((repo/'supabase/migrations/20261201175152_automation_stage7jfa_preview.sql').read_text(encoding='utf-8'))
prior=good("select md5(string_agg(pg_get_functiondef(oid),'' order by oid)) from pg_proc where pronamespace in ('public'::regnamespace,'operation_automation_private'::regnamespace)")
migration=(folder/'proposed.sql').read_text(encoding='utf-8');rollback=(folder/'rollback.sql').read_text(encoding='utf-8')
good(migration);good(rollback);good(migration)
checks.append({'name':'compile rollback reapply','passed':True})
def check(name,q,code=None):
 p=sql(q);ok=p.returncode!=0 and code in p.stderr if code else p.returncode==0 and p.stdout.strip()=='t'
 checks.append({'name':name,'passed':ok})
 if not ok:raise AssertionError(name+' '+p.stderr+' '+p.stdout)
def expect(name,ok):
 checks.append({'name':name,'passed':bool(ok)})
 if not ok:raise AssertionError(name)
def read(actor=owner,o=org,cursor=None,limit=5):
 return prefix+"set statement_timeout='15s';"+f"select public.read_operation_automation_occurrence_candidates('{o}','{actor}',"+(literal(cursor) if cursor is not None else 'null')+','+str(limit)+')'
def page(origin,after=None,limit=5):
 return prefix+f"select operation_automation_private.occurrence_candidates_page('{org}','{owner}','{origin}',"+(f"'{after}'" if after else 'null')+f',{limit})'
empty=json.loads(good(read()))
expect('empty selection terminal explicit flags',empty['items']==[] and empty['rules']==[] and not empty['has_more'] and empty['next_cursor'] is None and empty['selection_only'] if 'selection_only' in empty else False)
# Real writer fixtures, clocks unchanged. Five distinct zones and deterministic ordering.
ns['start']=good('select (current_date+1)::text')
rules=[create(zone=z) for z in ['UTC','America/New_York','Australia/Lord_Howe','Pacific/Chatham','Pacific/Apia']]
started=time.monotonic();first=json.loads(good(read()));elapsed=time.monotonic()-started;timings.append({'name':'five daily rules five zones','seconds':round(elapsed,3)})
expect('five rules below15s including docker overhead',elapsed<15)
expect('rules sorted by UUID and version textual', [r['id'] for r in first['rules']]==sorted(rules) and all(r['version']=='2' for r in first['rules']))
expect('one day fixed range',good(f"select '{first['until']}'::timestamptz-'{first['from']}'::timestamptz=interval '24 hours'")=='t')
expect('items sorted inside page',first['items']==sorted(first['items'],key=lambda x:(x['due_at'],x['recurrence_id'],x['local_date'])))
expect('eligible candidates closed metadata',all(x['org_id']==org and x['creator_active'] and x['source_versions_current'] and x['template_job_id']==job and len(x['request_sha256'])==64 for x in first['items']))
a=json.loads(good(read(limit=2)));b=json.loads(good(read(cursor=a['next_cursor'],limit=2)));c=json.loads(good(read(cursor=b['next_cursor'],limit=2)))
expect('pagination all rules no duplicates stable origin', [r['id'] for p in [a,b,c] for r in p['rules']]==sorted(rules) and a['from']==b['from']==c['from'] and c['next_cursor'] is None and not c['has_more'])
for key,value in [('org_id',other),('user_id',admin),('limit',3),('from','2099-01-01T00:00:00.000000Z'),('after_id','bad')]:
 check('cursor rejects altered '+key,read(cursor={**a['next_cursor'],key:value},limit=2),'22023')
for name,bad in [('extra',{**a['next_cursor'],'extra':1}),('missing',{k:v for k,v in a['next_cursor'].items() if k!='org_id'}),('array',[]),('null field',{**a['next_cursor'],'from':None}),('numeric UUID',{**a['next_cursor'],'after_id':1}),('bad date',{**a['next_cursor'],'from':'2026-02-30T00:00:00.000000Z'}),('stale',{**a['next_cursor'],'from':'2000-01-02T00:00:00.000000Z'})]:
 check('cursor '+name,read(cursor=bad,limit=2),'22023')
for limit in [0,6,'null']:
 check('limit '+str(limit),read(limit=limit),'22023')
for actor,o in [(tracker,org),(owner,other),(str(uuid.uuid4()),org),(owner,str(uuid.uuid4()))]:
 check('unauthorized scope '+actor+o,read(actor=actor,o=o),'42501')
check('no service JWT',read().replace(prefix,''),'42501')
check('revoked owner denied',f"begin;update memberships set revoked_at=now() where user_id='{owner}';"+read(),'42501')
check('cursor never bypasses revoked actor',f"begin;update memberships set revoked_at=now() where user_id='{owner}';"+read(cursor=a['next_cursor'],limit=2),'42501')
check('inactive org denied','begin;update organizations set active=false;'+read(),'42501')
check('inactive org_members denied',f"begin;update org_members set is_active=false where user_id='{owner}';"+read(),'42501')
check('suspended org denied','begin;update organizations set suspended=true;'+read(),'42501')
check('creator revoked admin sees blocked rules',f"begin;update memberships set revoked_at=now() where user_id='{owner}';"+read(actor=admin)+"->'items'='[]'::jsonb;rollback")
check('stale sources retained as blocked rules','begin;update work_orders set version=2;'+read()+"->'items'='[]'::jsonb;rollback")
blocked=json.loads(good('begin;update work_orders set version=2;'+read()+ ';rollback'))
expect('blocked metadata explicit not executable',len(blocked['rules'])==5 and all(not x['eligible'] and not x['source_versions_current'] and x['resolved_count'] is None for x in blocked['rules']))
check('service_role READ ONLY no table grants','begin read only;set local role service_role;'+read()+"->>'execution_enabled'='false';rollback")
for role in ['anon','authenticated']:
 check(role+' public RPC denied',f'set role {role};'+read(),'42501')
for role in ['anon','authenticated','service_role']:
 check(role+' helper denied',f'set role {role};'+page(first['from']),'42501')
check('RPC stable definer least grants',"select provolatile='s' and prosecdef and proconfig @> array['statement_timeout=15s','search_path='||chr(34)||chr(34)] and has_function_privilege('service_role',oid,'EXECUTE') and not has_function_privilege('anon',oid,'EXECUTE') and not has_function_privilege('authenticated',oid,'EXECUTE') from pg_proc where oid='public.read_operation_automation_occurrence_candidates(uuid,uuid,jsonb,integer)'::regprocedure")
check('helper stable invoker no service grant',"select provolatile='s' and not prosecdef and not has_function_privilege('service_role',oid,'EXECUTE') from pg_proc where oid='operation_automation_private.occurrence_candidates_page(uuid,uuid,timestamptz,uuid,integer)'::regprocedure")
# Historical/time-bound fixtures only in disposable local database. Use existing exact resolver.
def fixture(r,zone,hour,start,end,cadence='daily',weekday='null'):
 good(f"alter table operation_automation_recurrences disable trigger user;update operation_automation_recurrences set time_zone='{zone}',local_time='{hour}',starts_on='{start}',ends_on='{end}',cadence='{cadence}',iso_weekday={weekday} where id='{r}';alter table operation_automation_recurrences enable trigger user;")
for r in rules:good(transition(r,'pause',2))
r=rules[0];good(transition(r,'activate',3))
for name,zone,hour,start,origin,expected in [
 ('NY gap','America/New_York','02:30','2027-03-14','2027-03-14T00:00:00Z',None),
 ('NY repeated first','America/New_York','01:30','2027-11-07','2027-11-07T00:00:00Z','2027-11-07T05:30:00.000000Z'),
 ('Lord Howe gap','Australia/Lord_Howe','02:15','2027-10-03','2027-10-02T12:00:00Z',None),
 ('Lord Howe repeated first','Australia/Lord_Howe','01:45','2027-04-04','2027-04-03T12:00:00Z','2027-04-03T14:45:00.000000Z'),
 ('Chatham offset','Pacific/Chatham','08:30','2027-01-01','2026-12-31T12:00:00Z','2026-12-31T18:45:00.000000Z'),
 ('Apia skipped date','Pacific/Apia','12:00','2011-12-30','2011-12-30T00:00:00Z',None)]:
 fixture(r,zone,hour,start,start)
 v=json.loads(good(page(origin)));p=json.loads(good(prefix+f"select public.resolve_operation_automation_recurrence('{org}','{owner}','{r}','{origin}',1,10)"))
 expect(name+' exact existing resolver', [x['due_at'] for x in v['items']]==[x['due_at'] for x in p['slots']] and ([x['due_at'] for x in v['items']]==([expected] if expected else [])))
fixture(r,'UTC','08:30','2027-01-01','2027-01-02')
exact=json.loads(good(page('2027-01-01T08:30:00Z')))
expect('half open range start included end excluded',len(exact['items'])==1 and exact['items'][0]['local_date']=='2027-01-01')
after=json.loads(good(page('2027-01-01T08:30:01Z')))
expect('missed slot not caught up',len(after['items'])==1 and after['items'][0]['local_date']=='2027-01-02')
fixture(r,'America/New_York','08:30','2027-03-13','2027-03-14')
short_day=json.loads(good(page('2027-03-13T13:30:00Z')))
expect('23h local day can yield two candidates in24h',len(short_day['items'])==2 and short_day['items'][1]['due_at']=='2027-03-14T12:30:00.000000Z')
fixture(r,'UTC','08:30','2027-01-01','2027-01-31','weekly','7')
weekly=json.loads(good(page('2027-01-03T00:00:00Z')))
expect('weekly selected on ISO weekday',len(weekly['items'])==1 and weekly['items'][0]['local_date']=='2027-01-03')
expect('weekly nonmatching day empty',json.loads(good(page('2027-01-04T00:00:00Z')))['items']==[])
# Put local rules back into valid future interval, materialize using real writer then cancel.
fixture(r,'UTC','08:30',ns['start'],ns['end'])
receipt=json.loads(good(write(command(r,1,v='4'))));sid=receipt['occurrence']['schedule_id'];d=receipt['occurrence']['local_date']
origin=d+'T00:00:00Z'
v=json.loads(good(page(origin)))
expect('materialized date excluded',v['items']==[] and v['rules'][0]['already_materialized_count']==1)
good(prefix+f"select public.write_operation_automation_schedule('{org}','{owner}','{uuid.uuid4()}',{literal({'action':'cancel','schedule_id':sid,'expected_version':'1'})})")
good(transition(r,'pause',4));good(transition(r,'activate',5))
v=json.loads(good(page(origin)))
expect('cancelled date excluded across rule versions',v['items']==[] and v['rules'][0]['version']=='6' and v['rules'][0]['already_materialized_count']==1)
# Lowest UUID rule has no slot; page still advances to the next active rule.
for rr in rules:
 if rr!=r:good(transition(rr,'activate',3))
low=sorted(rules)[0];fixture(low,'UTC','08:30','2027-01-01','2027-01-01')
zero=json.loads(good(page('2028-01-01T00:00:00Z',limit=1)))
expect('empty candidate page still has continuation',zero['items']==[] and zero['examined_count']==1 and zero['has_more'] and zero['last_id']==low)
good(transition(low,'pause',6 if low==r else 4))
v=json.loads(good(read()));expect('paused rule excluded',low not in [x['id'] for x in v['rules']])
good(transition(low,'retire',7 if low==r else 5))
v=json.loads(good(read()));expect('retired rule excluded',low not in [x['id'] for x in v['rules']])
tables=json.loads(good("select json_agg(tablename order by tablename) from pg_tables where schemaname='public' and tablename like 'operation_automation_%'"))
# Fully covering definitions exercise the entire resolver horizon, including a DST gap.
# Synthetic edits below are rolled back in the disposable local database only.
q="begin;alter table operation_automation_recurrences disable trigger user;update operation_automation_recurrences set status='active',starts_on='2027-03-01',ends_on='2027-03-31',local_time='02:30';alter table operation_automation_recurrences enable trigger user;set statement_timeout='15s';"+page('2027-03-14T00:00:00Z')+';rollback'
started=time.monotonic();full=json.loads(good(q));elapsed=time.monotonic()-started
timings.append({'name':'five fully covering definitions across DST gap','seconds':round(elapsed,3)})
expect('full horizon five rules bounded under15s',elapsed<15 and full['examined_count']==5 and len(full['items'])<=50)
def hashes():return {t:good(f"select md5(coalesce(string_agg(to_jsonb(x)::text,'' order by to_jsonb(x)::text),'')) from {t} x") for t in tables}
before=hashes();good(read());good(read());expect('repeated reads preserve all automation table hashes',hashes()==before)
good(rollback);expect('rollback preserves all automation table hashes with history',hashes()==before)
expect('prior definitions restored byte for byte',prior==good("select md5(string_agg(pg_get_functiondef(oid),'' order by oid)) from pg_proc where pronamespace in ('public'::regnamespace,'operation_automation_private'::regnamespace)"))
good(migration);expect('reapply with existing history succeeds',hashes()==before)
result={'postgres':good('show server_version'),'network':'none','passed':len(checks),'failed':0,'checks':checks,'timings':timings,'table_hashes':before,'synthetic_minimal_dependencies':True,'historical_fixture_trigger_bypass_local_only':True,'no_remote_writes':True}
(out/'GEOFIELD_AUTOMATION_STAGE7KA_SQL_TESTS.json').write_text(json.dumps(result,indent=2),encoding='utf-8')
print(json.dumps({'passed':len(checks),'failed':0,'timings':timings}))
