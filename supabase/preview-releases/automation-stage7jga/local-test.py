from pathlib import Path
import sys,json,uuid
folder=Path(__file__).resolve().parent;base=folder.parent/'automation-stage7jfa/local-test.py'
ns={'__file__':str(base),'__name__':'bootstrap'}
exec(compile(base.read_text(encoding='utf-8').split('prior=good(')[0],str(base),'exec'),ns)
good,sql,org,owner,admin,tracker,other,job,prefix,repo,create,command,literal,write,transition=[ns[k] for k in ['good','sql','org','owner','admin','tracker','other','job','prefix','repo','create','command','literal','write','transition']]
out=Path(sys.argv[1]);out.mkdir(parents=True,exist_ok=True);checks=[]
good((repo/'supabase/migrations/20261201175152_automation_stage7jfa_preview.sql').read_text(encoding='utf-8'))
def check(name,q,code=None):
 p=sql(q);ok=p.returncode!=0 and code in p.stderr if code else p.returncode==0 and p.stdout.strip()=='t'
 checks.append({'name':name,'passed':ok})
 if not ok:raise AssertionError(name+' '+p.stderr+' '+p.stdout)
prior=good("select md5(string_agg(pg_get_functiondef(oid),'' order by oid)) from pg_proc where pronamespace in ('public'::regnamespace,'operation_automation_private'::regnamespace)")
migration=(folder/'proposed.sql').read_text(encoding='utf-8');rollback=(folder/'rollback.sql').read_text(encoding='utf-8')
good(migration);good(rollback);good(migration);checks.append({'name':'compile rollback reapply','passed':True})
def read(actor=owner,id=None,rule=None,cursor=None,limit=25,o=org):
 return prefix+f"select public.read_operation_automation_occurrences('{o}','{actor}',"+(f"'{id}'" if id else 'null')+','+(f"'{rule}'" if rule else 'null')+','+(literal(cursor) if cursor is not None else 'null')+','+str(limit)+')'
empty=json.loads(good(read()));assert empty['items']==[] and not empty['has_more'] and empty['next_cursor'] is None;checks.append({'name':'empty list closed response','passed':True})
r=create();receipts=[json.loads(good(write(command(r,n)))) for n in [1,2,3]]
first=json.loads(good(read(limit=1)));assert len(first['items'])==1 and first['has_more'] and first['next_cursor'] and first['items'][0]['local_date']==receipts[2]['occurrence']['local_date'];checks.append({'name':'newest first bounded page','passed':True})
second=json.loads(good(read(cursor=first['next_cursor'],limit=1)));third=json.loads(good(read(cursor=second['next_cursor'],limit=1)))
ids=[p['items'][0]['id'] for p in [first,second,third]];assert len(set(ids))==3 and third['has_more'] is False and third['next_cursor'] is None
assert first['history_cutoff']==second['history_cutoff']==third['history_cutoff'];checks.append({'name':'keyset pagination no duplicates stable cutoff and terminal cursor','passed':True})
fourth=json.loads(good(write(command(r,4))));old=json.loads(good(read(cursor=first['next_cursor'])));fresh=json.loads(good(read()))
assert fourth['occurrence']['id'] not in [i['id'] for i in old['items']] and len(fresh['items'])==4;checks.append({'name':'new creation excluded after old cutoff refresh sees it','passed':True})
original=receipts[0];oid=original['occurrence']['id'];sid=original['occurrence']['schedule_id']
good(prefix+f"select public.write_operation_automation_schedule('{org}','{owner}','{uuid.uuid4()}',{literal({'action':'cancel','schedule_id':sid,'expected_version':'1'})})")
good(transition(r,'pause',2))
detail=json.loads(good(read(id=oid,actor=admin)));item=detail['item'];assert item['recurrence_version']=='2' and item['current_recurrence']['status']=='paused' and item['current_recurrence']['version']=='3' and item['current_schedule']['status']=='cancelled' and item['current_schedule']['version']=='2'
checks.append({'name':'historical materialization distinct from live rule and schedule versions','passed':True})
assert detail['read_only'] and detail['execution_enabled'] is False and detail['linked_states_as_of_query'];checks.append({'name':'explicit read only query time state semantics','passed':True})
assert not any(k in item for k in ['receipt','schedule_receipt','command','recurrence_snapshot','url','token']);checks.append({'name':'history omits commands receipts files links tokens','passed':True})
assert len(json.loads(good(read(rule=r)))['items'])==4;checks.append({'name':'rule filter scopes list','passed':True})
check('cursor cannot switch rule filter',read(rule=r,cursor=first['next_cursor']),'22023')
filtered=json.loads(good(read(rule=r,limit=1)));assert filtered['next_cursor']['recurrence_id']==r;checks.append({'name':'filtered cursor binds rule','passed':True})
check('unknown rule filter',read(rule=str(uuid.uuid4())),'P0002')
check('unknown detail',read(id=str(uuid.uuid4())),'P0002')
check('detail rejects rule filter',read(id=oid,rule=r),'22023')
check('detail rejects cursor',read(id=oid,cursor=first['next_cursor']),'22023')
for limit in [0,26,'null']:
 check('invalid limit '+str(limit),read(limit=limit),'22023')
