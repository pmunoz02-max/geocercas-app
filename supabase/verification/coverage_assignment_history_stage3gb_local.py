from pathlib import Path
import subprocess,uuid,json,re,concurrent.futures,time
repo=Path(__file__).resolve().parents[2];container='geofield-stage7lf-pilot-local'
assert subprocess.check_output(['docker','inspect','--format','{{.HostConfig.NetworkMode}}',container],text=True).strip()=='none'
database='coverage3gb_test_'+uuid.uuid4().hex[:10]
def run(sql,db=None,user='postgres'):
 return subprocess.run(['docker','exec','-i',container,'psql','-X','-qAt','-U',user,'-d',db or database,'-v','ON_ERROR_STOP=1','-v','VERBOSITY=verbose'],input=sql,text=True,encoding='utf-8',capture_output=True,timeout=40)
def good(sql,**kw):
 r=run(sql,**kw)
 if r.returncode:raise RuntimeError(r.stderr)
 return r.stdout.strip()
checks=[]
def check(name,value):
 checks.append({'name':name,'passed':bool(value)})
 if not value:raise AssertionError(name)
def bad(name,sql,code,user='postgres'):
 r=run(sql,user=user);check(name,r.returncode!=0 and code in r.stderr)
org,other,owner,tracker,person,driver,walker,fence,assignment,second=[str(uuid.uuid4()) for _ in range(10)]
def latest(id=assignment):return json.loads(good(f"select to_jsonb(v) from operation_assignment_versions v where assignment_id='{id}' order by version desc limit 1;"))
def count():return int(good('select count(*) from operation_assignment_versions;'))
def add(id=None,**kw):
 v={'id':f"'{id or str(uuid.uuid4())}'",'org_id':f"'{org}'",'activity_id':f"'{driver}'",'personal_id':f"'{person}'",'geofence_id':f"'{fence}'",'status':"'active'",'start_time':"'2026-12-01T08:00:00-05:00'"};v.update(kw)
 return 'insert into asignaciones('+','.join(v)+') values('+','.join(v.values())+');'
