from pathlib import Path
import subprocess,os,uuid,json,re,time,concurrent.futures,sys
repo=Path(__file__).resolve().parents[2]
root=Path(sys.argv[1]).resolve();bin=root/'pgsql/bin';port='55579'
env=os.environ.copy();env['PGPASSWORD']=(root/'local-test.password').read_text(encoding='ascii');env['PGCONNECT_TIMEOUT']='5';env['PGCLIENTENCODING']='UTF8'
checks=[];databases=[]
def run(sql,db,user='postgres',timeout=35):
 return subprocess.run([str(bin/'psql.exe'),'-X','-qAt','-h','127.0.0.1','-p',port,'-U',user,'-d',db,'-v','ON_ERROR_STOP=1','-v','VERBOSITY=verbose'],input="SET timezone='UTC';SET datestyle='ISO,YMD';"+sql,env=env,text=True,encoding='utf-8',capture_output=True,creationflags=subprocess.CREATE_NO_WINDOW,timeout=timeout)
def good(sql,db):
 r=run(sql,db)
 if r.returncode:raise RuntimeError(r.stderr)
 return r.stdout.strip()
def check(name,v):
 checks.append({'name':name,'passed':bool(v)})
 if not v:raise AssertionError(name)
def bad(name,sql,db,codes):
 r=run(sql,db)
 if not (r.returncode!=0 and any(code in r.stderr for code in ([codes] if isinstance(codes,str) else codes))):raise AssertionError(name+' '+r.stderr[:1200])
 check(name,True)
