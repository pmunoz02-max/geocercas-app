"""Synthetic local GPS privacy guard verification. No remote connections."""
from pathlib import Path
import subprocess,uuid,time,json,datetime,concurrent.futures
R=Path(__file__).resolve().parents[2];C='geofield-capture-'+uuid.uuid4().hex[:8];checks=[];created=False
O='10000000-0000-4000-8000-000000000001';X='10000000-0000-4000-8000-000000000002';U='20000000-0000-4000-8000-000000000001';A='20000000-0000-4000-8000-000000000002'
F='30000000-0000-4000-8000-000000000001';ASSET='40000000-0000-4000-8000-000000000001';DEV='50000000-0000-4000-8000-000000000001';SESSION='60000000-0000-4000-8000-000000000001'
TOKEN='a'*64;origin=datetime.datetime.now(datetime.timezone.utc)-datetime.timedelta(hours=2);tick=0
M=R/'supabase/migrations/20261229210307_evolution_gps_privacy_guard_preview.sql'
base=(R/'outputs/GPS_NATIVE_WSL_PATH.txt').read_text().strip()
assert base.startswith('/home/pmuno/.cache/geofield-gps-native.') and '..' not in base
prefix=base+'/root';bin=prefix+'/usr/lib/postgresql/17/bin'
cluster=base+'/capture-'+uuid.uuid4().hex[:8];socket=cluster+'/socket';port='55441'
env=['env','LD_LIBRARY_PATH='+prefix+'/usr/lib/x86_64-linux-gnu:'+prefix+'/lib/x86_64-linux-gnu']
def w(args,input=None,timeout=40):return subprocess.run(['wsl','-d','Ubuntu','--exec']+args,input=input,text=True,capture_output=True,timeout=timeout)
def must(p):
 if p.returncode:raise RuntimeError(p.stderr or p.stdout)
 return p.stdout.strip()
def run(q):return w(env+[bin+'/psql','-XqAt','-h',socket,'-p',port,'-U','postgres','-d','postgres','-v','ON_ERROR_STOP=1','-v','VERBOSITY=verbose'],q)

def sql(q):
 p=run(q)
 if p.returncode:raise RuntimeError(p.stderr)
 return p.stdout.strip()
def ok(label,value):
 checks.append({'name':label,'passed':bool(value)});print(('PASS ' if value else 'FAIL ')+label,flush=True)
 if not value:raise AssertionError(label)
def bad(label,q,code='PT422'):
 p=run(q);ok(label,p.returncode!=0 and code in p.stderr)
def lit(v):return "'"+str(v).replace("'","''")+"'"
def sample(**kw):
 global tick;tick+=1
 return dict(lat=0,lng=0,accuracy=5,recorded_at=(origin+datetime.timedelta(seconds=tick)).isoformat(timespec='microseconds'),client_position_id=str(uuid.uuid4()),source='tracker-native-android',**kw)
def rpc(s):return "SELECT public.ingest_tracker_observation_preview('"+TOKEN+"',"+lit(json.dumps(s))+'::jsonb);'
def insert(table='tracker_positions',lat=0,lng=0,user=U,org=O):
 return f"INSERT INTO public.{table}(org_id,user_id,lat,lng,recorded_at,created_at) VALUES('{org}','{user}',{lat},{lng},'{origin.isoformat()}',now());"
