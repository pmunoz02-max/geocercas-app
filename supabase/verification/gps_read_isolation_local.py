"""Synthetic PostgreSQL only. No network, remote data or coordinates."""
import subprocess,time,uuid,json,sys
from pathlib import Path
R=Path(__file__).resolve().parents[2];C='gps-read-'+uuid.uuid4().hex[:8];checks=[];engine='docker-postgres-17.6.1.063';version=None
O='10000000-0000-4000-8000-000000000001';X='10000000-0000-4000-8000-000000000002';U='20000000-0000-4000-8000-000000000001';V='20000000-0000-4000-8000-000000000002';A='20000000-0000-4000-8000-000000000003';F='30000000-0000-4000-8000-000000000001'
embedded='--pglite' in sys.argv
bridge=None
def run(q):
 if embedded:
  bridge.stdin.write(json.dumps({'sql':q})+'\n');bridge.stdin.flush();v=json.loads(bridge.stdout.readline());return subprocess.CompletedProcess([],0 if v['ok'] else 1,v.get('value',''),v.get('error',''))
 return subprocess.run(['docker','exec','-i',C,'psql','-XqAt','-h','/tmp','-U','postgres','-v','ON_ERROR_STOP=1'],input=q,text=True,capture_output=True,timeout=30)
def sql(q):
 p=run(q)
 if p.returncode:raise RuntimeError(p.stderr)
 return p.stdout.strip()
def ok(n,v):
 checks.append({'name':n,'passed':bool(v)});print(('PASS ' if v else 'FAIL ')+n,flush=True)
 if not v:raise AssertionError(n)