def claims(user,role='authenticated'):return "SET request.jwt.claims='"+json.dumps({'role':role,'sub':user})+"';"
foundation=(repo/'supabase/migrations/20261212041203_coverage_crew_membership_history_stage3ka_preview.sql').read_text(encoding='utf-8-sig')
capture=(repo/'supabase/migrations/20261212045612_coverage_crew_membership_capture_stage3kb_preview.sql').read_text(encoding='utf-8-sig')
stop=(repo/'supabase/verification/coverage_crew_membership_capture_stage3kb_stop.sql').read_text(encoding='utf-8-sig')
old_foundation=(repo/'supabase/migrations/20261211150251_coverage_assignment_history_stage3ga_preview.sql').read_text(encoding='utf-8-sig')
old_capture=(repo/'supabase/migrations/20261211151218_coverage_assignment_history_stage3gb_preview.sql').read_text(encoding='utf-8-sig')
crew_source=(repo/'supabase/preview-releases/operations-stage1e-crews/applied.sql').read_text(encoding='utf-8-sig');crew_source=crew_source[crew_source.index('CREATE TABLE public.work_crews'):crew_source.index('CREATE FUNCTION public.save_operations_crew')]
def make_db():
 name='coverage3kb_native_'+uuid.uuid4().hex[:10];assert re.fullmatch(r'coverage3kb_native_[a-f0-9]{10}',name);good('CREATE DATABASE '+name,'postgres');databases.append(name)
 ids={k:str(uuid.uuid4()) for k in ['org','other','owner','tracker','user2','person','crew','closedcrew','member','closedmember','participant','activity','fence','assignment']};o=ids
 good(f"""CREATE SCHEMA auth;CREATE TABLE auth.users(id uuid PRIMARY KEY);
 CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql STABLE AS $$ SELECT coalesce(nullif(current_setting('request.jwt.claims',true),''),'{{}}')::jsonb $$;CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$SELECT (auth.jwt()->>'sub')::uuid$$;
 GRANT USAGE ON SCHEMA auth,public TO anon,authenticated,service_role;
 CREATE TABLE organizations(id uuid PRIMARY KEY,active boolean default true,suspended boolean default false);
 CREATE TABLE org_members(org_id uuid,user_id uuid,is_active boolean,role text);CREATE TABLE memberships(org_id uuid,user_id uuid,revoked_at timestamptz,role text);
 CREATE TABLE activities(id uuid PRIMARY KEY,org_id uuid,name text,active boolean default true,description text);
 CREATE TABLE personal(id uuid PRIMARY KEY,org_id uuid,user_id uuid,nombre text,UNIQUE(org_id,id));
 CREATE TABLE geofences(id uuid PRIMARY KEY,org_id uuid);CREATE TABLE geocercas(id uuid PRIMARY KEY,org_id uuid);CREATE TABLE org_people(id uuid PRIMARY KEY,org_id uuid);
 CREATE TABLE asignaciones(id uuid PRIMARY KEY,org_id uuid,personal_id uuid REFERENCES personal(id) ON UPDATE CASCADE ON DELETE SET NULL,user_id uuid,org_people_id uuid,activity_id uuid REFERENCES activities(id),geofence_id uuid,geocerca_id uuid,start_date date,end_date date,period daterange,start_time timestamptz,end_time timestamptz,estado text,status text,is_deleted boolean,deleted_at timestamptz,frequency_minutes integer default 5);
 CREATE TABLE work_order_participants(id uuid PRIMARY KEY,org_id uuid,personal_id uuid,UNIQUE(org_id,id));CREATE TABLE tracker_positions(id uuid PRIMARY KEY,org_id uuid);
 INSERT INTO organizations(id) VALUES('{o['org']}'),('{o['other']}');INSERT INTO auth.users VALUES('{o['owner']}'),('{o['tracker']}'),('{o['user2']}');
 INSERT INTO org_members VALUES('{o['org']}','{o['owner']}',true,'owner'),('{o['org']}','{o['tracker']}',true,'tracker');INSERT INTO memberships VALUES('{o['org']}','{o['owner']}',null,'owner'),('{o['org']}','{o['tracker']}',null,'tracker');
 INSERT INTO personal VALUES('{o['person']}','{o['org']}','{o['tracker']}','Synthetic person');INSERT INTO activities VALUES('{o['activity']}','{o['org']}','Fleet work',true,null);INSERT INTO geofences VALUES('{o['fence']}','{o['org']}');INSERT INTO tracker_positions VALUES(gen_random_uuid(),'{o['org']}');
 INSERT INTO asignaciones(id,org_id,personal_id,activity_id,geofence_id,start_time) VALUES('{o['assignment']}','{o['org']}','{o['person']}','{o['activity']}','{o['fence']}','2026-11-01Z');INSERT INTO work_order_participants VALUES('{o['participant']}','{o['org']}','{o['person']}');
 """+crew_source+f"""INSERT INTO work_crews(id,org_id,name,created_by) VALUES('{o['crew']}','{o['org']}','Native crew','{o['owner']}'),('{o['closedcrew']}','{o['org']}','Closed crew','{o['owner']}');
 INSERT INTO work_crew_memberships(id,org_id,crew_id,personal_id,joined_at,left_at,created_by) VALUES('{o['member']}','{o['org']}','{o['crew']}','{o['person']}','2026-11-01Z',null,'{o['owner']}'),('{o['closedmember']}','{o['org']}','{o['closedcrew']}','{o['person']}','2026-11-01Z','2026-11-03Z','{o['owner']}');
 INSERT INTO work_participant_crews VALUES('{o['org']}','{o['participant']}','{o['member']}','Frozen order name','{o['owner']}',now());
 GRANT SELECT,INSERT,UPDATE,DELETE ON personal,activities,asignaciones,work_crews,work_crew_memberships TO authenticated,service_role;
 """,name)
 good(old_foundation+old_capture+foundation,name)
 return name,ids

def wait_sleep(db,label):
 deadline=time.monotonic()+5
 while time.monotonic()<deadline:
  if good("SELECT count(*) FROM pg_stat_activity WHERE application_name='"+label+"' AND wait_event='PgSleep'",db)=='1':return
  time.sleep(.04)
 raise AssertionError('holder not observed sleeping '+label)

