"""Only pending native PostgreSQL/PostGIS integration; no approved suites rerun."""
from pathlib import Path
import subprocess,json,uuid,hashlib,time
R=Path(__file__).resolve().parents[2]
base=(R/'outputs/GPS_NATIVE_WSL_PATH.txt').read_text().strip()
assert base.startswith('/home/pmuno/.cache/geofield-gps-native.') and '..' not in base
prefix=base+'/root';bin=prefix+'/usr/lib/postgresql/17/bin';cluster=base+'/cluster-'+uuid.uuid4().hex[:8];socket=cluster+'/socket';port='55439'
env=['env','LD_LIBRARY_PATH='+prefix+'/usr/lib/x86_64-linux-gnu:'+prefix+'/lib/x86_64-linux-gnu']
M=R/'supabase/migrations/20261230131000_gps_read_isolation_preview.sql'
before_hash=hashlib.sha256(M.read_bytes()).hexdigest();checks=[];started=False
O='10000000-0000-4000-8000-000000000001';X='10000000-0000-4000-8000-000000000002';U='20000000-0000-4000-8000-000000000001';V='20000000-0000-4000-8000-000000000002';A='20000000-0000-4000-8000-000000000003';F='30000000-0000-4000-8000-000000000001'
def w(args,input=None,timeout=30):
 return subprocess.run(['wsl','-d','Ubuntu','--exec']+args,input=input,text=True,capture_output=True,timeout=timeout)
def must(p):
 if p.returncode:raise RuntimeError(p.stderr or p.stdout)
 return p.stdout.strip()
def run(q):return w(env+[bin+'/psql','-XqAt','-h',socket,'-p',port,'-U','postgres','-d','postgres','-v','ON_ERROR_STOP=1'],q)
def sql(q):return must(run(q))
def ok(name,value):
 checks.append({'name':name,'passed':bool(value)});print(('PASS ' if value else 'FAIL ')+name,flush=True)
 if not value:raise AssertionError(name)
