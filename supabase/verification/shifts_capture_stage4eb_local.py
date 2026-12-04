from pathlib import Path
import subprocess,uuid,re,json,concurrent.futures,threading,sys
from datetime import datetime,timedelta,timezone
repo=Path(__file__).resolve().parents[2];container='geofield-stage7lf-pilot-local'
assert subprocess.check_output(['docker','inspect','--format','{{.HostConfig.NetworkMode}}',container],text=True).strip()=='none'
database='shift4eb_test_'+uuid.uuid4().hex[:10];checks=[]
def run(sql,db=database,user='postgres'):
 return subprocess.run(['docker','exec','-i',container,'psql','-X','-qAt','-U',user,'-d',db,'-v','ON_ERROR_STOP=1','-v','VERBOSITY=verbose'],input=sql,text=True,encoding='utf-8',capture_output=True,timeout=30)
def good(sql,**kw):
 r=run(sql,**kw)
 if r.returncode:raise RuntimeError(r.stderr)
 return r.stdout.strip()
def check(name,ok):
 checks.append(dict(name=name,passed=bool(ok)))
 if not ok:raise AssertionError(name)
def bad(name,sql,code,**kw):
 r=run(sql,**kw);check(name,r.returncode!=0 and code in r.stderr)
org='10000000-0000-4000-8000-000000000001';other='10000000-0000-4000-8000-000000000002'
person='20000000-0000-4000-8000-000000000001';actor='30000000-0000-4000-8000-000000000001';manager='30000000-0000-4000-8000-000000000002';stranger='30000000-0000-4000-8000-000000000003'
plan='40000000-0000-4000-8000-000000000001';plan2='40000000-0000-4000-8000-000000000002';plan3='40000000-0000-4000-8000-000000000003';op='50000000-0000-4000-8000-000000000001'
claims="SET request.jwt.claims='{\"role\":\"service_role\"}';"
stamp=lambda delta: (datetime.now(timezone.utc)+timedelta(minutes=delta)).isoformat(timespec='milliseconds').replace('+00:00','Z')
data=dict(shift_plan_id=plan,expected_plan_version=2,capture_kind='check_in',declared_at=stamp(-60),location_status='unavailable',latitude=None,longitude=None,accuracy_m=None)
def save(d=data,operation=op,who=actor,runtime='NULL',o=org):
 return claims+f"SELECT public.save_shift_capture('{o}','{who}','{operation}','{json.dumps(d)}'::jsonb,{runtime});"
def read(shift=plan,operation=None,who=actor,runtime='NULL'):
 return claims+f"SELECT public.read_shift_captures('{org}','{who}',"+(f"'{shift}'" if shift else 'NULL')+','+(f"'{operation}'" if operation else 'NULL')+f',{runtime});'