def claims(role='authenticated',user=owner):return "SET request.jwt.claims='"+json.dumps({'role':role,'sub':user})+"';"
foundation=next((repo/'supabase/migrations').glob('*_coverage_assignment_history_stage3ga_preview.sql')).read_text(encoding='utf-8-sig')
migration=next((repo/'supabase/migrations').glob('*_coverage_assignment_history_stage3gb_preview.sql')).read_text(encoding='utf-8-sig')
stop=(repo/'supabase/verification/coverage_assignment_history_stage3gb_stop.sql').read_text(encoding='utf-8-sig')
good('CREATE DATABASE '+database+' OWNER postgres;',db='postgres',user='supabase_admin')
try:
 good(f"""CREATE SCHEMA auth;CREATE TABLE auth.users(id uuid PRIMARY KEY);
 CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql STABLE AS $$ SELECT coalesce(nullif(current_setting('request.jwt.claims',true),''),'{{}}')::jsonb $$;
 CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT (auth.jwt()->>'sub')::uuid $$;
 GRANT USAGE ON SCHEMA auth,public TO anon,authenticated,service_role;
 CREATE TABLE organizations(id uuid PRIMARY KEY,active boolean default true,suspended boolean default false);
 CREATE TABLE org_members(org_id uuid,user_id uuid,is_active boolean,role text);
 CREATE TABLE memberships(org_id uuid,user_id uuid,revoked_at timestamptz,role text);
 CREATE TABLE activities(id uuid PRIMARY KEY,org_id uuid,name text NOT NULL,active boolean NOT NULL default true,description text);
 CREATE TABLE personal(id uuid PRIMARY KEY,org_id uuid,user_id uuid,nombre text);
 CREATE TABLE geofences(id uuid PRIMARY KEY,org_id uuid);
 CREATE TABLE geocercas(id uuid PRIMARY KEY,org_id uuid);
 CREATE TABLE org_people(id uuid PRIMARY KEY,org_id uuid);
 CREATE TABLE asignaciones(id uuid PRIMARY KEY,org_id uuid,personal_id uuid REFERENCES personal(id) ON UPDATE CASCADE ON DELETE SET NULL,user_id uuid,org_people_id uuid,activity_id uuid NOT NULL REFERENCES activities(id) ON DELETE SET NULL,
 geofence_id uuid REFERENCES geofences(id) ON DELETE CASCADE,geocerca_id uuid,start_date date,end_date date,period daterange,start_time timestamptz,end_time timestamptz,estado text,status text,is_deleted boolean,deleted_at timestamptz,frequency_minutes integer default 5);
 CREATE TABLE positions(id uuid PRIMARY KEY);
 INSERT INTO organizations(id) VALUES('{org}'),('{other}');INSERT INTO auth.users VALUES('{owner}'),('{tracker}');
 INSERT INTO org_members VALUES('{org}','{owner}',true,'owner'),('{org}','{tracker}',true,'tracker');INSERT INTO memberships VALUES('{org}','{owner}',null,'owner'),('{org}','{tracker}',null,'tracker');
 INSERT INTO activities VALUES('{driver}','{org}','Conducir',true,null),('{walker}','{org}','Caminar',true,null);
 INSERT INTO personal VALUES('{person}','{org}','{tracker}','Synthetic person');INSERT INTO geofences VALUES('{fence}','{org}');INSERT INTO positions VALUES(gen_random_uuid());
 GRANT SELECT,INSERT,UPDATE,DELETE ON activities,personal,asignaciones TO authenticated,service_role;
 """+add(assignment)+add(second,activity_id=f"'{walker}'",personal_id='null',user_id=f"'{tracker}'",is_deleted='true'))
 good(foundation)
 source=good("select md5((select jsonb_agg(a order by id)::text from asignaciones a)||(select jsonb_agg(a order by id)::text from activities a)||(select jsonb_agg(a order by id)::text from personal a));")
 good(f"update activities set org_id='{other}' where id='{driver}';")
 bad('invalid baseline aborts atomically',migration,'22023')
 check('failed baseline leaves no activation and no history',good("select to_regclass('operation_assignment_history_private.activation') is null and not exists(select 1 from operation_assignment_versions);")=='t')
 good(f"update activities set org_id='{org}' where id='{driver}';");good(migration)
 check('baseline leaves source rows unchanged',source==good("select md5((select jsonb_agg(a order by id)::text from asignaciones a)||(select jsonb_agg(a order by id)::text from activities a)||(select jsonb_agg(a order by id)::text from personal a));"))
 check('one baseline per existing assignment including logical deletion',count()==2 and latest(second)['is_deleted'])
 check('baseline actor unknown and observation not backdated',latest()['actor_id'] is None and good('select bool_and(observed_at>start_time) from operation_assignment_versions;')=='t')
 check('baseline freezes both assignment and dependency references',latest()['activity_name']=='Conducir' and latest()['personal_user_id']==tracker and latest()['user_id'] is None)
 check('activation boundary present',good('select baseline_count=2 and stopped_at is null from operation_assignment_history_private.activation;')=='t')
 bad('cannot reactivate or silently rebaseline',migration,'P0001')
 n=count();good(f"update asignaciones set frequency_minutes=10 where id='{assignment}';");good(f"update personal set nombre='Renamed person' where id='{person}';");good(f"update activities set description='New description' where id='{driver}';")
 check('irrelevant fields do not create history',count()==n)
 good(claims()+f"update activities set name='Fleet task' where id='{driver}';");check('activity rename captures new label with known manager',latest()['activity_name']=='Fleet task' and latest()['actor_id']==owner)
 n=count();oldlabel=latest()['activity_name'];bad('invalid dependency snapshot rolls back source and history',claims()+f"update activities set name=repeat('x',1001) where id='{driver}';",'23514');check('dependency failure preserves label and version count',count()==n and latest()['activity_name']==oldlabel and good(f"select name from activities where id='{driver}';")==oldlabel)
 good(claims()+f"update activities set active=false where id='{driver}';");check('activity deactivation captured',latest()['activity_active'] is False)
 user2=str(uuid.uuid4());good(claims()+f"update personal set user_id='{user2}' where id='{person}';");check('person user rebinding captured without replacing direct user',latest()['personal_user_id']==user2 and latest()['user_id'] is None)
 good(claims()+f"update asignaciones set user_id='{tracker}',start_date='2026-12-04',end_date='2026-12-06',period='[2026-12-04,2026-12-07)',estado='pausada',status='paused' where id='{assignment}';")
 check('dates range and both legacy states captured',latest()['start_date']=='2026-12-04' and latest()['source_estado']=='pausada' and latest()['source_status']=='paused' and latest()['personal_user_id']==user2 and latest()['user_id']==tracker)
 n=count();good('BEGIN;'+claims()+f"update asignaciones set status='active' where id='{assignment}';ROLLBACK;");check('source rollback also removes version',count()==n and latest()['source_status']=='paused')
 bad('tracker cannot change attributed fields',claims(user=tracker)+f"update asignaciones set status='active' where id='{assignment}';",'42501')
 check('failed actor check reverts source',good(f"select status from asignaciones where id='{assignment}';")=='paused')
 bad('cross organization activity reference rejected',claims()+f"update asignaciones set activity_id=(select id from activities where id='{walker}') ,org_id='{other}' where id='{assignment}';",'22023')
 otheract=str(uuid.uuid4());good(f"insert into activities values('{otheract}','{other}','Other',true,null);")
 bad('cross activity assignment aborts',add(activity_id=f"'{otheract}'"),'22023')
 foreignfence=str(uuid.uuid4());good(f"insert into geofences values('{foreignfence}','{other}');");bad('cross organization geofence rejected',add(geofence_id=f"'{foreignfence}'"),'22023')
 bad('cross person reference aborts',claims()+f"update personal set org_id='{other}' where id='{person}';",'22023')
 for label,change,reset in [('revoked manager','update memberships set revoked_at=now();','update memberships set revoked_at=null;'),('inactive manager','update org_members set is_active=false;','update org_members set is_active=true;'),('suspended organization','update organizations set suspended=true;','update organizations set suspended=false;')]:
  good(change);bad(label,claims()+f"update asignaciones set status='active' where id='{assignment}';",'42501');good(reset)
 good(claims('service_role')+f"update asignaciones set is_deleted=true,deleted_at=now() where id='{assignment}';");check('service operation has unknown actor and logical deletion',latest()['actor_id'] is None and latest()['is_deleted'] and latest()['event_kind']=='observed')
 old=latest();good(f"delete from asignaciones where id='{assignment}';");check('physical deletion retains full tombstone',latest()['event_kind']=='deleted' and latest()['activity_name']==old['activity_name'] and latest()['personal_user_id']==user2)
 good(add(assignment));check('recreated UUID continues version chain',latest()['version']==old['version']+2 and latest()['event_kind']=='observed')
 n=latest()['version'];good(claims()+f"delete from personal where id='{person}';");check('person FK detachment creates coherent snapshot',latest()['personal_id'] is None and latest()['personal_user_id'] is None and latest()['version']==n+1)
 bad('legacy NOT NULL activity deletion remains rejected',f"delete from activities where id='{driver}';",'23502')
 check('rejected dependency delete preserves live activity',good(f"select count(*) from activities where id='{driver}';")=='1')
 n=latest()['version'];good(f"delete from geofences where id='{fence}';");check('geofence cascade creates assignment tombstones',latest()['event_kind']=='deleted' and latest()['version']==n+1 and latest(second)['event_kind']=='deleted')
 for table in ['asignaciones','activities','personal']:bad('truncate rejected '+table,'truncate '+table+' cascade;','55000')
 for role in ['anon','authenticated','service_role']:
  for stmt in ['select * from operation_assignment_versions;','select * from operation_assignment_history_private.activation;','select operation_assignment_history_private.actor();','select operation_assignment_history_private.guard_source();','select operation_assignment_history_private.capture_dependency();']:
   bad(role+' denied '+stmt.split()[0],f'SET ROLE {role};'+stmt,'42501',user='supabase_admin')
 race=str(uuid.uuid4());good(add(race,personal_id='null',geofence_id='null'))
 with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
  results=list(pool.map(lambda n:run('BEGIN;'+f"update asignaciones set status='race{n}' where id='{race}';select pg_sleep(0.2);COMMIT;"),range(2)))
 check('two assignment writers serialize',all(r.returncode==0 for r in results) and latest(race)['version']==3)
 with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
  futures=[pool.submit(run,'BEGIN;'+f"update activities set name='Concurrent dependency' where id='{driver}';select pg_sleep(0.2);COMMIT;"),pool.submit(run,'BEGIN;'+f"update asignaciones set status='after-dependency' where id='{race}';COMMIT;")]
  results=[f.result() for f in futures]
 check('assignment and activity writers serialize without lost metadata',all(r.returncode==0 for r in results) and latest(race)['activity_name']=='Concurrent dependency' and latest(race)['source_status']=='after-dependency')
 n=count()
 with concurrent.futures.ThreadPoolExecutor(max_workers=1) as pool:
  holder=pool.submit(run,"BEGIN;SELECT pg_advisory_xact_lock(hashtextextended('assignment-history-source-3gb',0));SELECT pg_sleep(4);COMMIT;")
  deadline=time.monotonic()+8
  while good("select exists(select 1 from pg_locks where locktype='advisory' and granted and database=(select oid from pg_database where datname=current_database()));")!='t':
   if time.monotonic()>deadline:raise AssertionError('lock holder did not start')
   time.sleep(0.05)
  bad('contended source lock times out',f"update asignaciones set status='should-timeout' where id='{race}';",'55P03')
  check('lock holder ends normally without source effects',holder.result().returncode==0 and count()==n and latest(race)['source_status']=='after-dependency')
 bad('repeatable read requires explicit retry contract','BEGIN ISOLATION LEVEL REPEATABLE READ;'+f"update asignaciones set status='x' where id='{race}';COMMIT;",'PT409')
 check('no new direct grants on closed helpers',good("select not exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace cross join unnest(array['anon','authenticated','service_role']) r where n.nspname='operation_assignment_history_private' and has_function_privilege(r,p.oid,'execute'));")=='t')
 check('all chain links contiguous',good('select bool_and(p.org_id=v.org_id and p.assignment_id=v.assignment_id and p.version+1=v.version and p.observed_at<v.observed_at) from operation_assignment_versions v join operation_assignment_versions p on p.id=v.previous_version_id;')=='t')
 check('GPS remains untouched',good('select count(*) from positions;')=='1')
 bad('foundation rollback cannot remove captured history',(repo/'supabase/verification/coverage_assignment_history_stage3ga_rollback.sql').read_text(encoding='utf-8-sig'),'P0001')
 n=count();good(stop);check('stop records boundary and retains all snapshots',count()==n and good('select stopped_at is not null from operation_assignment_history_private.activation;')=='t')
 good(f"update asignaciones set status='after-stop' where id='{race}';update activities set name='After stop' where id='{driver}';")
 check('stop removes observation without inventing continuity',count()==n and latest(race)['source_status']=='after-dependency')
 bad('restart requires new reviewed migration',migration,'P0001')
 output=repo.parents[1]/'outputs/GEOFIELD_COVERAGE_STAGE3GB_LOCAL.json';output.write_text(json.dumps({'engine':good('show server_version;'),'network':'none','passed':len(checks),'checks':checks,'remote_applied':False,'fixture':'synthetic source tables, actual FK actions used by capture; excludes unrelated quota/billing personal triggers'},indent=2),encoding='utf-8');print(json.dumps({'passed':len(checks),'evidence':str(output)}))
finally:
 assert re.fullmatch(r'coverage3gb_test_[a-f0-9]{10}',database)
 good('DROP DATABASE '+database+' WITH (FORCE);',db='postgres',user='supabase_admin')