for name,cursor in [('extra',{**first['next_cursor'],'actor':owner}),('missing',{k:v for k,v in first['next_cursor'].items() if k!='before_id'}),('array',[]),('bad UUID',{**first['next_cursor'],'before_id':'bad'}),('future cutoff',{**first['next_cursor'],'history_cutoff':'2099-01-01T00:00:00.000000Z'}),('bad date',{**first['next_cursor'],'history_cutoff':'2026-02-30T00:00:00.000000Z'}),('infinite',{**first['next_cursor'],'before_at':'infinity'}),('bad order',{**first['next_cursor'],'before_at':'2099-01-01T00:00:00.000000Z'}),('wrong type',{**first['next_cursor'],'recurrence_id':1}),('wrong filter',{**first['next_cursor'],'recurrence_id':r})]:
 check('invalid cursor '+name,read(cursor=cursor),'22023')
check('tracker denied',read(actor=tracker),'42501')
check('cross org denied',read(o=other),'42501')
check('missing JWT denied',read().replace(prefix,''),'42501')
check('revoked actor denied',f"begin;update memberships set revoked_at=clock_timestamp() where user_id='{admin}';"+read(actor=admin),'42501')
check('inactive actor denied',f"begin;update org_members set is_active=false where user_id='{owner}';"+read(),'42501')
check('suspended org denied',"begin;update organizations set suspended=true;"+read(),'42501')
check('former creator does not hide org history from current admin',f"begin;update memberships set revoked_at=clock_timestamp() where user_id='{owner}';"+read(actor=admin)+"->'items' is not null")
check('stale source history remains readable',"begin;update work_orders set version=2;"+read()+"->'items' is not null")
check('other actor receipt remains private',prefix+f"select public.read_operation_automation_occurrence_operation('{org}','{admin}','{original['operation_id']}')",'42501')
check('service only reader in read only transaction',"begin read only;set local role service_role;"+read()+"->>'read_only'='true';rollback")
for role in ['anon','authenticated']:
 check(role+' RPC execute denied','set role '+role+';'+read(),'42501')
for role in ['anon','authenticated','service_role']:
 check(role+' helper execute denied',f"set role {role};select operation_automation_private.occurrence_history_document(null::public.operation_automation_occurrences)",'42501')
check('reader stable definer closed grants',"select provolatile='s' and prosecdef and not has_function_privilege('anon',oid,'EXECUTE') and not has_function_privilege('authenticated',oid,'EXECUTE') and has_function_privilege('service_role',oid,'EXECUTE') and proconfig @> array['search_path='||chr(34)||chr(34)] from pg_proc where oid='public.read_operation_automation_occurrences(uuid,uuid,uuid,uuid,jsonb,integer)'::regprocedure")
check('helper stable invoker closed grants',"select provolatile='s' and not prosecdef and not has_function_privilege('anon',oid,'EXECUTE') and not has_function_privilege('authenticated',oid,'EXECUTE') and not has_function_privilege('service_role',oid,'EXECUTE') from pg_proc where oid='operation_automation_private.occurrence_history_document(public.operation_automation_occurrences)'::regprocedure")
before=good("select md5(string_agg(to_jsonb(o)::text,'' order by id)) from operation_automation_occurrences o")
good(rollback);assert good("select md5(string_agg(to_jsonb(o)::text,'' order by id)) from operation_automation_occurrences o")==before;good(migration);checks.append({'name':'rollback with history preserves all records reapply succeeds','passed':True})
assert prior==good("select md5(string_agg(pg_get_functiondef(oid),'' order by oid)) from pg_proc where pronamespace in ('public'::regnamespace,'operation_automation_private'::regnamespace) and proname not in ('occurrence_history_document','read_operation_automation_occurrences')");checks.append({'name':'existing writers readers unchanged','passed':True})
check('reader generated no jobs or extra occurrences',"select (select count(*) from operation_automation_jobs)=1 and (select count(*) from operation_automation_occurrences)=4 and (select count(*) from operation_automation_schedules)=4")
(out/'GEOFIELD_AUTOMATION_STAGE7JGA_SQL_TESTS.json').write_text(json.dumps({'postgres':good('show server_version'),'network':'none','passed':len(checks),'failed':0,'checks':checks,'synthetic_local_dependencies':True},indent=2),encoding='utf-8')
print(json.dumps({'passed':len(checks),'failed':0}))