def latest(db,id):return json.loads(good(f"SELECT to_jsonb(v) FROM operation_crew_membership_versions v WHERE membership_id='{id}' ORDER BY version DESC LIMIT 1",db))
def count(db):return int(good('SELECT count(*) FROM operation_crew_membership_versions',db))
def member_insert(o,id,crew=None):return f"INSERT INTO work_crew_memberships(id,org_id,crew_id,personal_id,joined_at,created_by) VALUES('{id}','{o['org']}','{crew or o['crew']}','{o['person']}','2026-11-01Z','{o['owner']}');"
def fingerprints(db):return good("SELECT md5((SELECT jsonb_agg(t ORDER BY id)::text FROM work_crews t)||(SELECT jsonb_agg(t ORDER BY id)::text FROM work_crew_memberships t)||(SELECT jsonb_agg(t ORDER BY id)::text FROM personal t)||(SELECT jsonb_agg(t ORDER BY participant_id)::text FROM work_participant_crews t)||(SELECT jsonb_agg(t ORDER BY id)::text FROM tracker_positions t))",db)
def old_triggers(db):return good("SELECT md5(string_agg(pg_get_triggerdef(oid),E'\\n' ORDER BY oid)) FROM pg_trigger WHERE tgname IN ('aa_operation_assignment_history_guard','zz_operation_assignment_history_dependency','zz_operation_assignment_history_capture')",db)
try:
 assert Path(good('SHOW data_directory','postgres')).resolve()==(root/'data').resolve(),'Refusing any unrelated native server'
 assert good("SELECT host(inet_server_addr())='127.0.0.1' AND inet_server_port()=55579",'postgres')=='t'
 good("DO $$BEGIN IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='anon') THEN CREATE ROLE anon;END IF;IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN CREATE ROLE authenticated;END IF;IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='service_role') THEN CREATE ROLE service_role BYPASSRLS;END IF;END$$;",'postgres')
 db,o=make_db();org=o['org'];member=o['member'];crew=o['crew'];person=o['person'];owner=o['owner'];closed=o['closedmember']
 original=fingerprints(db);old_fingerprint=old_triggers(db)
 good('UPDATE organizations SET active=false',db);bad('failed baseline rolls back atomically',capture,db,'42501');check('failed install leaves no activation or versions',good("SELECT to_regclass('operation_crew_history_private.activation') IS NULL AND NOT EXISTS(SELECT 1 FROM operation_crew_membership_versions)",db)=='t');good('UPDATE organizations SET active=true',db)
 good(capture,db);check('baseline preserves all source rows',fingerprints(db)==original);check('baseline includes open and closed membership',count(db)==2 and latest(db,closed)['left_at'] is not None);check('baseline user and crew observed not retrodated',latest(db,member)['personal_user_id']==o['tracker'] and latest(db,member)['observed_at']>latest(db,member)['joined_at']);check('activation is server observed',good('SELECT baseline_count=2 AND stopped_at IS NULL FROM operation_crew_history_private.activation',db)=='t');check('existing assignment hooks unchanged',old_triggers(db)==old_fingerprint)
 bad('reinstall cannot silently rebaseline',capture,db,'P0001')
 n=count(db);good(f"UPDATE work_crews SET updated_at=clock_timestamp() WHERE id='{crew}';UPDATE personal SET nombre='Other label' WHERE id='{person}';",db);check('irrelevant fields do not create versions',count(db)==n)
 unreferenced_person=str(uuid.uuid4());unreferenced_crew=str(uuid.uuid4());n=count(db)
 good(f"INSERT INTO personal(id,org_id,nombre) VALUES('{unreferenced_person}','{org}','Unreferenced');UPDATE personal SET id=gen_random_uuid(),org_id='{o['other']}' WHERE id='{unreferenced_person}';",db);check('unreferenced person identity changes preserve existing behavior',count(db)==n)
 good(f"INSERT INTO work_crews(id,org_id,name,created_by) VALUES('{unreferenced_crew}','{org}','Unreferenced crew','{owner}');UPDATE work_crews SET id=gen_random_uuid(),org_id='{o['other']}' WHERE id='{unreferenced_crew}';",db);check('empty crew identity changes preserve existing behavior',count(db)==n)
 good(claims(owner)+f"UPDATE work_crews SET name='Renamed native',version=version+1 WHERE id='{crew}';",db);check('rename and source version captured',latest(db,member)['crew_name']=='Renamed native' and latest(db,member)['crew_source_version']==2 and latest(db,member)['actor_id']==owner)
 good(claims(owner)+f"UPDATE work_crews SET active=false WHERE id='{crew}';",db);check('deactivation captured',latest(db,member)['crew_active'] is False)
 good(claims(owner)+f"UPDATE personal SET user_id='{o['user2']}' WHERE id='{person}';",db);check('user binding captured for open and closed memberships',latest(db,member)['personal_user_id']==o['user2'] and latest(db,closed)['personal_user_id']==o['user2']);check('existing assignment capture coexists on personal',good(f"SELECT personal_user_id='{o['user2']}' FROM operation_assignment_versions WHERE assignment_id='{o['assignment']}' ORDER BY version DESC LIMIT 1",db)=='t')
 good(claims(owner)+f"UPDATE personal SET user_id=null WHERE id='{person}';",db);check('unknown identity retained as null',latest(db,member)['personal_user_id'] is None);good(f"UPDATE personal SET user_id='{o['tracker']}' WHERE id='{person}'",db)
 before=count(db);bad('invalid source operation rolls back',claims(owner)+f"UPDATE work_crews SET name=repeat('x',1001) WHERE id='{crew}'",db,'23514');check('failed operation leaves history unchanged',count(db)==before)
 for field,value in [('id','gen_random_uuid()'),('org_id',f"'{o['other']}'")]:bad('immutable membership '+field,f"UPDATE work_crew_memberships SET {field}={value} WHERE id='{member}'",db,['22023','23503'])
 for table,row in [('work_crews',crew),('personal',person)]:bad('immutable dependency identity '+table,f"UPDATE {table} SET id=gen_random_uuid() WHERE id='{row}'",db,['22023','23503'])
 bad('repeatable read refused','BEGIN ISOLATION LEVEL REPEATABLE READ;'+f"UPDATE work_crews SET active=true WHERE id='{crew}';COMMIT;",db,'PT409');bad('serializable refused','BEGIN ISOLATION LEVEL SERIALIZABLE;'+f"UPDATE work_crews SET active=true WHERE id='{crew}';COMMIT;",db,'PT409')
 for table in ['work_crews','work_crew_memberships','personal']:bad('truncate refused '+table,'TRUNCATE '+table+' CASCADE',db,'55000')
 bad('tracker cannot change a captured source',claims(o['tracker'])+f"UPDATE work_crews SET name='Tracker attempted' WHERE id='{crew}'",db,'42501')
 for label,sql,undo in [('revoked second membership','UPDATE memberships SET revoked_at=now()','UPDATE memberships SET revoked_at=null'),('inactive primary membership','UPDATE org_members SET is_active=false','UPDATE org_members SET is_active=true'),('suspended organization','UPDATE organizations SET suspended=true','UPDATE organizations SET suspended=false')]:
  good(sql,db);bad(label,claims(owner)+f"UPDATE work_crews SET name='Refused' WHERE id='{crew}'",db,'42501');good(undo,db)
 good(f"UPDATE work_crew_memberships SET left_at='2026-11-04Z' WHERE id='{member}'",db);check('close membership captured without altering join',latest(db,member)['left_at'].startswith('2026-11-04') and latest(db,member)['joined_at'].startswith('2026-11-01'))
 free=str(uuid.uuid4());good(member_insert(o,free),db);bad('unbound membership identity guard',f"UPDATE work_crew_memberships SET id=gen_random_uuid() WHERE id='{free}'",db,'22023');good(f"DELETE FROM work_crew_memberships WHERE id='{free}'",db);deleted=latest(db,free);check('delete is a retained tombstone',deleted['event_kind']=='deleted');good(member_insert(o,free),db);check('recreation preserves identity chain',latest(db,free)['version']==3)
 n=count(db);name=good(f"SELECT name FROM work_crews WHERE id='{crew}'",db);good('BEGIN;'+f"UPDATE work_crews SET name='Rolled back' WHERE id='{crew}';ROLLBACK;",db);check('rollback reverts source and every dependent version',count(db)==n and good(f"SELECT name FROM work_crews WHERE id='{crew}'",db)==name)
 # Race 1: dependency commit while another statement already waits in its BEFORE guard.
 with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
  a=pool.submit(run,f"SET application_name='crew_native_rename';BEGIN;UPDATE work_crews SET name='Race renamed',version=version+1 WHERE id='{crew}';SELECT pg_sleep(0.6);COMMIT;",db)
  wait_sleep(db,'crew_native_rename');b=pool.submit(run,f"UPDATE work_crew_memberships SET left_at='2026-11-05Z' WHERE id='{free}'",db)
  check('native rename/end race both commit',a.result().returncode==0 and b.result().returncode==0)
 check('native queued membership sees committed crew snapshot',latest(db,free)['crew_name']=='Race renamed' and latest(db,free)['left_at'].startswith('2026-11-05'))
 # Race 2: personal mapping shared with actual 3G-B capture and membership insert.
 race_member=str(uuid.uuid4())
 with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
  a=pool.submit(run,f"SET application_name='crew_native_person';BEGIN;UPDATE personal SET user_id='{o['user2']}' WHERE id='{person}';SELECT pg_sleep(0.6);COMMIT;",db)
  wait_sleep(db,'crew_native_person');b=pool.submit(run,member_insert(o,race_member),db)
  check('native user mapping/insert race both commit',a.result().returncode==0 and b.result().returncode==0)
 check('native queued insert sees new user mapping',latest(db,race_member)['personal_user_id']==o['user2'])
 # Race 3: two identical source updates create one semantic version per membership.
 before=int(latest(db,member)['version'])
 with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
  a=pool.submit(run,f"SET application_name='crew_native_identical';BEGIN;UPDATE work_crews SET name='Identical target',version=9000 WHERE id='{crew}';SELECT pg_sleep(0.5);COMMIT;",db)
  wait_sleep(db,'crew_native_identical');b=pool.submit(run,f"UPDATE work_crews SET name='Identical target',version=9000 WHERE id='{crew}'",db)
  check('native identical writes both commit without duplicate',a.result().returncode==0 and b.result().returncode==0)
 check('native identical race advances membership once',latest(db,member)['version']==before+1)
 # Advisory lock held outside source statements: bounded failure and atomic rollback.
 before=count(db);oldname=good(f"SELECT name FROM work_crews WHERE id='{crew}'",db)
 with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
  hold=pool.submit(run,"SET application_name='crew_native_lock';BEGIN;SELECT pg_advisory_xact_lock(hashtextextended('assignment-history-source-3gb',0));SELECT pg_sleep(3.0);COMMIT;",db)
  wait_sleep(db,'crew_native_lock');t=time.monotonic();r=run(f"UPDATE work_crews SET name='Timed out' WHERE id='{crew}'",db);elapsed=time.monotonic()-t
  check('native lock timeout refuses writer',r.returncode!=0 and '55P03' in r.stderr and 1.5<elapsed<3.5);hold.result()
 check('lock refusal leaves source and history intact',count(db)==before and good(f"SELECT name FROM work_crews WHERE id='{crew}'",db)==oldname)
 # Real fanout cap and all-or-nothing source/history rollback.
 fancrew=str(uuid.uuid4());good(f"INSERT INTO work_crews(id,org_id,name,created_by) VALUES('{fancrew}','{org}','Fanout','{owner}');INSERT INTO personal(id,org_id,user_id,nombre) SELECT gen_random_uuid(),'{org}','{o['tracker']}','Fanout synthetic' FROM generate_series(1,2001);INSERT INTO work_crew_memberships(id,org_id,crew_id,personal_id,created_by) SELECT gen_random_uuid(),'{org}','{fancrew}',id,'{owner}' FROM personal WHERE nombre='Fanout synthetic';",db)
 before=count(db);bad('native fanout cap refuses whole update',f"UPDATE work_crews SET name='Over fanout' WHERE id='{fancrew}'",db,'54000');check('fanout failure preserves all sources/history',count(db)==before and good(f"SELECT name FROM work_crews WHERE id='{fancrew}'",db)=='Fanout')
 for role in ['anon','authenticated','service_role']:
  for sql in ['SELECT * FROM operation_crew_history_private.activation','UPDATE operation_crew_history_private.activation SET stopped_at=now()','SELECT operation_crew_history_private.actor()','SELECT operation_crew_history_private.snapshot(null::public.work_crew_memberships)']:
   bad(role+' private access refused',f'SET ROLE {role};'+sql,db,'42501')
 check('activation remains closed with RLS',good("SELECT relrowsecurity AND NOT EXISTS(SELECT 1 FROM pg_policy WHERE polrelid=c.oid) FROM pg_class c WHERE oid='operation_crew_history_private.activation'::regclass",db)=='t')
 check('frozen order crew name intact',good("SELECT crew_name_snapshot FROM work_participant_crews",db)=='Frozen order name')
 check('all version chains contiguous and timestamped',good('SELECT bool_and(p.org_id=v.org_id AND p.membership_id=v.membership_id AND p.version+1=v.version AND p.observed_at<v.observed_at) FROM operation_crew_membership_versions v JOIN operation_crew_membership_versions p ON p.id=v.previous_version_id',db)=='t')
 # Stop waits for an active writer and preserves its last committed observation.
 with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
  a=pool.submit(run,f"SET application_name='crew_native_before_stop';BEGIN;UPDATE work_crews SET name='Before stop' WHERE id='{crew}';SELECT pg_sleep(0.6);COMMIT;",db)
  wait_sleep(db,'crew_native_before_stop');b=pool.submit(run,stop,db)
  check('native writer/stop race both commit',a.result().returncode==0 and b.result().returncode==0)
 check('stop preserves completed observation and boundary',latest(db,member)['crew_name']=='Before stop' and good('SELECT stopped_at IS NOT NULL AND stopped_at>=(SELECT max(observed_at) FROM operation_crew_membership_versions) FROM operation_crew_history_private.activation',db)=='t')
 before=count(db);good(f"UPDATE work_crews SET name='After stop' WHERE id='{crew}'",db);check('post-stop source write does not fabricate continuous history',count(db)==before and latest(db,member)['crew_name']=='Before stop');check('stop keeps old assignment hooks intact',old_triggers(db)==old_fingerprint)
 bad('restart remains explicit and refused',capture,db,'P0001')
 good(f"UPDATE personal SET user_id='{o['tracker']}' WHERE id='{person}'",db);check('existing assignment capture still works after crew stop',good(f"SELECT personal_user_id='{o['tracker']}' FROM operation_assignment_versions WHERE assignment_id='{o['assignment']}' ORDER BY version DESC LIMIT 1",db)=='t' and count(db)==before)
 # Separate fresh fixture: a writer queued behind a stop observes the stopped state, not a late capture.
 db2,o2=make_db();good(capture,db2);n=count(db2);held_stop=stop.replace('COMMIT;','SELECT pg_sleep(0.6);COMMIT;')
 with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
  a=pool.submit(run,"SET application_name='crew_native_stop_first';"+held_stop,db2);wait_sleep(db2,'crew_native_stop_first');b=pool.submit(run,f"UPDATE work_crews SET name='Queued after stop' WHERE id='{o2['crew']}'",db2)
  check('native stop/queued writer race both commit',a.result().returncode==0 and b.result().returncode==0)
 check('queued writer after stop creates no history',count(db2)==n and good(f"SELECT name FROM work_crews WHERE id='{o2['crew']}'",db2)=='Queued after stop')
 result={'engine':good('SELECT version()','postgres'),'scope':'Disposable native Windows PostgreSQL on loopback with SCRAM; synthetic data and real 3G-A/3G-B alongside 3K-A/3K-B. Not all production triggers or remote activation.','checks':checks,'native_concurrency_verified':True,'remote_applied':False}
 (repo.parents[1]/'outputs/GEOFIELD_COVERAGE_STAGE3KB_NATIVE.json').write_text(json.dumps(result,indent=2),encoding='utf-8');print(json.dumps({'passed':len(checks),'native_concurrency_verified':True}),flush=True)
finally:
 for database in reversed(databases):
  assert re.fullmatch(r'coverage3kb_native_[a-f0-9]{10}',database)
  good('DROP DATABASE '+database+' WITH (FORCE)','postgres')
