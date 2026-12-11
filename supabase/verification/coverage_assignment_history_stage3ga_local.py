from pathlib import Path
import subprocess, uuid, json, re, concurrent.futures

repo=Path(__file__).resolve().parents[2]
container='geofield-stage7lf-pilot-local'
assert subprocess.check_output(['docker','inspect','--format','{{.HostConfig.NetworkMode}}',container],text=True).strip()=='none'
database='coverage3ga_test_'+uuid.uuid4().hex[:10]
def run(sql,db=None,user='postgres'):
 return subprocess.run(['docker','exec','-i',container,'psql','-X','-qAt','-U',user,'-d',db or database,'-v','ON_ERROR_STOP=1','-v','VERBOSITY=verbose'],input=sql,text=True,encoding='utf-8',capture_output=True,timeout=30)
def good(sql,**kw):
 r=run(sql,**kw)
 if r.returncode: raise RuntimeError(r.stderr)
 return r.stdout.strip()
checks=[]
def check(name,value):
 checks.append({'name':name,'passed':bool(value)})
 if not value: raise AssertionError(name)
def bad(name,sql,code,user='postgres'):
 r=run(sql,user=user);check(name,r.returncode!=0 and code in r.stderr)
org,other,actor,tracker,assignment,activity,person,fence=[str(uuid.uuid4()) for _ in range(8)]
def insert(**changes):
 values={'event_kind':"'observed'",'org_id':f"'{org}'",'assignment_id':f"'{assignment}'",'activity_id':f"'{activity}'",'activity_name':"'Conducir'",'activity_active':'true','personal_id':f"'{person}'",'geofence_id':f"'{fence}'",'start_date':"'2026-12-01'",'end_date':"'2026-12-31'",'source_period':"'[2026-12-01,2027-01-01)'",'start_time':"'2026-12-01T08:00:00-05:00'",'end_time':"'2026-12-31T17:00:00-05:00'",'source_estado':"'activa'",'source_status':"'active'",'is_deleted':'false','actor_id':f"'{actor}'",'reason':"' Synthetic observation '"}
 values.update(changes)
 return 'INSERT INTO operation_assignment_versions('+','.join(values)+') VALUES('+','.join(values.values())+');'
def latest(id=assignment,organization=org):
 return json.loads(good(f"SELECT to_jsonb(v) FROM operation_assignment_versions v WHERE assignment_id='{id}' AND org_id='{organization}' ORDER BY version DESC LIMIT 1;"))