good('CREATE DATABASE '+database+' OWNER postgres;',db='postgres',user='supabase_admin')
try:
 good(f"""CREATE SCHEMA auth;CREATE SCHEMA operation_shifts_private;
 REVOKE ALL ON SCHEMA operation_shifts_private FROM PUBLIC,anon,authenticated,service_role;
 CREATE TABLE auth.users(id uuid PRIMARY KEY);CREATE TABLE organizations(id uuid PRIMARY KEY,active boolean,suspended boolean);
 CREATE TABLE org_members(org_id uuid,user_id uuid,role text,is_active boolean,UNIQUE(org_id,user_id));
 CREATE TABLE memberships(org_id uuid,user_id uuid,role text,revoked_at timestamptz,UNIQUE(org_id,user_id));
 CREATE TABLE org_operations_settings(org_id uuid PRIMARY KEY,enabled boolean);
 CREATE TABLE tracker_runtime_sessions(access_token_hash text PRIMARY KEY,org_id uuid,tracker_user_id uuid,active boolean,expires_at timestamptz,revoked_at timestamptz);
 CREATE TABLE personal(org_id uuid,id uuid,user_id uuid,vigente boolean,is_deleted boolean,fecha_inicio date,fecha_fin date,PRIMARY KEY(org_id,id));
 CREATE TABLE operation_shift_plans(id uuid PRIMARY KEY,org_id uuid,personal_id uuid,work_order_id uuid,status text,version bigint,time_zone text,planned_start timestamptz,planned_end timestamptz,published_context jsonb,UNIQUE(org_id,id));
 CREATE TABLE work_orders(org_id uuid,id uuid,status text);CREATE TABLE work_order_participants(org_id uuid,work_order_id uuid,personal_id uuid,active boolean);
 GRANT USAGE ON SCHEMA public TO anon,authenticated,service_role;
 INSERT INTO auth.users VALUES('{actor}'),('{manager}'),('{stranger}');INSERT INTO organizations VALUES('{org}',true,false),('{other}',true,false);
 INSERT INTO org_members VALUES('{org}','{actor}','tracker',true),('{org}','{manager}','owner',true),('{org}','{stranger}','tracker',true);
 INSERT INTO memberships SELECT org_id,user_id,role,NULL FROM org_members;
 INSERT INTO org_operations_settings VALUES('{org}',true);
 INSERT INTO personal VALUES('{org}','{person}','{actor}',true,false,NULL,NULL);
 INSERT INTO tracker_runtime_sessions VALUES(repeat('a',64),'{org}','{actor}',true,clock_timestamp()+interval '1 hour',NULL);
 INSERT INTO operation_shift_plans SELECT x,'{org}','{person}',NULL,'published',2,'America/Guayaquil',clock_timestamp()-interval '2 hours',clock_timestamp()+interval '6 hours',jsonb_build_object('capture_user_id','{actor}') FROM unnest(ARRAY['{plan}'::uuid,'{plan2}'::uuid,'{plan3}'::uuid])x;""")
 good(next((repo/'supabase/migrations').glob('*_shifts_capture_stage4ea_preview.sql')).read_text(encoding='utf-8-sig'))
 good(next((repo/'supabase/migrations').glob('*_shifts_capture_stage4eb_preview.sql')).read_text(encoding='utf-8-sig'))
 first=json.loads(good(save()));check('save receipt bound to actor and server snapshot',first['actor_id']==actor and first['capture']['plan_version']==2 and 'payload_sha256' not in first['capture'])
 check('same request replay exact',json.loads(good(save()))==first)
 check('recover own operation',json.loads(good(read(None,op)))==first)
 check('tracker reads own plan',len(json.loads(good(read()))['items'])==1)
 check('owner reads plan history',len(json.loads(good(read(who=manager)))['items'])==1)
 bad('tracker cannot read another person',read(who=stranger),'42501')
 bad('owner cannot capture for another person',save(who=manager,operation=str(uuid.uuid4())),'42501')
 bad('changed payload same operation',save(dict(data,declared_at=stamp(-59))),'PT409')
 bad('another UUID same kind',save(operation=str(uuid.uuid4())),'PT409')
 bad('changed plan version',save(dict(data,capture_kind='check_out',expected_plan_version=99),str(uuid.uuid4())),'PT409')
 bad('out before in conflict',save(dict(data,capture_kind='check_out',declared_at=stamp(-90)),str(uuid.uuid4())),'PT409')
 out=json.loads(good(save(dict(data,capture_kind='check_out',declared_at=stamp(-30)),str(uuid.uuid4()))))
 check('two receipts no worked hours',len(json.loads(good(read()))['items'])==2 and 'worked_hours' not in out)
 check('runtime valid can recover',json.loads(good(read(None,op,runtime="repeat('a',64)")))==first)
 bad('runtime unknown',read(None,op,runtime="repeat('b',64)"),'42501')
 bad('runtime cannot upgrade to manager',read(who=manager,runtime="repeat('a',64)"),'42501')
 good("UPDATE tracker_runtime_sessions SET expires_at=clock_timestamp()-interval '1 second';")
 bad('runtime expired before replay',save(runtime="repeat('a',64)"),'42501')
 good("UPDATE tracker_runtime_sessions SET expires_at=clock_timestamp()+interval '1 hour',revoked_at=clock_timestamp();")
 bad('runtime revoked before read',read(runtime="repeat('a',64)"),'42501')
 for statement,restore in [("UPDATE memberships SET revoked_at=clock_timestamp() WHERE user_id='"+actor+"';","UPDATE memberships SET revoked_at=NULL;"),("UPDATE personal SET vigente=false;","UPDATE personal SET vigente=true;"),("UPDATE organizations SET suspended=true;","UPDATE organizations SET suspended=false;")]:
  good(statement);bad('current authorization before replay '+statement.split()[1],save(),'42501');good(restore)
 good("UPDATE operation_shift_plans SET status='cancelled',version=3 WHERE id='"+plan+"';")
 check('cancelled plan still returns old receipt',json.loads(good(save()))==first)
 bad('new capture on cancelled plan',save(operation=str(uuid.uuid4())),'PT409')
 good("UPDATE org_operations_settings SET enabled=false;")
 bad('disabled module rejects save even replay',save(),'42501')
 check('disabled module keeps receipt readable',json.loads(good(read(None,op)))==first)
 good("UPDATE org_operations_settings SET enabled=true;")
 bad('cross organization',save(o=other),'42501')
 bad('service claim required',save().replace(claims,''),'42501')
 for name,d in [('extra authority',dict(data,actor_id=manager)),('missing field',{k:v for k,v in data.items() if k!='latitude'}),('coordinates unavailable',dict(data,latitude=1)),('future time',dict(data,shift_plan_id=plan2,declared_at=stamp(60))),('bad time',dict(data,declared_at='2026-12-04T10:00:00'))]:
  bad(name,save(d,str(uuid.uuid4())),'22023')
 # Two real clients race on one durable UUID: one insert, identical receipts.
 barrier=threading.Barrier(2);race_data=dict(data,shift_plan_id=plan2);race_op=str(uuid.uuid4())
 def race():barrier.wait();return run(save(race_data,race_op))
 with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:results=list(pool.map(lambda _:race(),range(2)))
 check('concurrent identical retries',all(r.returncode==0 for r in results) and json.loads(results[0].stdout)==json.loads(results[1].stdout))
 # Two distinct operation UUIDs racing one entry must yield one explicit conflict.
 barrier=threading.Barrier(2);race_data=dict(data,shift_plan_id=plan3)
 def competing():barrier.wait();return run(save(race_data,str(uuid.uuid4())))
 with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:results=list(pool.map(lambda _:competing(),range(2)))
 check('concurrent different UUIDs one capture',sum(r.returncode==0 for r in results)==1 and any('PT409' in r.stderr for r in results))
 check('exactly four captures after races',good('select count(*) from operation_shift_captures;')=='4')
 for role in ['anon','authenticated']:
  for query in [save(),read()]:bad(role+' cannot invoke RPC','SET ROLE '+role+';'+query,'42501',user='supabase_admin')
 check('actual service_role can execute receipt',json.loads(good('SET ROLE service_role;'+read(None,op),user='supabase_admin'))==first)
 # An order-linked plan must still have an active order and participant on new captures.
 wo='60000000-0000-4000-8000-000000000001';plan4='40000000-0000-4000-8000-000000000004'
 good(f"INSERT INTO operation_shift_plans SELECT '{plan4}',org_id,personal_id,'{wo}',status,version,time_zone,planned_start,planned_end,published_context FROM operation_shift_plans WHERE id='{plan2}'; INSERT INTO work_orders VALUES('{org}','{wo}','ready'); INSERT INTO work_order_participants VALUES('{org}','{wo}','{person}',false);")
 bad('inactive order participant',save(dict(data,shift_plan_id=plan4),str(uuid.uuid4())),'42501')
 good('UPDATE work_order_participants SET active=true;')
 good(save(dict(data,shift_plan_id=plan4),str(uuid.uuid4())));check('active order participant',True)
 good("UPDATE work_orders SET status='completed';")
 bad('completed order denies new out',save(dict(data,shift_plan_id=plan4,capture_kind='check_out',declared_at=stamp(-10)),str(uuid.uuid4())),'PT409')
 good("UPDATE work_orders SET status='ready'; UPDATE operation_shift_plans SET status='draft' WHERE id='"+plan4+"';")
 bad('draft plan denies new out',save(dict(data,shift_plan_id=plan4,capture_kind='check_out',declared_at=stamp(-10)),str(uuid.uuid4())),'PT409')
 rollback=(repo/'supabase/verification/shifts_capture_stage4eb_rollback.sql').read_text(encoding='utf-8-sig')
 good(rollback);check('rollback preserves capture history',good('select count(*) from operation_shift_captures;')=='5')
 good(next((repo/'supabase/migrations').glob('*_shifts_capture_stage4eb_preview.sql')).read_text(encoding='utf-8-sig'))
 check('reapply recovers same original receipt',json.loads(good(read(None,op)))==first)
 if '--with-plan-list' in sys.argv:
  good("ALTER TABLE operation_shift_plans ADD title text NOT NULL DEFAULT 'Synthetic plan';")
  good(next((repo/'supabase/migrations').glob('*_shifts_capture_stage4ec_preview.sql')).read_text(encoding='utf-8-sig'))
  listing=lambda who=actor,cursor='NULL':claims+f"SELECT public.list_shift_capture_plans('{org}','{who}',{cursor},NULL);"
  own=json.loads(good(listing()));check('list only own published plans',len(own['items'])==2 and own['has_more'] is False)
  check('manager list does not expose other people',json.loads(good(listing(manager)))['items']==[])
  check('unassigned tracker list empty',json.loads(good(listing(stranger)))['items']==[])
  good('UPDATE org_operations_settings SET enabled=false;');check('disabled module represented explicitly',json.loads(good(listing()))['enabled'] is False);good('UPDATE org_operations_settings SET enabled=true;')
  good('UPDATE personal SET vigente=false;');check('inactive person plans excluded',json.loads(good(listing()))['items']==[]);good('UPDATE personal SET vigente=true;')
  good(f"INSERT INTO operation_shift_plans SELECT gen_random_uuid(),org_id,personal_id,work_order_id,status,version,time_zone,planned_start,planned_end,published_context FROM operation_shift_plans,generate_series(1,105) WHERE id='{plan2}';")
  page=json.loads(good(listing()));page2=json.loads(good(listing(cursor="'"+page['next_cursor']+"'")))
  check('bounded keyset pagination complete no duplicates',len(page['items'])==100 and page['has_more'] and len(page2['items'])==7 and not page2['has_more'] and len({p['id'] for p in page['items']+page2['items']})==107)
  for role in ['anon','authenticated']:bad(role+' cannot list own plans RPC','SET ROLE '+role+';'+listing(),'42501',user='supabase_admin')
 result={'passed':len(checks),'checks':checks,'fixtures':'minimal synthetic schemas, network none, real concurrent psql clients','remote_applied':False}
 filename='GEOFIELD_SHIFTS_STAGE4EC_LOCAL.json' if '--with-plan-list' in sys.argv else 'GEOFIELD_SHIFTS_STAGE4EB_LOCAL.json'
 (repo.parents[1]/'outputs'/filename).write_text(json.dumps(result,indent=2),encoding='utf-8')
 print(json.dumps({'passed':len(checks)}))
finally:
 assert re.fullmatch(r'shift4eb_test_[0-9a-f]{10}',database)
 good('DROP DATABASE '+database+' WITH (FORCE);',db='postgres',user='supabase_admin')