try:
 must(w(['mkdir','-p',socket]))
 must(w(env+[bin+'/initdb','-D',cluster+'/data','-L',prefix+'/usr/share/postgresql/17','-A','trust','-U','postgres','--no-locale','-E','UTF8']))
 must(w(env+[bin+'/pg_ctl','-D',cluster+'/data','-l',cluster+'/postgres.log','-o','-c listen_addresses= -c unix_socket_directories='+socket+' -c unix_socket_permissions=0700 -p '+port,'-w','start']));created=True
 print('Native PostgreSQL/PostGIS fixture starting',flush=True)
 sql((R/'supabase/verification/evolution_3b_fixture.sql').read_text(encoding='utf-8'))
 sql((R/'supabase/migrations/20261229150239_evolution_3b_gps_ingestion_preview.sql').read_text(encoding='utf-8'))
 sql("ALTER ROLE service_role BYPASSRLS;CREATE SCHEMA auth;CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;CREATE TABLE org_members(org_id uuid,user_id uuid,role text,is_active boolean);")
 sql("CREATE TABLE public.trackers(id uuid PRIMARY KEY,org_id uuid,asset_kind text,active boolean,UNIQUE(org_id,id));CREATE TABLE public.tracker_devices(id uuid PRIMARY KEY,org_id uuid,active boolean,UNIQUE(org_id,id));CREATE TABLE public.tracker_device_bindings(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),org_id uuid,tracker_id uuid,device_id uuid,started_at timestamptz,ended_at timestamptz);")
 sql("CREATE TABLE public.positions(LIKE public.tracker_positions INCLUDING ALL);CREATE TABLE tracker_logs(id bigint GENERATED ALWAYS AS IDENTITY,org_id uuid,tenant_id uuid,user_id text,lat float8,lng float8,ts timestamptz DEFAULT now(),recorded_at timestamptz,geom extensions.geography(Point,4326));CREATE TABLE tracker_latest(org_id uuid,user_id text,lat float8,lng float8,ts timestamptz,geom extensions.geography(Point,4326));CREATE TABLE tracker_locations(org_id uuid,tracker_id uuid,lat float8,lng float8,created_at timestamptz);CREATE TABLE hardware_observations(org_id uuid,tracker_id uuid,device_id uuid,recorded_at timestamptz,fix_valid boolean,latitude float8,longitude float8);")
 sql(f"INSERT INTO organizations(id) VALUES('{O}'),('{X}');INSERT INTO memberships VALUES('{O}','{U}','tracker',NULL),('{O}','{A}','owner',NULL);INSERT INTO org_members VALUES('{O}','{A}','owner',true);INSERT INTO tracker_runtime_sessions VALUES('{SESSION}','{O}','{U}','{TOKEN}',true,now()+interval '1 day',NULL);INSERT INTO gps_ingestion_private.org_policy(org_id,enabled) VALUES('{O}',true);")
 sql(f"INSERT INTO geofences(id,org_id,name,geom,geojson) VALUES('{F}','{O}','SYNTHETIC',extensions.ST_Multi(extensions.ST_GeomFromText('POLYGON((-0.01 -0.01,0.01 -0.01,0.01 0.01,-0.01 0.01,-0.01 -0.01))',4326)),'{{}}');INSERT INTO asignaciones(id,org_id,user_id,geofence_id,status,start_time,end_time) VALUES(gen_random_uuid(),'{O}','{U}','{F}','active',now()-interval '3 days',now()+interval '3 days');")
 sql("CREATE TABLE tracker_positions_legacy(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),user_id uuid,geocerca_id uuid,latitude float8,longitude float8,accuracy float8,speed float8,created_at timestamptz DEFAULT now());")
 sql(f"INSERT INTO tracker_positions_legacy(user_id,latitude,longitude) VALUES('{U}',2,2);")
 sql('GRANT INSERT ON tracker_positions_legacy TO service_role;')
 legacy_before=sql('SELECT md5(jsonb_agg(to_jsonb(p) ORDER BY id)::text) FROM tracker_positions_legacy p;')
 historical=sample();historical.update(lat=2,lng=2);old_reply=json.loads(sql(rpc(historical)));old_id=old_reply['position_id'];old_receipt=old_reply['receipt_id']
 before=sql("SELECT md5(to_jsonb(p)::text) FROM tracker_positions p WHERE id="+lit(old_id)+';')
 before_receipt=sql("SELECT md5(to_jsonb(r)::text) FROM gps_ingestion_private.receipts r WHERE id="+lit(old_receipt)+';')
 sql('UPDATE gps_ingestion_private.org_policy SET enabled=false;GRANT INSERT,UPDATE ON tracker_positions TO authenticated,service_role;GRANT SELECT ON tracker_positions TO service_role;CREATE POLICY old_permissive_write ON tracker_positions FOR ALL TO authenticated USING(true) WITH CHECK(true);')
 sql("SET geofield.preview_project_ref='mujwsfhkocsuuahlrssn';"+M.read_text(encoding='utf-8'))
 # Retirement fixture extends the already certified synthetic privacy setup.
 sql("CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;ALTER TABLE tracker_positions ADD COLUMN personal_id uuid,ADD COLUMN battery integer;CREATE TABLE org_billing(org_id uuid,plan_code text);CREATE VIEW v_billing_panel AS SELECT org_id,plan_code AS effective_plan_code FROM org_billing;")
 sql((R/'supabase/migrations/20261229204848_evolution_4b_lifecycle_preview.sql').read_text(encoding='utf-8'))
 before=sql('SELECT md5(to_jsonb(p)::text) FROM tracker_positions p WHERE id='+lit(old_id)+';')
 RM=R/'supabase/migrations/20261229220104_gps_retired_capture_contract_preview.sql'
 sql("SET geofield.preview_project_ref='mujwsfhkocsuuahlrssn';"+RM.read_text(encoding='utf-8'))

 sql(f"INSERT INTO org_members VALUES('{O}','{U}','tracker',true);")
 sql(f"INSERT INTO tracker_positions(org_id,user_id,lat,lng,recorded_at,created_at) SELECT '{O}','{U}',0,0,now()-interval '1 hour'+i*interval '1 millisecond',now() FROM generate_series(1,2329) i;")
 def fingerprint():return sql("SELECT md5(string_agg(v,'|' ORDER BY v)) FROM (SELECT to_jsonb(p)::text v FROM tracker_positions p UNION ALL SELECT to_jsonb(r)::text FROM gps_ingestion_private.receipts r UNION ALL SELECT to_jsonb(e)::text FROM tracker_geofence_events e) q;")
 original=fingerprint()
 install=(R/'supabase/migrations/20261231170000_gps_capture_territorial_authorization_preview.sql').read_text(encoding='utf-8')
 target="SET geofield.preview_project_ref='mujwsfhkocsuuahlrssn';"
 bad('installation target interlock',install,'P0001');sql(target+install)
 def capture(s=None,token=TOKEN):
  if s is None:s=sample()
  s=dict(s,org_id=s.get('org_id',O),user_id=s.get('user_id',U))
  return 'SELECT public.authorize_tracker_capture_preview('+lit(token)+','+lit(json.dumps(s))+'::jsonb);'
 def grant():return json.loads(sql('SET ROLE service_role;'+capture()))
 g=grant();lease=g['offline_lease']
 ok('private verifier returns permission not receipt',g['stored'] is False and g['decision']=='inside' and 'receipt_id' not in g)
 ok('short-lived canonical polygon lease',lease['geometry']['type']=='MultiPolygon' and 0<lease['max_age_ms']<=300000 and lease['geofence_id']==F)
 ok('versions are exact authoritative row fingerprints',lease['geometry_revision']==sql("SELECT encode(sha256(convert_to(to_jsonb(g)::text,'UTF8')),'hex') FROM geofences g WHERE id="+lit(F)))
 for role in ['anon','authenticated']:
  bad(role+' cannot invoke privileged verifier','SET ROLE '+role+';'+capture(),'42501')
 bad('service cannot query private policy','SET ROLE service_role;SELECT * FROM gps_privacy_private.subjects;','42501')
 ok('security definer and empty path',sql("SELECT prosecdef AND proconfig @> ARRAY['search_path=\"\"'] FROM pg_proc WHERE oid='public.authorize_tracker_capture_preview(text,jsonb)'::regprocedure;")=='t')
 bad('invalid runtime',capture(token='b'*64),'PT401')
 for field in ['org_id','user_id']:
  bad('wrong '+field,capture(sample(**{field:X})),'PT403')
 bad('invalid UUID is normalized',capture(dict(sample(),client_position_id='invalid')),'PT422')
 bad('invalid date is normalized',capture(dict(sample(),recorded_at='invalid')),'PT422')
 bad('outside never gets local authorization',capture(dict(sample(),lat=2,lng=2)),'PT422')
 changes=[('membership revoked',"UPDATE memberships SET revoked_at=now() WHERE user_id="+lit(U),"UPDATE memberships SET revoked_at=NULL",'PT403'),
  ('runtime revoked',"UPDATE tracker_runtime_sessions SET revoked_at=now()","UPDATE tracker_runtime_sessions SET revoked_at=NULL",'PT401'),
  ('runtime expired',"UPDATE tracker_runtime_sessions SET expires_at=now()-interval '1 second'","UPDATE tracker_runtime_sessions SET expires_at=now()+interval '1 day'",'PT401'),
  ('organization suspended',"UPDATE organizations SET suspended=true WHERE id="+lit(O),"UPDATE organizations SET suspended=false",'PT403'),
  ('org member inactive',"UPDATE org_members SET is_active=false WHERE user_id="+lit(U),"UPDATE org_members SET is_active=true",'PT403'),
  ('org member wrong role',"UPDATE org_members SET role='admin' WHERE user_id="+lit(U),"UPDATE org_members SET role='tracker' WHERE user_id="+lit(U),'PT403'),
  ('assignment inactive',"UPDATE asignaciones SET status='inactive'","UPDATE asignaciones SET status='active'",'PT422'),
  ('assignment contradictory',"UPDATE asignaciones SET estado='inactive'","UPDATE asignaciones SET estado=NULL",'PT422'),
  ('assignment expired',"UPDATE asignaciones SET end_time=now()-interval '1 day'","UPDATE asignaciones SET end_time=now()+interval '3 days'",'PT422'),
  ('fence inactive',"UPDATE geofences SET active=false","UPDATE geofences SET active=true",'PT422'),
  ('privacy stopped',"UPDATE gps_privacy_private.installation_state SET block_all=true","UPDATE gps_privacy_private.installation_state SET block_all=false",'PT503')]
 for label,start,end,code in changes:sql(start);bad(label,capture(),code);sql(end)
 sql(f"INSERT INTO gps_privacy_private.subjects(org_id,subject_kind,subject_id,active) VALUES('{O}','user','{U}',false);")
 bad('inactive private subject',capture(),'PT422');sql('UPDATE gps_privacy_private.subjects SET active=true;')
 sql("UPDATE asignaciones SET start_time=now()-interval '1 minute';")
 bad('capture before assignment cannot be authorized',capture(),'PT422');sql("UPDATE asignaciones SET start_time=now()-interval '3 days';")
 sql("UPDATE asignaciones SET end_time=now()+interval '20 seconds';")
 ok('assignment expiry caps lease',0<grant()['offline_lease']['max_age_ms']<=20000);sql("UPDATE asignaciones SET end_time=now()+interval '3 days';")
 sql("UPDATE tracker_runtime_sessions SET expires_at=now()+interval '15 seconds';")
 ok('runtime expiry caps lease',0<grant()['offline_lease']['max_age_ms']<=15000);sql("UPDATE tracker_runtime_sessions SET expires_at=now()+interval '1 day';")
 first=grant()['offline_lease'];sql("UPDATE geofences SET name='synthetic version update';")
 ok('canonical version changes are not hidden',first['geometry_revision']!=grant()['offline_lease']['geometry_revision'])
 sql("UPDATE geofences SET lat=0,lng=0,radius_m=100;")
 ok('circle uses canonical radius not polygon approximation',grant()['offline_lease']['geometry']=={'type':'Circle','lat':0,'lng':0,'radius_m':100})
 bad('circle exterior cannot obtain permit',capture(dict(sample(),lat=0.005,lng=0)),'PT422')
 sql("UPDATE geofences SET radius_m=1000000;")
 ok('unsupported circle never falls back to approximate polygon offline',grant()['offline_lease'] is None)
 sql("UPDATE geofences SET radius_m=100;")
 sql("UPDATE geofences SET geojson='{\"type\":\"Feature\",\"properties\":{\"shape\":\"circle\",\"center\":{\"lat\":0,\"lng\":0},\"radius_m\":50}}',radius_m=100;")
 ok('circle feature properties override stale columns',grant()['offline_lease']['geometry']['radius_m']==50)
 sql("UPDATE geofences SET lat=NULL,lng=NULL,radius_m=NULL,geojson='{}',geom=extensions.ST_Multi(extensions.ST_GeomFromText('POLYGON((-0.01 -0.01,0.01 -0.01,0.01 0.01,-0.01 0.01,-0.01 -0.01),(-0.001 -0.001,-0.001 0.001,0.001 0.001,0.001 -0.001,-0.001 -0.001))',4326));")
 bad('polygon holes excluded',capture(),'PT422')
 ok('polygon exterior ring still allowed',json.loads(sql(capture(dict(sample(),lat=0.005,lng=0))))['offline_lease']['geometry']['type']=='MultiPolygon')
 sql("UPDATE geofences SET geom=extensions.ST_Multi(extensions.ST_GeomFromText('POLYGON((-0.01 -0.01,0.01 -0.01,0.01 0.01,-0.01 0.01,-0.01 -0.01))',4326));")
 sql("UPDATE asignaciones SET end_time=now()+interval '3 seconds';")
 short=grant();ok('online permit also ends before assignment expiry',0<short['valid_for_ms']<3000)
 sql("UPDATE asignaciones SET end_time=now()+interval '3 days';")
 sql("UPDATE geofences SET geom=extensions.ST_Multi(extensions.ST_GeomFromText('POLYGON((-179 -1,179 -1,179 1,-179 1,-179 -1))',4326));")
 ok('unsupported offline span keeps online authorization without unsafe cache',grant()['offline_lease'] is None)
 sql("UPDATE geofences SET geom=extensions.ST_Multi(extensions.ST_GeomFromText('POLYGON((-0.01 -0.01,0.01 -0.01,0.01 0.01,-0.01 0.01,-0.01 -0.01))',4326));")
 # Exact historical tombstone fixture: no removal of historical coordinates in this suite.
 retired=sample();rid=retired['client_position_id']
 sql(f"INSERT INTO gps_retirement_private.batches(id,org_id,user_id,approved_by,operator_name,reason,manifest_digest,position_count,receipt_count,cursor_count,fence_count) VALUES('{rid}','{O}','{U}','{A}','synthetic','privacy_pilot','synthetic',0,0,0,0);")
 sql(f"INSERT INTO gps_retirement_private.samples(batch_id,org_id,user_id,position_id,client_position_id,request_key,capture_mac) VALUES('{rid}','{O}','{U}',gen_random_uuid(),'{rid}','uuid:{rid}',decode(repeat('00',32),'hex'));")
 bad('retired UUID cannot acquire permit',capture(retired),'PT410')
 # Read-only function calls must not modify any sample, receipt or event.
 before=fingerprint();runtime_before=sql('SELECT md5(jsonb_agg(to_jsonb(s))::text) FROM tracker_runtime_sessions s;');grant();grant()
 ok('authorization makes zero data writes',before==fingerprint() and runtime_before==sql('SELECT md5(jsonb_agg(to_jsonb(s))::text) FROM tracker_runtime_sessions s;'))
 ok('2330 synthetic historical positions intact',sql('SELECT count(*) FROM tracker_positions;')=='2330')
 # Concurrent revocation commits before lock acquisition: verifier must observe revocation.
 with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
  rev=pool.submit(run,f"SET application_name='capture_revoke';BEGIN;UPDATE memberships SET revoked_at=now() WHERE user_id='{U}';SELECT pg_sleep(1);COMMIT;")
  for _ in range(50):
   if sql("SELECT EXISTS(SELECT 1 FROM pg_stat_activity WHERE application_name='capture_revoke' AND wait_event='PgSleep');")=='t':break
   time.sleep(.02)
  else:raise AssertionError('barrier unavailable')
  attempt=run(capture());ok('concurrent revocation cannot authorize',rev.result().returncode==0 and attempt.returncode!=0 and 'PT403' in attempt.stderr)
 sql('UPDATE memberships SET revoked_at=NULL;')
 rb=(R/'supabase/verification/gps_capture_territorial_rollback.sql').read_text(encoding='utf-8')
 bad('rollback needs explicit consumer inventory',target+rb,'P0001')
 sql("CREATE FUNCTION public.synthetic_capture_consumer() RETURNS void LANGUAGE plpgsql AS $$BEGIN PERFORM public.authorize_tracker_capture_preview(NULL,NULL);END$$;")
 bad('rollback rejects indirect PLpgSQL consumer',target+"SET geofield.capture_consumers_removed='yes';"+rb,'P0001');sql('DROP FUNCTION public.synthetic_capture_consumer();')
 sql(target+"SET geofield.capture_consumers_removed='yes';"+rb)
 ok('safe rollback removes only new RPC',sql("SELECT to_regprocedure('public.authorize_tracker_capture_preview(text,jsonb)') IS NULL;")=='t')
 sql(target+install);ok('clean reinstall works',grant()['stored'] is False)
 ok('3B retention archive remain disabled',sql("SELECT count(*) FROM gps_ingestion_private.org_policy WHERE enabled OR lifecycle_mode<>'disabled';")=='0')
 ok('historic data bytes preserved across install checks rollback reinstall',original==fingerprint())
 result={'status':'GO_LOCAL','checks':checks,'count':len(checks),'postgres':sql('SHOW server_version;'),'postgis':sql('SELECT extensions.postgis_full_version();'),'remote':False,'synthetic_only':True}
 (R/'docs/verification/GPS_CAPTURE_TERRITORIAL_LOCAL_RESULTS.json').write_text(json.dumps(result,indent=2),encoding='utf-8');print(json.dumps({'passed':len(checks),'status':'GO_LOCAL'}),flush=True)
finally:
 if created:print('NEW_CLUSTER_STOPPED='+str(w(env+[bin+'/pg_ctl','-D',cluster+'/data','-m','fast','-w','stop']).returncode==0),flush=True)
