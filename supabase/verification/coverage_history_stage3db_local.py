from pathlib import Path
import subprocess,uuid,re,json,concurrent.futures
repo=Path(__file__).resolve().parents[2];container='geofield-stage7lf-pilot-local'
assert subprocess.check_output(['docker','inspect','--format','{{.HostConfig.NetworkMode}}',container],text=True).strip()=='none'
database='coverage3db_test_'+uuid.uuid4().hex[:10]
def run(sql,db=None,user='postgres'):
 return subprocess.run(['docker','exec','-i',container,'psql','-X','-qAt','-U',user,'-d',db or database,'-v','ON_ERROR_STOP=1','-v','VERBOSITY=verbose'],input=sql,text=True,encoding='utf-8',capture_output=True,timeout=30)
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
org=str(uuid.uuid4());other=str(uuid.uuid4());actor=str(uuid.uuid4());tracker=str(uuid.uuid4());fence=str(uuid.uuid4());legacy=str(uuid.uuid4())
geometry="extensions.ST_GeomFromText('POLYGON((0 0,4 0,4 4,0 4,0 0),(1 1,1 2,2 2,2 1,1 1))',4326)"
poly=f'extensions.ST_AsGeoJSON({geometry})::jsonb'
def add(id=None,**changes):
 v={'id':f"'{id or uuid.uuid4()}'",'org_id':f"'{org}'",'user_id':f"'{actor}'",'name':"'Synthetic fence'",'polygon_geojson':poly,'geojson':poly}
 v.update(changes);return 'INSERT INTO geofences('+','.join(v)+') VALUES('+','.join(v.values())+');'
def jwt(role='authenticated',user=None):
 claims=json.dumps({'role':role,**({'sub':user or actor} if role=='authenticated' else {})})
 return f"SET ROLE {role};SET request.jwt.claims='{claims}';"