def count(query,actor):return sql(f"SET request.jwt.claim.sub='{actor}';SET ROLE authenticated;"+query)
try:
 must(w(['mkdir','-p',socket]))
 must(w(['sh','-lc','test -f "$1/usr/share/postgresql/17/extension/postgis.control" || ln -s postgis-3.control "$1/usr/share/postgresql/17/extension/postgis.control"','_',prefix]))
 must(w(env+[bin+'/initdb','-D',cluster+'/data','-L',prefix+'/usr/share/postgresql/17','-A','trust','-U','postgres','--no-locale','-E','UTF8']))
 must(w(env+[bin+'/pg_ctl','-D',cluster+'/data','-l',cluster+'/postgres.log','-o','-c listen_addresses= -c unix_socket_directories='+socket+' -c unix_socket_permissions=0700 -p '+port,'-w','start']));started=True
 sql('CREATE EXTENSION postgis;')
 versions=json.loads(sql("SELECT json_build_object('postgres',version(),'major',current_setting('server_version_num')::int/10000,'postgis',postgis_full_version());"))
 ok('native PostgreSQL 17 and real PostGIS available',versions['major']==17 and 'POSTGIS=' in versions['postgis'])
 exec('sql("CREATE ROLE anon;CREATE ROLE authenticated;CREATE ROLE service_role BYPASSRLS;CREATE SCHEMA auth;CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$SELECT nullif(current_setting(\'request.jwt.claim.sub\',true),\'\')::uuid$$;GRANT USAGE ON SCHEMA auth TO authenticated;CREATE TABLE organizations(id uuid PRIMARY KEY,active boolean DEFAULT true,suspended boolean DEFAULT false);CREATE TABLE memberships(org_id uuid,user_id uuid,role text,revoked_at timestamptz);CREATE TABLE org_members(org_id uuid,user_id uuid,role text,is_active boolean);CREATE SCHEMA gps_ingestion_private;CREATE TABLE gps_ingestion_private.org_policy(enabled boolean,lifecycle_mode text);CREATE TABLE geofences(id uuid PRIMARY KEY,org_id uuid);")\nsql(f"INSERT INTO organizations(id) VALUES(\'{O}\'),(\'{X}\');INSERT INTO geofences VALUES(\'{F}\',\'{O}\');INSERT INTO memberships VALUES(\'{O}\',\'{U}\',\'tracker\',NULL),(\'{O}\',\'{A}\',\'owner\',NULL),(\'{X}\',\'{A}\',\'tracker\',NULL);INSERT INTO org_members VALUES(\'{O}\',\'{U}\',\'tracker\',true),(\'{O}\',\'{A}\',\'owner\',true),(\'{X}\',\'{A}\',\'tracker\',true);")\ntables=[\'tracker_positions\',\'positions\',\'tracker_latest\',\'tracker_logs\',\'tracker_locations\',\'tracker_positions_legacy\',\'tracker_geofence_events\',\'hardware_observations\']\nfor t in tables:\n cols=\'org_id uuid,user_id uuid\'\n if t==\'tracker_logs\':cols=\'org_id uuid,tenant_id uuid,user_id text\'\n if t in [\'tracker_locations\',\'hardware_observations\']:cols=\'org_id uuid,tracker_id uuid\'\n if t==\'tracker_positions_legacy\':cols=\'geocerca_id uuid REFERENCES geofences(id),user_id uuid\'\n sql(f\'CREATE TABLE {t}(id uuid DEFAULT gen_random_uuid(),{cols});ALTER TABLE {t} ENABLE ROW LEVEL SECURITY;CREATE POLICY permissive_old ON {t} FOR SELECT TO authenticated,anon USING(true);GRANT SELECT ON {t} TO authenticated,anon,service_role;\')\n for org,user in [(O,U),(O,V),(X,A),(X,V)]:\n  vals=f"\'{org}\',\'{user}\'"\n  if t==\'tracker_logs\':vals=f"\'{org}\',\'{org}\',\'{user}\'"\n  if t==\'tracker_positions_legacy\':\n   if org==X:continue\n   vals=f"\'{F}\',\'{user}\'"\n  sql(f\'INSERT INTO {t} VALUES(gen_random_uuid(),{vals});\')\nsql(\'ALTER TABLE tracker_positions ADD COLUMN personal_id uuid,ADD COLUMN lat float8 DEFAULT 0,ADD COLUMN lng float8 DEFAULT 0,ADD COLUMN accuracy float8,ADD COLUMN speed float8,ADD COLUMN heading float8,ADD COLUMN battery integer,ADD COLUMN source text,ADD COLUMN recorded_at timestamptz DEFAULT now(),ADD COLUMN created_at timestamptz DEFAULT now();\')\nsource=(R/\'supabase/migrations/20261229204848_evolution_4b_lifecycle_preview.sql\').read_text()\nhelper=source[source.index(\'CREATE FUNCTION gps_ingestion_private.lifecycle_manager\'):source.index(\'$guard$;\')+len(\'$guard$;\')]\nstart=source.index(\'CREATE FUNCTION public.read_tracking_latest_preview\');end=source.index(\'END $read$;\',start)+len(\'END $read$;\')\nsql(helper+source[start:end]+"REVOKE ALL ON FUNCTION public.read_tracking_latest_preview(uuid,uuid,integer,uuid) FROM PUBLIC,anon,authenticated;GRANT EXECUTE ON FUNCTION public.read_tracking_latest_preview(uuid,uuid,integer,uuid) TO service_role;")\nsql(\'CREATE VIEW gps_test_view AS SELECT * FROM tracker_positions;CREATE VIEW gps_test_nested AS SELECT * FROM gps_test_view;GRANT SELECT ON gps_test_view,gps_test_nested TO authenticated;CREATE FUNCTION public.get_test_route() RETURNS SETOF tracker_positions LANGUAGE sql AS $$ SELECT * FROM tracker_positions $$;GRANT EXECUTE ON FUNCTION get_test_route() TO authenticated;\')\n',globals())
 sql("ALTER TABLE geofences ADD COLUMN geom geometry(Polygon,4326);UPDATE geofences SET geom=ST_GeomFromText('POLYGON((0 0,1 0,1 1,0 1,0 0))',4326);")
 original=sql("SELECT md5(jsonb_build_object('points',(SELECT jsonb_agg(to_jsonb(p) ORDER BY id) FROM tracker_positions p),'fences',(SELECT jsonb_agg(to_jsonb(g) ORDER BY id) FROM geofences g))::text);")
 sql("SET geofield.preview_project_ref='mujwsfhkocsuuahlrssn';"+M.read_text())
 ok('definitive migration compiles atomically with eight mandatory guards',sql("SELECT count(*) FROM pg_policy WHERE polname='gps_read_scope_guard' AND NOT polpermissive;")=='8')
 tracker=count(f"SELECT count(*) FILTER (WHERE user_id='{U}' AND org_id='{O}'),count(*) FILTER (WHERE user_id<>'{U}'),count(*) FILTER (WHERE org_id<>'{O}') FROM tracker_positions;",U)
 admin=count(f"SELECT count(*) FILTER (WHERE org_id='{O}'),count(*) FILTER (WHERE org_id='{X}' AND user_id<>'{A}') FROM tracker_positions;",A)
 ok('native tracker/admin row scope enforced by database',tracker=='1|0|0' and admin=='2|0')
 view=count('SELECT count(*) FROM gps_test_nested;',U)
 page=json.loads(sql(f"SET ROLE service_role;SELECT public.read_tracking_latest_preview('{O}','{A}',1,NULL);"))
 ok('native nested view and unchanged 4B RPC preserve legitimate readers',view=='1' and len(page['items'])==1 and page['org_id']==O and page['actor_id']==A)
 denied=run(f"SET ROLE service_role;SELECT public.read_tracking_latest_preview('{O}','{U}',1,NULL);")
 ok('native administrative RPC rejects tracker without returning a page',denied.returncode!=0 and 'forbidden' in denied.stderr)
 sql(f"UPDATE org_members SET is_active=false WHERE user_id='{U}';")
 ok('revocation visible on a separate native connection',count('SELECT count(*) FROM positions;',U)=='0')
 sql(f"UPDATE org_members SET is_active=true WHERE user_id='{U}';")
 legacy=count('SELECT count(*) FROM tracker_positions_legacy;',U)
 geometry=sql("SELECT ST_SRID(geom),ST_IsValid(geom),ST_Area(geom) FROM geofences;")
 current=sql("SELECT md5(jsonb_build_object('points',(SELECT jsonb_agg(to_jsonb(p) ORDER BY id) FROM tracker_positions p),'fences',(SELECT jsonb_agg(to_jsonb(g) ORDER BY id) FROM geofences g))::text);")
 ok('PostGIS geometry, legacy access and original data remain intact',original==current and legacy=='1' and geometry=='4326|t|1')
 sql('GRANT SELECT(id) ON tracker_positions TO authenticated;')
 sql("SET geofield.preview_project_ref='mujwsfhkocsuuahlrssn';"+(R/'supabase/verification/gps_read_isolation_stop.sql').read_text())
 stopped=run(f"SET request.jwt.claim.sub='{U}';SET ROLE authenticated;SELECT id FROM tracker_positions;")
 ok('native safe rollback blocks direct and column reads without dropping data',stopped.returncode!=0 and sql('SELECT count(*) FROM tracker_positions;')=='4' and sql("SELECT count(*) FROM pg_policy WHERE polname='gps_read_scope_guard';")=='8')
 ok('functional migration unchanged',hashlib.sha256(M.read_bytes()).hexdigest()==before_hash)
 result={'versions':versions,'checks':checks,'passed':len(checks),'approved_suites_rerun':False,'remote_sql':False,'migration_sha256':before_hash,'existing_data_or_volumes_removed':False,'cluster':'new synthetic temporary cluster, unix socket only'}
 (R/'docs/verification/GPS_READ_ISOLATION_NATIVE_RESULTS.json').write_text(json.dumps(result,indent=2))
finally:
 if started:
  p=w(env+[bin+'/pg_ctl','-D',cluster+'/data','-m','fast','-w','stop']);print('NEW_CLUSTER_STOPPED='+str(p.returncode==0),flush=True)
