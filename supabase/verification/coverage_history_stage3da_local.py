from pathlib import Path
import subprocess, uuid, json, re, concurrent.futures
repo=Path(__file__).resolve().parents[2]
container='geofield-stage7lf-pilot-local'
assert subprocess.check_output(['docker','inspect','--format','{{.HostConfig.NetworkMode}}',container],text=True).strip()=='none'
database='coverage3da_test_'+uuid.uuid4().hex[:10]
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
org=str(uuid.uuid4());other=str(uuid.uuid4());actor=str(uuid.uuid4());tracker=str(uuid.uuid4());fence=str(uuid.uuid4())
geom="extensions.ST_GeomFromText('POLYGON((0 0,4 0,4 4,0 4,0 0),(1 1,1 2,2 2,2 1,1 1))',4326)"
def insert(**changes):
 v={'org_id':f"'{org}'",'geofence_id':f"'{fence}'",'event_kind':"'observed'",'name':"'Synthetic fence'",'active':'true','geom':geom,'actor_id':f"'{actor}'",'reason':"' Synthetic reason '"}
 v.update(changes)
 return 'INSERT INTO operation_geofence_versions('+','.join(v)+') VALUES('+','.join(v.values())+');'
migration=next((repo/'supabase/migrations').glob('*_coverage_history_stage3da_preview.sql')).read_text(encoding='utf-8-sig')
rollback=(repo/'supabase/verification/coverage_history_stage3da_rollback.sql').read_text(encoding='utf-8-sig')
good('CREATE DATABASE '+database+' OWNER postgres;',db='postgres',user='supabase_admin')
try:
 good('CREATE SCHEMA extensions; CREATE EXTENSION postgis WITH SCHEMA extensions; GRANT USAGE ON SCHEMA extensions TO postgres;',user='supabase_admin')
 good(f"""CREATE SCHEMA auth; CREATE TABLE auth.users(id uuid PRIMARY KEY);
 CREATE TABLE organizations(id uuid PRIMARY KEY,active boolean DEFAULT true,suspended boolean DEFAULT false);
 CREATE TABLE org_members(org_id uuid,user_id uuid,is_active boolean,role text);
 CREATE TABLE memberships(org_id uuid,user_id uuid,revoked_at timestamptz,role text);
 GRANT USAGE ON SCHEMA public TO anon,authenticated,service_role;
 INSERT INTO organizations(id) VALUES('{org}'),('{other}');INSERT INTO auth.users VALUES('{actor}'),('{tracker}');
 INSERT INTO org_members VALUES('{org}','{actor}',true,'owner'),('{org}','{tracker}',true,'tracker');
 INSERT INTO memberships VALUES('{org}','{actor}',null,'owner');""")
 good(migration);good(rollback);good(migration);check('empty rollback and reapply',True)
 bad('first event cannot be deleted',insert(event_kind="'deleted'"),'23514')
 good(insert(version='99',previous_version_id='gen_random_uuid()',observed_at="'2000-01-01Z'",geometry_sha256="repeat('f',64)",content_sha256="repeat('f',64)"))
 row=json.loads(good('select to_jsonb(v)-\'geom\' from operation_geofence_versions v;'))
 check('server overrides forged chain',row['version']==1 and row['previous_version_id'] is None)
 check('server assigns observation time',row['observed_at']>'2026')
 check('server assigns hashes',row['geometry_sha256']!='f'*64 and row['content_sha256']!='f'*64)
 check('reason trimmed',row['reason']=='Synthetic reason')
 check('hole and exact geometry preserved',good(f'select extensions.ST_AsEWKB(geom)=extensions.ST_AsEWKB({geom}) and extensions.ST_NumInteriorRings(geom)=1 from operation_geofence_versions;')=='t')
 first=row['id'];firsthash=row['content_sha256']
 bad('identical content rejected',insert(),'PT409')
 good(insert(name="'Renamed'"));good(insert(name="'Renamed'",active='false'));good(insert(name="'Renamed'",active='false',event_kind="'deleted'"))
 check('rename active and tombstone create versions',good('select count(*) from operation_geofence_versions;')=='4')
 check('previous snapshots unchanged',good(f"select content_sha256 from operation_geofence_versions where id='{first}';")==firsthash)
 for statement in ["UPDATE operation_geofence_versions SET name='changed';",'DELETE FROM operation_geofence_versions;','TRUNCATE operation_geofence_versions;']:
  bad('immutable '+statement.split()[0],statement,'55000')
 bad('rollback refuses history',rollback,'P0001')
 for label,wkt,srid in [('point','POINT(0 0)',4326),('empty','POLYGON EMPTY',4326),('invalid','POLYGON((0 0,2 2,2 0,0 2,0 0))',4326),('3D','POLYGON Z((0 0 1,1 0 1,1 1 1,0 0 1))',4326),('bounds','POLYGON((181 0,182 0,182 1,181 0))',4326),('SRID','POLYGON((0 0,1 0,1 1,0 0))',3857)]:
  bad(label+' rejected',insert(geofence_id='gen_random_uuid()',geom=f"extensions.ST_GeomFromText('{wkt}',{srid})"),'23514')
 bad('blank reason rejected',insert(reason="'   '"),'23514')
 bad('tracker rejected',insert(actor_id=f"'{tracker}'"),'42501')
 bad('cross organization actor rejected',insert(org_id=f"'{other}'"),'42501')
 for label,change,reset in [('revoked membership','UPDATE memberships SET revoked_at=now();','UPDATE memberships SET revoked_at=null;'),('inactive manager','UPDATE org_members SET is_active=false;','UPDATE org_members SET is_active=true;'),('suspended organization','UPDATE organizations SET suspended=true;','UPDATE organizations SET suspended=false;')]:
  good(change);bad(label,insert(),'42501');good(reset)
 multi="extensions.ST_GeomFromText('MULTIPOLYGON(((0 0,1 0,1 1,0 0)),((2 2,3 2,3 3,2 2)))',4326)"
 good(insert(geofence_id='gen_random_uuid()',geom=multi,actor_id='null'));check('MultiPolygon and unknown actor retained',good("select count(*) from operation_geofence_versions where actor_id is null and extensions.ST_NumGeometries(geom)=2;")=='1')
 good(insert(org_id=f"'{other}'",actor_id='null'));check('same fence UUID isolated by organization',good(f"select version from operation_geofence_versions where org_id='{other}';")=='1')
 for role in ['anon','authenticated','service_role']:
  for statement in ['SELECT * FROM operation_geofence_versions;',insert(),"UPDATE operation_geofence_versions SET name='x';",'DELETE FROM operation_geofence_versions;','TRUNCATE operation_geofence_versions;','SELECT operation_coverage_history_private.prepare_version();']:
   bad(role+' denied '+statement.split()[0],'SET ROLE '+role+';'+statement,'42501',user='supabase_admin')
 check('RLS enabled without policies',good("select relrowsecurity and not exists(select 1 from pg_policy where polrelid=c.oid) from pg_class c where oid='operation_geofence_versions'::regclass;")=='t')
 concurrent_fence=str(uuid.uuid4())
 with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
  results=list(pool.map(lambda n:run('BEGIN;'+insert(geofence_id=f"'{concurrent_fence}'",name=f"'Concurrent {n}'")+'SELECT pg_sleep(0.2);COMMIT;'),range(2)))
 check('concurrent changes serialize',all(r.returncode==0 for r in results))
 check('concurrent chain contiguous',good(f"select count(*)=max(version) and count(*)=2 from operation_geofence_versions where geofence_id='{concurrent_fence}';")=='t')
 check('predecessor chain correct',good(f"select count(*) from operation_geofence_versions v join operation_geofence_versions p on p.id=v.previous_version_id where v.geofence_id='{concurrent_fence}' and v.version=p.version+1;")=='1')
 output=repo.parents[1]/'outputs/GEOFIELD_COVERAGE_STAGE3DA_LOCAL.json'
 output.write_text(json.dumps({'database':'disposable isolated PostgreSQL/PostGIS','checks':checks,'passed':len(checks)},indent=2),encoding='utf-8')
 print(json.dumps({'passed':len(checks),'evidence':str(output)}))
finally:
 assert re.fullmatch(r'coverage3da_test_[a-f0-9]{10}',database)
 good('DROP DATABASE '+database+' WITH (FORCE);',db='postgres',user='supabase_admin')