def latest(id=fence):return json.loads(good(f"select to_jsonb(v)-'geom' from operation_geofence_versions v where geofence_id='{id}' order by version desc limit 1;"))
def total(id=fence):return int(good(f"select count(*) from operation_geofence_versions where geofence_id='{id}';"))
migration=next((repo/'supabase/migrations').glob('*_coverage_history_stage3db_preview.sql')).read_text(encoding='utf-8-sig')
foundation=next((repo/'supabase/migrations').glob('*_coverage_history_stage3da_preview.sql')).read_text(encoding='utf-8-sig')
stop=(repo/'supabase/verification/coverage_history_stage3db_stop.sql').read_text(encoding='utf-8-sig')
good('CREATE DATABASE '+database+' OWNER postgres;',db='postgres',user='supabase_admin')
try:
 good('CREATE SCHEMA extensions;CREATE EXTENSION postgis WITH SCHEMA extensions;GRANT USAGE ON SCHEMA extensions TO postgres,authenticated,service_role;ALTER DATABASE '+database+' SET search_path=public,extensions;',user='supabase_admin')
 good(f"""CREATE SCHEMA auth;CREATE TABLE auth.users(id uuid PRIMARY KEY);
 CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql STABLE AS $q$ SELECT coalesce(nullif(current_setting('request.jwt.claims',true),''),'{{}}')::jsonb $q$;
 CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $q$ SELECT (auth.jwt()->>'sub')::uuid $q$;
 CREATE TABLE organizations(id uuid PRIMARY KEY,active boolean DEFAULT true,suspended boolean DEFAULT false);
 CREATE TABLE org_members(org_id uuid,user_id uuid,is_active boolean,role text);
 CREATE TABLE memberships(org_id uuid,user_id uuid,revoked_at timestamptz,role text,is_default boolean,created_at timestamptz);
 CREATE TABLE geofences(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),org_id uuid NOT NULL REFERENCES organizations(id),user_id uuid,name text NOT NULL,active boolean DEFAULT true,
 geom extensions.geometry NOT NULL,geojson jsonb,polygon_geojson jsonb,lat float8,lng float8,radius_m int DEFAULT 100,bbox float8[],is_default boolean DEFAULT false,
 source_geocerca_id uuid,created_at timestamptz DEFAULT now(),updated_at timestamptz DEFAULT now(),created_by uuid,updated_by uuid,description text);
 CREATE TABLE geocercas(id uuid PRIMARY KEY,org_id uuid,name text,nombre text,active boolean,activo boolean,activa boolean,is_deleted boolean,
 geojson jsonb,polygon jsonb,geom jsonb,geometry jsonb,radius_m int,usuario_id uuid,created_by uuid,updated_by uuid,descripcion text,created_at timestamptz,updated_at timestamptz);
 GRANT USAGE ON SCHEMA public,auth TO authenticated,service_role;
 GRANT SELECT,INSERT,UPDATE,DELETE ON geofences,geocercas TO authenticated,service_role;
 GRANT SELECT ON organizations,org_members,memberships TO authenticated,service_role;
 INSERT INTO organizations(id) VALUES('{org}'),('{other}');INSERT INTO auth.users VALUES('{actor}'),('{tracker}');
 INSERT INTO org_members VALUES('{org}','{actor}',true,'owner'),('{org}','{tracker}',true,'tracker');
 INSERT INTO memberships VALUES('{org}','{actor}',null,'owner',true,now());""")
 # Match pg_dump restoration: preserve even preexisting bodies that fail at execution.
 good('SET check_function_bodies=off;'+(repo/'supabase/verification/coverage_history_stage3db_live_functions.sql').read_text(encoding='utf-8-sig'))
 good('''CREATE TRIGGER geofences_before_set_geom BEFORE INSERT OR UPDATE OF geojson,polygon_geojson,lat,lng,radius_m ON geofences FOR EACH ROW EXECUTE FUNCTION tg_geofences_set_geom();
 CREATE TRIGGER geofences_before_set_default BEFORE INSERT OR UPDATE OF is_default,active,org_id ON geofences FOR EACH ROW EXECUTE FUNCTION tg_geofences_before_set_default();
 CREATE TRIGGER geofences_after_ensure_default AFTER INSERT OR DELETE OR UPDATE OF is_default,active,org_id ON geofences FOR EACH ROW EXECUTE FUNCTION tg_geofences_after_ensure_default();
 CREATE TRIGGER geocercas_after_sync AFTER INSERT OR UPDATE ON geocercas FOR EACH ROW EXECUTE FUNCTION tg_geocercas_after_sync();
 CREATE TRIGGER geocercas_after_delete_sync AFTER DELETE ON geocercas FOR EACH ROW EXECUTE FUNCTION tg_geocercas_after_delete_sync();''')
 good(add(fence));good(foundation)
 # Existing function sets search_path=public while PostGIS lives in extensions.
 legacy_insert=f"INSERT INTO geocercas(id,org_id,name,geojson,created_by) VALUES('{legacy}','{org}','Legacy source',{poly},'{actor}');"
 bad('preexisting legacy PostGIS search path failure reproduced',legacy_insert,'42704')
 good("CREATE OR REPLACE FUNCTION public.geojson_to_geom_4326_any(p jsonb) RETURNS extensions.geometry LANGUAGE plpgsql AS $$ BEGIN RETURN NULL;END $$;")
 bad('changed legacy body prevents unreviewed overwrite',migration,'P0001')
 check('failed source guard leaves no activation',good("select to_regclass('operation_coverage_history_private.activation') is null;")=='t')
 good('SET check_function_bodies=off;'+(repo/'supabase/verification/coverage_history_stage3db_live_functions.sql').read_text(encoding='utf-8-sig'))
 invalid=str(uuid.uuid4());good(add(invalid,name="repeat('x',1001)"))
 bad('invalid baseline fails atomically',migration,'23514')
 check('failed baseline retains empty history',good('select count(*) from operation_geofence_versions;')=='0')
 good(f"DELETE FROM geofences WHERE id='{invalid}';")
 good(migration)
 check('all qualified conversion paths have empty search path',good("select bool_and(proconfig=array['search_path=\"\"']) from pg_proc where oid in ('public.geojson_to_geom_4326_any(jsonb)'::regprocedure,'public.tg_geofences_set_geom()'::regprocedure,'public.sync_geocerca_to_geofence(uuid)'::regprocedure);")=='t')
 check('capture definer private and fixed path',good("select prosecdef and proconfig=array['search_path=\"\"'] from pg_proc where oid='operation_coverage_history_private.capture_geofence_change()'::regprocedure;")=='t')
 check('activation RLS no policies',good("select relrowsecurity and not exists(select 1 from pg_policy where polrelid=c.oid) from pg_class c where oid='operation_coverage_history_private.activation'::regclass;")=='t')
 check('activation baseline count',good('select baseline_count from operation_coverage_history_private.activation;')=='1')
 check('activation baseline source and unknown actor',latest()['version']==1 and latest()['actor_id'] is None)
 check('baseline not backdated',good('select bool_and(v.observed_at>=a.activated_at) from operation_geofence_versions v cross join operation_coverage_history_private.activation a;')=='t')
 check('source hole preserved',good('select extensions.ST_NumInteriorRings(extensions.ST_GeometryN(geom,1)) from operation_geofence_versions;')=='1')
 good(f"UPDATE geofences SET description='untracked',updated_by='{tracker}',is_default=true WHERE id='{fence}';")
 check('irrelevant metadata no duplicate',total()==1)
 good(jwt()+f"UPDATE geofences SET name='Renamed',updated_by='{tracker}' WHERE id='{fence}';",user='supabase_admin')
 check('authenticated actor comes from JWT not audit field',latest()['actor_id']==actor and latest()['version']==2)
 before=total();bad('tracker cannot mutate tracked source',jwt(user=tracker)+f"UPDATE geofences SET name='Forbidden' WHERE id='{fence}';",'42501',user='supabase_admin')
 check('failed source and version atomic',good(f"select name from geofences where id='{fence}';")=='Renamed' and total()==before)
 bad('missing authenticated subject rejected',"SET ROLE authenticated; SET request.jwt.claims='{}';"+f"UPDATE geofences SET name='No actor' WHERE id='{fence}';",'42501',user='supabase_admin')
 bad('cross organization actor cannot create source',jwt()+add(org_id=f"'{other}'"),'42501',user='supabase_admin')
 for label,change,reset in [('revoked manager','UPDATE memberships SET revoked_at=now();','UPDATE memberships SET revoked_at=null;'),('inactive manager','UPDATE org_members SET is_active=false;','UPDATE org_members SET is_active=true;'),('suspended org','UPDATE organizations SET suspended=true;','UPDATE organizations SET suspended=false;')]:
  good(change);bad(label,jwt()+f"UPDATE geofences SET name='Denied' WHERE id='{fence}';",'42501',user='supabase_admin');good(reset)
 good(jwt('service_role')+f"UPDATE geofences SET name='Server mutation',updated_by='{actor}' WHERE id='{fence}';",user='supabase_admin')
 check('service actor remains unknown',latest()['actor_id'] is None)
 good(f"UPDATE geofences SET active=false WHERE id='{fence}';")
 check('deactivation snapshot',latest()['active'] is False and latest()['event_kind']=='observed')
 good(f"UPDATE geofences SET active=true WHERE id='{fence}';")
 check('reactivation snapshot',latest()['active'] is True)
 before=total();good('BEGIN;'+f"UPDATE geofences SET name='Rolled back' WHERE id='{fence}';ROLLBACK;")
 check('rollback removes attempted source and history',total()==before and latest()['name']=='Server mutation')
 bad('invalid geometry aborts source',f"UPDATE geofences SET geom=extensions.ST_GeomFromText('POLYGON((0 0,2 2,2 0,0 2,0 0))',4326) WHERE id='{fence}';",'23514')
 check('invalid geometry leaves history unchanged',total()==before)
 bad('org reassignment rejected',f"UPDATE geofences SET org_id='{other}' WHERE id='{fence}';",'22023')
 bad('UUID reassignment rejected',f"UPDATE geofences SET id=gen_random_uuid() WHERE id='{fence}';",'22023')
 bad('source truncate rejected','TRUNCATE geofences;','55000')
 otherfence=str(uuid.uuid4());good(add(otherfence,name="'Another source'"));check('new insert captured',total(otherfence)==1)
 good(f"UPDATE geofences SET geojson=extensions.ST_AsGeoJSON(extensions.ST_Buffer(extensions.ST_SetSRID(extensions.ST_MakePoint(1,1),4326)::extensions.geography,50)::extensions.geometry)::jsonb,polygon_geojson=NULL WHERE id='{otherfence}';")
 check('converted circle captures resulting polygon',total(otherfence)==2 and good(f"select geometry_sha256=encode(sha256(extensions.ST_AsEWKB(g.geom)),'hex') from operation_geofence_versions v join geofences g on g.id=v.geofence_id where g.id='{otherfence}' order by version desc limit 1;")=='t')
 # Test the actual legacy bridge definitions, not a handwritten mirror.
 good(jwt()+legacy_insert,user='supabase_admin')
 legacy_fence=good(f"select id from geofences where source_geocerca_id='{legacy}';")
 check('legacy create captured',total(legacy_fence)==1)
 check('authenticated identity survives legacy definer bridge',latest(legacy_fence)['actor_id']==actor)
 good(f"UPDATE geocercas SET name='Legacy renamed' WHERE id='{legacy}';")
 check('legacy rename captured',latest(legacy_fence)['name']=='Legacy renamed' and total(legacy_fence)==2)
 good(f"DELETE FROM geocercas WHERE id='{legacy}';")
 check('legacy delete records actual soft deactivation',latest(legacy_fence)['active'] is False and latest(legacy_fence)['event_kind']=='observed')
 count=total(otherfence);good(f"DELETE FROM geofences WHERE id='{otherfence}';")
 check('hard delete tombstone retained',total(otherfence)==count+1 and latest(otherfence)['event_kind']=='deleted')
 good(add(otherfence,name="'Recreated source'"));check('recreated UUID follows tombstone chain',latest(otherfence)['event_kind']=='observed' and latest(otherfence)['version']==count+2)
 with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
  results=list(pool.map(lambda n:run('BEGIN;'+f"UPDATE geofences SET name='Concurrent {n}' WHERE id='{fence}';SELECT pg_sleep(0.2);COMMIT;"),range(2)))
 check('concurrent same source updates serialize',all(r.returncode==0 for r in results))
 check('all chains contiguous',good('select bool_and(n=maxv) from (select count(*) n,max(version) maxv from operation_geofence_versions group by org_id,geofence_id) s;')=='t')
 check('all live rows match latest snapshot',good("select bool_and(v.event_kind='observed' and v.name=g.name and v.active is not distinct from g.active and extensions.ST_AsEWKB(v.geom)=extensions.ST_AsEWKB(g.geom)) from geofences g join lateral (select * from operation_geofence_versions where geofence_id=g.id and org_id=g.org_id order by version desc limit 1) v on true;")=='t')
 for role in ['anon','authenticated','service_role']:
  for statement in ['SELECT * FROM operation_geofence_versions;','INSERT INTO operation_geofence_versions DEFAULT VALUES;','SELECT * FROM operation_coverage_history_private.activation;','SELECT operation_coverage_history_private.capture_geofence_change();']:
   bad(role+' denied '+statement.split()[0],'SET ROLE '+role+';'+statement,'42501',user='supabase_admin')
 bad('foundation rollback still refuses snapshots',(repo/'supabase/verification/coverage_history_stage3da_rollback.sql').read_text(encoding='utf-8-sig'),'P0001')
 before=int(good('select count(*) from operation_geofence_versions;'));good(stop)
 check('stop retains snapshots and records boundary',good('select stopped_at is not null from operation_coverage_history_private.activation;')=='t' and int(good('select count(*) from operation_geofence_versions;'))==before)
 good(f"UPDATE geofences SET name='After stop' WHERE id='{fence}';")
 check('stop ends observation without claiming continuity',int(good('select count(*) from operation_geofence_versions;'))==before)
 bad('silent reactivation forbidden',migration,'P0001')
 output=repo.parents[1]/'outputs/GEOFIELD_COVERAGE_STAGE3DB_LOCAL.json'
 output.write_text(json.dumps({'engine':'isolated PostgreSQL 17 / PostGIS 3.3.7','checks':checks,'passed':len(checks),'legacy_fixture':'actual Preview trigger/function bodies; only 3 migration qualification fixes'},indent=2),encoding='utf-8')
 print(json.dumps({'passed':len(checks),'evidence':str(output)}))
finally:
 assert re.fullmatch(r'coverage3db_test_[a-f0-9]{10}',database)
 good('DROP DATABASE '+database+' WITH (FORCE);',db='postgres',user='supabase_admin')