migration=next((repo/'supabase/migrations').glob('*_coverage_assignment_history_stage3ga_preview.sql')).read_text(encoding='utf-8-sig')
rollback=(repo/'supabase/verification/coverage_assignment_history_stage3ga_rollback.sql').read_text(encoding='utf-8-sig')
good('CREATE DATABASE '+database+' OWNER postgres;',db='postgres',user='supabase_admin')
try:
 good(f"""CREATE SCHEMA auth; CREATE TABLE auth.users(id uuid PRIMARY KEY);
 CREATE TABLE organizations(id uuid PRIMARY KEY,active boolean DEFAULT true,suspended boolean DEFAULT false);
 CREATE TABLE org_members(org_id uuid,user_id uuid,is_active boolean,role text);
 CREATE TABLE memberships(org_id uuid,user_id uuid,revoked_at timestamptz,role text);
 CREATE TABLE asignaciones(id uuid PRIMARY KEY,org_id uuid,activity_id uuid);
 CREATE TABLE positions(id uuid PRIMARY KEY);
 GRANT USAGE ON SCHEMA public TO anon,authenticated,service_role;
 INSERT INTO organizations(id) VALUES('{org}'),('{other}');
 INSERT INTO auth.users VALUES('{actor}'),('{tracker}');
 INSERT INTO org_members VALUES('{org}','{actor}',true,'owner'),('{org}','{tracker}',true,'tracker');
 INSERT INTO memberships VALUES('{org}','{actor}',null,'owner'),('{org}','{tracker}',null,'tracker');
 INSERT INTO asignaciones VALUES('{assignment}','{org}','{activity}');
 INSERT INTO positions VALUES(gen_random_uuid());""")
 source=good("SELECT md5((SELECT jsonb_agg(a)::text FROM asignaciones a)||(SELECT jsonb_agg(p)::text FROM positions p));")
 good(migration);check('foundation is empty',good('select count(*) from operation_assignment_versions;')=='0')
 good(rollback);good(migration);check('empty rollback and reapply',True)
 check('no hooks on assignment or GPS sources',good("select count(*) from pg_trigger where not tgisinternal and tgrelid in ('asignaciones'::regclass,'positions'::regclass);")=='0')
 bad('first snapshot cannot be a tombstone',insert(event_kind="'deleted'"),'23514')
 good(insert(version='999',previous_version_id='gen_random_uuid()',observed_at="'2000-01-01Z'",content_sha256="repeat('f',64)"))
 first=latest();check('server overwrites chain fields',first['version']==1 and first['previous_version_id'] is None)
 check('server overwrites time and hash',first['observed_at']>'2026' and first['content_sha256']!='f'*64)
 check('reason trimmed',first['reason']=='Synthetic observation')
 check('source dates and nulls retained',first['start_date']=='2026-12-01' and first['org_people_id'] is None and first['geocerca_id'] is None)
 check('first observation is not retrodated to declared start',good('select bool_and(observed_at>start_time) from operation_assignment_versions;')=='t')
 bad('unchanged source content rejected',insert(),'PT409')
 bad('reason alone does not create version',insert(reason="'Different explanation'"),'PT409')
 bad('hash is stable across session time zones',"SET TIME ZONE 'Pacific/Auckland';SET DateStyle='SQL, DMY';"+insert(),'PT409')
 good(insert(activity_name="'Renamed activity'"));check('activity rename creates version',latest()['version']==2)
 good(insert(activity_id='gen_random_uuid()'));check('activity change creates version',latest()['version']==3)
 good(insert(user_id='gen_random_uuid()',personal_user_id='gen_random_uuid()',org_people_id='gen_random_uuid()',geocerca_id='gen_random_uuid()'));check('alternative references preserved separately',latest()['user_id'] is not None and latest()['personal_user_id'] is not None and latest()['user_id']!=latest()['personal_user_id'] and latest()['geocerca_id'] is not None)
 good(insert(start_time="'2026-12-31T17:00:00-05:00'",end_time="'2026-12-01T08:00:00-05:00'"));check('declared inconsistent schedule retained without certifying validity',latest()['start_time']>latest()['end_time'])
 good(insert(is_deleted='true',deleted_at="'2026-12-05T00:00:00Z'"));check('soft deletion is not physical tombstone',latest()['is_deleted'] and latest()['event_kind']=='observed')
 good(insert(event_kind="'deleted'"));check('physical tombstone creates next version',latest()['event_kind']=='deleted')
 good(insert());check('recreated identifier continues chain',latest()['version']==8 and latest()['event_kind']=='observed')
 check('first snapshot still intact',good(f"select content_sha256 from operation_assignment_versions where id='{first['id']}';")==first['content_sha256'])
 for statement in ["UPDATE operation_assignment_versions SET activity_name='x';",'DELETE FROM operation_assignment_versions;','TRUNCATE operation_assignment_versions;']:
  bad('immutable '+statement.split()[0],statement,'55000')
 bad('rollback refuses nonempty history',rollback,'P0001')
 for key,value in [('reason',"' '"),('activity_name',"repeat('x',1001)"),('start_time',"'infinity'"),('end_date',"'-infinity'"),('event_kind',"'forged'")]:
  bad('invalid '+key,insert(assignment_id='gen_random_uuid()',**{key:value}),'23514')
 bad('tracker actor denied',insert(actor_id=f"'{tracker}'"),'42501')
 bad('cross organization actor denied',insert(org_id=f"'{other}'"),'42501')
 for name,change,reset in [('revoked membership','UPDATE memberships SET revoked_at=now();','UPDATE memberships SET revoked_at=null;'),('inactive manager','UPDATE org_members SET is_active=false;','UPDATE org_members SET is_active=true;'),('inactive organization','UPDATE organizations SET active=false;','UPDATE organizations SET active=true;'),('suspended organization','UPDATE organizations SET suspended=true;','UPDATE organizations SET suspended=false;')]:
  good(change);bad(name,insert(),'42501');good(reset)
 unknown=str(uuid.uuid4());good(insert(assignment_id=f"'{unknown}'",activity_id='null',activity_name='null',activity_active='null',personal_id='null',geofence_id='null',actor_id='null'))
 check('unknown references and actor stay null',latest(unknown)['activity_id'] is None and latest(unknown)['actor_id'] is None)
 good(insert(org_id=f"'{other}'",actor_id='null'));check('same identifier isolated by organization',latest(organization=other)['version']==1)
 for role in ['anon','authenticated','service_role']:
  for statement in ['SELECT * FROM operation_assignment_versions;',insert(),"UPDATE operation_assignment_versions SET reason='x';",'DELETE FROM operation_assignment_versions;','TRUNCATE operation_assignment_versions;','SELECT operation_assignment_history_private.prepare_version();','SELECT operation_assignment_history_private.immutable_version();']:
   bad(role+' denied '+statement.split()[0],f'SET ROLE {role};'+statement,'42501',user='supabase_admin')
 check('RLS enabled without policies',good("select relrowsecurity and not exists(select 1 from pg_policy where polrelid=c.oid) from pg_class c where oid='operation_assignment_versions'::regclass;")=='t')
 check('only invoker functions with fixed search path',good("select bool_and(not prosecdef and 'search_path=\"\"'=any(proconfig)) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='operation_assignment_history_private';")=='t')
 race=str(uuid.uuid4())
 with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
  results=list(pool.map(lambda n:run('BEGIN;'+insert(assignment_id=f"'{race}'",activity_name=f"'Concurrent {n}'")+'SELECT pg_sleep(0.2);COMMIT;'),range(2)))
 check('concurrent writes serialize',all(r.returncode==0 for r in results))
 check('concurrent versions contiguous and linked',good(f"select count(*)=2 and max(version)=2 and count(previous_version_id)=1 from operation_assignment_versions where assignment_id='{race}';")=='t')
 identical=str(uuid.uuid4())
 with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
  results=list(pool.map(lambda n:run('BEGIN;'+insert(assignment_id=f"'{identical}'")+'SELECT pg_sleep(0.2);COMMIT;'),range(2)))
 check('concurrent identical content does not duplicate',sum(r.returncode==0 for r in results)==1 and any('PT409' in r.stderr for r in results))
 before=good('select count(*) from operation_assignment_versions;');good('BEGIN;'+insert(assignment_id='gen_random_uuid()')+'ROLLBACK;');check('rolled back snapshot disappears',good('select count(*) from operation_assignment_versions;')==before)
 check('source assignment and GPS data unchanged',source==good("SELECT md5((SELECT jsonb_agg(a)::text FROM asignaciones a)||(SELECT jsonb_agg(p)::text FROM positions p));"))
 check('all predecessor links match identity and version',good('select bool_and(p.org_id=v.org_id and p.assignment_id=v.assignment_id and p.version+1=v.version and p.observed_at<v.observed_at) from operation_assignment_versions v join operation_assignment_versions p on p.id=v.previous_version_id;')=='t')
 output=repo.parents[1]/'outputs/GEOFIELD_COVERAGE_STAGE3GA_LOCAL.json'
 output.write_text(json.dumps({'engine':good('show server_version;'),'network':'none','passed':len(checks),'checks':checks,'remote_applied':False},indent=2),encoding='utf-8')
 print(json.dumps({'passed':len(checks),'evidence':str(output)}))
finally:
 assert re.fullmatch(r'coverage3ga_test_[a-f0-9]{10}',database)
 good('DROP DATABASE '+database+' WITH (FORCE);',db='postgres',user='supabase_admin')