def read(t,actor=U):return sql(f"SET request.jwt.claim.sub='{actor}';SET ROLE authenticated;SELECT count(*) FROM {t};")
try:
 if embedded:
  bridge=subprocess.Popen(['node',str(R/'supabase/verification/gps_read_pglite.mjs')],stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True)
  ready=json.loads(bridge.stdout.readline());version=ready['version'];engine='pglite-postgres-wasm';print(ready,flush=True)
 else:
  subprocess.run(['docker','run','-d','--name',C,'--pull','never','--network','none','--memory','768m','--pids-limit','128','--user','postgres','--entrypoint','sh','--tmpfs','/tmp:rw,mode=1777','public.ecr.aws/supabase/postgres:17.6.1.063','-c','initdb -D /tmp/gps-pg --auth=trust >/tmp/init.log && exec postgres -D /tmp/gps-pg -c listen_addresses= -c unix_socket_directories=/tmp'],check=True,capture_output=True,timeout=25)
  for i in range(100):
   if subprocess.run(['docker','exec',C,'pg_isready','-h','/tmp','-U','postgres'],capture_output=True).returncode==0:break
   time.sleep(.2)
 if not embedded:version=sql('SELECT version();')
 sql("CREATE ROLE anon;CREATE ROLE authenticated;CREATE ROLE service_role BYPASSRLS;CREATE SCHEMA auth;CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;GRANT USAGE ON SCHEMA auth TO authenticated;CREATE TABLE organizations(id uuid PRIMARY KEY,active boolean DEFAULT true,suspended boolean DEFAULT false);CREATE TABLE memberships(org_id uuid,user_id uuid,role text,revoked_at timestamptz);CREATE TABLE org_members(org_id uuid,user_id uuid,role text,is_active boolean);CREATE SCHEMA gps_ingestion_private;CREATE TABLE gps_ingestion_private.org_policy(enabled boolean,lifecycle_mode text);CREATE TABLE geofences(id uuid PRIMARY KEY,org_id uuid);")
 sql(f"INSERT INTO organizations(id) VALUES('{O}'),('{X}');INSERT INTO geofences VALUES('{F}','{O}');INSERT INTO memberships VALUES('{O}','{U}','tracker',NULL),('{O}','{A}','owner',NULL),('{X}','{A}','tracker',NULL);INSERT INTO org_members VALUES('{O}','{U}','tracker',true),('{O}','{A}','owner',true),('{X}','{A}','tracker',true);")
 tables=['tracker_positions','positions','tracker_latest','tracker_logs','tracker_locations','tracker_positions_legacy','tracker_geofence_events','hardware_observations']
 for t in tables:
  cols='org_id uuid,user_id uuid'
  if t=='tracker_logs':cols='org_id uuid,tenant_id uuid,user_id text'
  if t in ['tracker_locations','hardware_observations']:cols='org_id uuid,tracker_id uuid'
  if t=='tracker_positions_legacy':cols='geocerca_id uuid REFERENCES geofences(id),user_id uuid'
  sql(f'CREATE TABLE {t}(id uuid DEFAULT gen_random_uuid(),{cols});ALTER TABLE {t} ENABLE ROW LEVEL SECURITY;CREATE POLICY permissive_old ON {t} FOR SELECT TO authenticated,anon USING(true);GRANT SELECT ON {t} TO authenticated,anon,service_role;')
  for org,user in [(O,U),(O,V),(X,A),(X,V)]:
   vals=f"'{org}','{user}'"
   if t=='tracker_logs':vals=f"'{org}','{org}','{user}'"
   if t=='tracker_positions_legacy':
    if org==X:continue
    vals=f"'{F}','{user}'"
   sql(f'INSERT INTO {t} VALUES(gen_random_uuid(),{vals});')
 sql('ALTER TABLE tracker_positions ADD COLUMN personal_id uuid,ADD COLUMN lat float8 DEFAULT 0,ADD COLUMN lng float8 DEFAULT 0,ADD COLUMN accuracy float8,ADD COLUMN speed float8,ADD COLUMN heading float8,ADD COLUMN battery integer,ADD COLUMN source text,ADD COLUMN recorded_at timestamptz DEFAULT now(),ADD COLUMN created_at timestamptz DEFAULT now();')
 source=(R/'supabase/migrations/20261229204848_evolution_4b_lifecycle_preview.sql').read_text()
 helper=source[source.index('CREATE FUNCTION gps_ingestion_private.lifecycle_manager'):source.index('$guard$;')+len('$guard$;')]
 start=source.index('CREATE FUNCTION public.read_tracking_latest_preview');end=source.index('END $read$;',start)+len('END $read$;')
 sql(helper+source[start:end]+"REVOKE ALL ON FUNCTION public.read_tracking_latest_preview(uuid,uuid,integer,uuid) FROM PUBLIC,anon,authenticated;GRANT EXECUTE ON FUNCTION public.read_tracking_latest_preview(uuid,uuid,integer,uuid) TO service_role;")
 sql('CREATE VIEW gps_test_view AS SELECT * FROM tracker_positions;CREATE VIEW gps_test_nested AS SELECT * FROM gps_test_view;GRANT SELECT ON gps_test_view,gps_test_nested TO authenticated;CREATE FUNCTION public.get_test_route() RETURNS SETOF tracker_positions LANGUAGE sql AS $$ SELECT * FROM tracker_positions $$;GRANT EXECUTE ON FUNCTION get_test_route() TO authenticated;')
 ok('baseline permissive same-org leak reproduced',sql(f"SET request.jwt.claim.sub='{U}';SET ROLE authenticated;SELECT count(*) FROM tracker_positions WHERE org_id='{O}' AND user_id<>'{U}';")=='1')
 m=(R/'supabase/migrations/20261230131000_gps_read_isolation_preview.sql').read_text()
 ok('project interlock rejects wrong install',run(m).returncode!=0)
 sql('CREATE FUNCTION public.get_unsafe_gps() RETURNS SETOF tracker_positions LANGUAGE sql SECURITY DEFINER AS $$SELECT * FROM tracker_positions$$;')
 ok('exposed privileged reader blocks installation',run("SET geofield.preview_project_ref='mujwsfhkocsuuahlrssn';"+m).returncode!=0)
 sql('DROP FUNCTION get_unsafe_gps();')
 before=sql('SELECT md5(jsonb_agg(to_jsonb(t) ORDER BY id)::text) FROM tracker_positions t;')
 sql("SET geofield.preview_project_ref='mujwsfhkocsuuahlrssn';"+m)
 for t in tables:
  ok(t+' tracker own rows only',read(t)==('0' if t=='hardware_observations' else '1'))
  ok(t+' admin authorized organization only',read(t,A)==('2' if t in ['hardware_observations','tracker_positions_legacy'] else '3'))
  ok(t+' anonymous denied',run(f'SET ROLE anon;SELECT * FROM {t};').returncode!=0)
 sql(f"INSERT INTO tracker_logs VALUES(gen_random_uuid(),NULL,'{O}','{U}'),(gen_random_uuid(),'{O}','{X}','{U}');")
 ok('legacy tenant-only logs retain explicit scope',read('tracker_logs')=='2')
 ok('contradictory org and tenant aliases denied',sql(f"SET request.jwt.claim.sub='{U}';SET ROLE authenticated;SELECT count(*) FROM tracker_logs WHERE org_id<>tenant_id;")=='0')
 ok('admin in one org does not administer another',sql(f"SET request.jwt.claim.sub='{A}';SET ROLE authenticated;SELECT count(*) FROM tracker_positions WHERE org_id='{X}' AND user_id<>'{A}';")=='0')
 for t in ['gps_test_view','gps_test_nested','get_test_route()']:ok(t+' preserves underlying RLS',read(t)=='1')
 ok('actual 4B RPC preserves authorized administrative map read',sql(f"SET ROLE service_role;SELECT jsonb_array_length(public.read_tracking_latest_preview('{O}','{A}',1,NULL)->'items');")=='1')
 ok('actual 4B RPC rejects tracker actor',run(f"SET ROLE service_role;SELECT public.read_tracking_latest_preview('{O}','{U}',1,NULL);").returncode!=0)
 ok('actual 4B RPC rejects direct tracker execution',run(f"SET request.jwt.claim.sub='{U}';SET ROLE authenticated;SELECT public.read_tracking_latest_preview('{O}','{U}',1,NULL);").returncode!=0)
 ok('actual 4B RPC rejects admin acting in tracker org',run(f"SET ROLE service_role;SELECT public.read_tracking_latest_preview('{X}','{A}',1,NULL);").returncode!=0)
 sql(f"UPDATE memberships SET revoked_at=now() WHERE user_id='{U}';")
 ok('membership revocation immediate',read('tracker_positions')=='0')
 sql(f"UPDATE memberships SET revoked_at=NULL WHERE user_id='{U}';UPDATE org_members SET is_active=false WHERE user_id='{U}';")
 ok('second membership revocation immediate',read('positions')=='0')
 sql(f"UPDATE org_members SET is_active=true;UPDATE organizations SET suspended=true WHERE id='{O}';")
 ok('suspended org denied',read('tracker_positions',A)=='1')
 sql('UPDATE organizations SET suspended=false;')
 ok('invalid text identity cannot throw or grant',sql(f"SET request.jwt.claim.sub='{U}';SET ROLE authenticated;SELECT gps_read_private.allowed('{O}','not-uuid');")=='f')
 sql(f"UPDATE memberships SET role='unknown' WHERE user_id='{U}';")
 ok('unknown role rejected',read('tracker_positions')=='0')
 sql(f"UPDATE memberships SET role='tracker' WHERE user_id='{U}';UPDATE org_members SET role='admin' WHERE user_id='{U}';")
 ok('conflicting membership roles rejected',read('tracker_positions')=='0')
 sql(f"UPDATE org_members SET role='tracker' WHERE user_id='{U}';UPDATE organizations SET active=false WHERE id='{O}';")
 ok('inactive organization rejects own history',read('tracker_positions_legacy')=='0')
 sql('UPDATE organizations SET active=true;')
 sql('CREATE POLICY future_permissive ON tracker_positions FOR SELECT TO authenticated USING(true);')
 ok('future permissive policy cannot bypass mandatory guard',read('tracker_positions')=='1')
 ok('UUID text case follows PostgreSQL identity',sql(f"SET request.jwt.claim.sub='{U}';SET ROLE authenticated;SELECT gps_read_private.allowed('{O}',upper('{U}'));")=='t')
 ok('null tenant rejected',sql(f"SET request.jwt.claim.sub='{U}';SET ROLE authenticated;SELECT gps_read_private.allowed(NULL,'{U}');")=='f')
 ok('source originals unchanged',before==sql('SELECT md5(jsonb_agg(to_jsonb(t) ORDER BY id)::text) FROM tracker_positions t;'))
 ok('trusted service reader retained',sql('SET ROLE service_role;SELECT count(*) FROM tracker_positions;')=='4')
 sql('GRANT SELECT(id) ON tracker_positions TO authenticated;')
 sql("SET geofield.preview_project_ref='mujwsfhkocsuuahlrssn';"+(R/'supabase/verification/gps_read_isolation_stop.sql').read_text())
 ok('safe rollback stops direct reads without exposing rows',run(f"SET request.jwt.claim.sub='{U}';SET ROLE authenticated;SELECT * FROM tracker_positions;").returncode!=0)
 ok('safe rollback revokes column grants too',run(f"SET request.jwt.claim.sub='{U}';SET ROLE authenticated;SELECT id FROM tracker_positions;").returncode!=0)
 ok('safe rollback keeps restrictive guards',sql("SELECT count(*) FROM pg_policy WHERE polname='gps_read_scope_guard';")=='8')
 (R/'docs/verification/GPS_READ_ISOLATION_LOCAL_RESULTS.json').write_text(json.dumps({'checks':checks,'passed':len(checks),'remote_sql':False,'synthetic':True,'engine':engine,'version':version},indent=2))
finally:
 if embedded:
  if bridge:bridge.stdin.close();bridge.wait(timeout=15)
 else:
  subprocess.run(['docker','rm','-f',C],capture_output=True,timeout=15)
