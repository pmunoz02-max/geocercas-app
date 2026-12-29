"""Synthetic local GPS privacy guard verification. No remote connections."""
from pathlib import Path
import subprocess,uuid,time,json,datetime,concurrent.futures
R=Path(__file__).resolve().parents[2];C='geofield-privacy-'+uuid.uuid4().hex[:8];checks=[];created=False
O='10000000-0000-4000-8000-000000000001';X='10000000-0000-4000-8000-000000000002';U='20000000-0000-4000-8000-000000000001';A='20000000-0000-4000-8000-000000000002'
F='30000000-0000-4000-8000-000000000001';ASSET='40000000-0000-4000-8000-000000000001';DEV='50000000-0000-4000-8000-000000000001';SESSION='60000000-0000-4000-8000-000000000001'
TOKEN='a'*64;origin=datetime.datetime.now(datetime.timezone.utc)-datetime.timedelta(hours=2);tick=0
M=R/'supabase/migrations/20261229210307_evolution_gps_privacy_guard_preview.sql'
def run(q):return subprocess.run(['docker','exec','-i',C,'psql','-XqAt','-h','/tmp','-U','postgres','-v','ON_ERROR_STOP=1','-v','VERBOSITY=verbose'],input=q,text=True,capture_output=True,timeout=30)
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
 subprocess.run(['docker','run','-d','--name',C,'--pull','never','--network','none','--memory','768m','--cpus','2','--pids-limit','128','--user','postgres','--entrypoint','sh','--tmpfs','/tmp:rw,mode=1777','public.ecr.aws/supabase/postgres:17.6.1.063','-c','initdb -D /tmp/evo-pg --auth=trust >/tmp/init.log && exec postgres -D /tmp/evo-pg -c listen_addresses= -c unix_socket_directories=/tmp'],capture_output=True,text=True,timeout=60,check=True);created=True
 for _ in range(100):
  if subprocess.run(['docker','exec',C,'pg_isready','-h','/tmp','-U','postgres'],capture_output=True).returncode==0:break
  time.sleep(.2)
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
 bad('target project interlock',M.read_text(encoding='utf-8'),'P0001')
 sql("SET geofield.preview_project_ref='mujwsfhkocsuuahlrssn';"+M.read_text(encoding='utf-8'))
 ok('installation preserves historic outside point',before==sql("SELECT md5(to_jsonb(p)::text) FROM tracker_positions p WHERE id="+lit(old_id)+';'))
 ok('installation preserves original receipt',before_receipt==sql("SELECT md5(to_jsonb(r)::text) FROM gps_ingestion_private.receipts r WHERE id="+lit(old_receipt)+';'))
 ok('all eight tracking stores guarded',sql('SELECT count(*) FROM gps_privacy_private.protected_stores;')=='8')
 ok('tenantless legacy history preserved',legacy_before==sql('SELECT md5(jsonb_agg(to_jsonb(p) ORDER BY id)::text) FROM tracker_positions_legacy p;'))
 bad('tenantless legacy inside cannot invent organization',f"INSERT INTO tracker_positions_legacy(user_id,latitude,longitude) VALUES('{U}',0,0);")
 bad('tenantless legacy outside blocked for service',f"SET ROLE service_role;INSERT INTO tracker_positions_legacy(user_id,latitude,longitude) VALUES('{U}',2,2);")
 ok('all GPS triggers are ALWAYS',sql("SELECT bool_and(tgenabled='A') FROM pg_trigger WHERE tgname IN('gps_privacy_store','gps_privacy_receipt');")=='t')
 ok('default capture mode restricted',sql("SELECT column_default LIKE '%inside_only%' FROM information_schema.columns WHERE table_schema='gps_ingestion_private' AND table_name='org_policy' AND column_name='capture_mode';")=='t')
 ok('3B remains off after install',sql('SELECT count(*) FROM gps_ingestion_private.org_policy WHERE enabled;')=='0')
 bad('direct authenticated permission revoked',f"SET ROLE authenticated;"+insert(),'42501')
 sql('GRANT INSERT ON tracker_positions TO authenticated;')
 bad('restrictive RLS survives accidental direct grant',f"SET ROLE authenticated;"+insert(),'42501')
 sql('REVOKE INSERT ON tracker_positions FROM authenticated;')
 sql('SET ROLE service_role;'+insert());ok('person inside is stored by existing service path',sql('SELECT count(*) FROM tracker_positions;')=='2')
 bad('service role cannot bypass outside guard','SET ROLE service_role;'+insert(lat=2,lng=2))
 sql(insert(table='positions'));bad('legacy positions writer outside rejected',insert(table='positions',lat=2,lng=2))
 sql(f"INSERT INTO tracker_logs(org_id,user_id,lat,lng,recorded_at,geom) VALUES('{O}','{U}',0,0,'{origin.isoformat()}',extensions.ST_SetSRID(extensions.ST_MakePoint(0,0),4326));")
 bad('legacy tracker_logs outside rejected',f"INSERT INTO tracker_logs(org_id,user_id,lat,lng,recorded_at) VALUES('{O}','{U}',2,2,now());")
 bad('latest projection outside rejected',f"INSERT INTO tracker_latest(org_id,user_id,lat,lng,ts) VALUES('{O}','{U}',2,2,now());")
 bad('geometry cannot hide outside coordinates',f"INSERT INTO tracker_logs(org_id,user_id,lat,lng,recorded_at,geom) VALUES('{O}','{U}',0,0,now(),extensions.ST_SetSRID(extensions.ST_MakePoint(2,2),4326));")
 bad('updates cannot move a legitimate point outside',f"UPDATE tracker_positions SET lat=2,lng=2 WHERE id<>'{old_id}';")
 bad('cross-org subject rejected',insert(org=X),'42501')
 sql("UPDATE asignaciones SET status='inactive';");bad('inactive assignment rejected',insert());sql("UPDATE asignaciones SET status='active';")
 sql("UPDATE asignaciones SET estado='inactive';");bad('contradictory legacy assignment state rejected',insert());sql('UPDATE asignaciones SET estado=NULL;')
 sql("UPDATE asignaciones SET end_time=now()-interval '1 day';");bad('expired assignment rejected',insert());sql("UPDATE asignaciones SET end_time=now()+interval '3 days';")
 sql('UPDATE geofences SET active=false;');bad('inactive geofence rejected',insert());sql('UPDATE geofences SET active=true;')
 sql(f"UPDATE memberships SET revoked_at=now() WHERE user_id='{U}';");bad('revoked membership rejected',insert(),'42501');sql('UPDATE memberships SET revoked_at=NULL;')
 bad('unknown acquisition time cannot be invented',f"INSERT INTO tracker_positions(org_id,user_id,lat,lng) VALUES('{O}','{U}',0,0);")
 sql('UPDATE gps_ingestion_private.org_policy SET enabled=true;')
 inside=sample();reply=json.loads(sql(rpc(inside)));again=json.loads(sql(rpc(inside)));ok('offline original time UUID and receipt survive retry',reply['position_id']==again['position_id'] and again['duplicate'] and reply['recorded_at']==inside['recorded_at'])
 n=sql('SELECT count(*) FROM tracker_positions;');nr=sql('SELECT count(*) FROM gps_ingestion_private.receipts;');outside=sample();outside.update(lat=2,lng=2)
 bad('3B full_route does not authorize a person',rpc(outside));ok('privacy rejection leaves no position or raw receipt',n==sql('SELECT count(*) FROM tracker_positions;') and nr==sql('SELECT count(*) FROM gps_ingestion_private.receipts;'))
 sql(f"INSERT INTO gps_ingestion_private.tracker_policy VALUES('{O}','{U}','fleet',1,0);");bad('event fleet profile is not exterior consent',rpc(outside))
 replay=json.loads(sql(rpc(historical)));ok('historic receipt can be recognized without new storage',replay['duplicate'] and replay['position_id']==old_id)
 sql(f"CREATE FUNCTION public.synthetic_legacy_writer() RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$BEGIN INSERT INTO public.tracker_positions(org_id,user_id,lat,lng,recorded_at) VALUES('{O}','{U}',2,2,now());END$$;GRANT EXECUTE ON FUNCTION public.synthetic_legacy_writer() TO authenticated;")
 bad('legacy security definer RPC still hits guard',f"SET ROLE authenticated;SET request.jwt.claim.sub='{U}';SELECT public.synthetic_legacy_writer();")
 bad('anonymous legacy definer cannot impersonate a tracker',"SET ROLE anon;SELECT public.synthetic_legacy_writer();",'42501')
 bad('anonymous legacy definer with forged subject is rejected',f"SET ROLE anon;SET request.jwt.claim.sub='{U}';SELECT public.synthetic_legacy_writer();",'42501')
 bad('event coordinates cannot bypass the person restriction',f"INSERT INTO tracker_geofence_events(org_id,user_id,geocerca_id,geocerca_nombre,event_type,lat,lng) VALUES('{O}','{U}','{F}','SYNTHETIC','EXIT',2,2);")
 sql(f"INSERT INTO tracker_geofence_events(org_id,user_id,geocerca_id,geocerca_nombre,event_type) VALUES('{O}','{U}','{F}','SYNTHETIC','EXIT');");ok('coordinate-free history metadata remains compatible',True)
 bad('unmapped tracker_locations cannot persist GPS',f"INSERT INTO tracker_locations(org_id,tracker_id,lat,lng,created_at) VALUES('{O}','{F}',2,2,now());")
 bad('raw receipt cannot contain conflicting coordinate aliases',rpc({**sample(),'latitude':2}))
 sql(f"INSERT INTO trackers VALUES('{ASSET}','{O}','vehicle',true);INSERT INTO tracker_devices VALUES('{DEV}','{O}',true);INSERT INTO tracker_device_bindings(org_id,tracker_id,device_id,started_at) VALUES('{O}','{ASSET}','{DEV}',now()-interval '3 days');INSERT INTO gps_privacy_private.subjects(org_id,subject_kind,subject_id,modality,asset_id,device_id) VALUES('{O}','user','{U}','fleet','{ASSET}','{DEV}');")
 bad('fleet binding alone is not authorization',rpc(outside))
 grant='70000000-0000-4000-8000-000000000001'
 sql(f"INSERT INTO gps_privacy_private.exterior_authorizations(id,org_id,subject_kind,subject_id,asset_id,device_id,runtime_session_id,valid_from,valid_until,authorization_reference,approved_by,approved_at) VALUES('{grant}','{O}','user','{U}','{ASSET}','{DEV}','{SESSION}',now()-interval '3 days',now()+interval '3 days','SYNTHETIC APPROVAL','{A}',now()-interval '3 days');")
 fleet=json.loads(sql(rpc(outside)));ok('explicit server fleet authorization permits exterior',fleet['stored'] and fleet['position_id'])
 sql(f"UPDATE tracker_runtime_sessions SET expires_at=now()-interval '1 second' WHERE id='{SESSION}';")
 bad('expired fleet runtime does not authorize a direct exterior write',insert(lat=2,lng=2))
 sql(f"UPDATE tracker_runtime_sessions SET expires_at=now()+interval '1 day' WHERE id='{SESSION}';")
 sql('UPDATE trackers SET active=false;');bad('inactive fleet asset denies exterior',rpc({**sample(),'lat':3,'lng':3}));sql('UPDATE trackers SET active=true;')
 sql('UPDATE tracker_device_bindings SET ended_at=now();');bad('ended fleet binding denies exterior',rpc({**sample(),'lat':3,'lng':3}));sql(insert());ok('invalid exterior binding retains restricted inside GPS',True);sql('UPDATE tracker_device_bindings SET ended_at=NULL;')
 sql(f"UPDATE gps_privacy_private.exterior_authorizations SET revoked_at=now(),revoked_by='{A}' WHERE id='{grant}';")
 new_out=sample();new_out.update(lat=3,lng=3);bad('revoked fleet authorization denies a new sample',rpc(new_out))
 ok('revocation decision is preserved',int(sql('SELECT count(*) FROM gps_privacy_private.decisions;'))>=3)
 bad('grant cannot be reactivated by editing',f"UPDATE gps_privacy_private.exterior_authorizations SET revoked_at=NULL,revoked_by=NULL WHERE id='{grant}';",'55000')
 bad('private authority not readable by service','SET ROLE service_role;SELECT * FROM gps_privacy_private.exterior_authorizations;','42501')
 # Hardware exterior is also default-restricted; only a server binding+grant enables it.
 bad('hardware outside unclassified is rejected',f"INSERT INTO hardware_observations VALUES('{O}','{ASSET}','{DEV}',now(),true,3,3);")
 sql(f"INSERT INTO gps_privacy_private.subjects(org_id,subject_kind,subject_id,modality,asset_id,device_id) VALUES('{O}','hardware','{ASSET}','fleet','{ASSET}','{DEV}');")
 bad('hardware fleet binding without grant denied',f"INSERT INTO hardware_observations VALUES('{O}','{ASSET}','{DEV}',now(),true,3,3);")
 sql(f"INSERT INTO gps_privacy_private.exterior_authorizations(org_id,subject_kind,subject_id,asset_id,device_id,valid_from,valid_until,authorization_reference,approved_by,approved_at) VALUES('{O}','hardware','{ASSET}','{ASSET}','{DEV}',now()-interval '1 day',now()+interval '1 day','SYNTHETIC HARDWARE APPROVAL','{A}',now()-interval '1 day');INSERT INTO hardware_observations VALUES('{O}','{ASSET}','{DEV}',now(),true,3,3);")
 ok('authorized hardware fleet exterior stored',sql('SELECT count(*) FROM hardware_observations;')=='1')
 with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
  revocation=pool.submit(run,f"SET application_name='privacy_revocation';BEGIN;UPDATE memberships SET revoked_at=now() WHERE user_id='{U}';SELECT pg_sleep(1.5);COMMIT;")
  for _ in range(30):
   if sql("SELECT EXISTS(SELECT 1 FROM pg_stat_activity WHERE application_name='privacy_revocation' AND wait_event='PgSleep');")=='t':break
   time.sleep(0.02)
  else:raise RuntimeError('revocation lock barrier not reached')
  rejected=run(insert())
  ok('concurrent membership revocation blocks new persistence',revocation.result().returncode==0 and rejected.returncode!=0 and '42501' in rejected.stderr)
 sql('UPDATE memberships SET revoked_at=NULL;')
 # Rollback is a conservative stop, never grants old permissive writes.
 sql((R/'supabase/verification/gps_privacy_stop.sql').read_text(encoding='utf-8'))
 bad('safe stop denies even inside new writes',insert(),'PT503')
 ok('safe stop keeps 3B off',sql('SELECT count(*) FROM gps_ingestion_private.org_policy WHERE enabled;')=='0')
 ok('original pilot position still intact',before==sql("SELECT md5(to_jsonb(p)::text) FROM tracker_positions p WHERE id="+lit(old_id)+';'))
 ok('original receipt still intact',before_receipt==sql("SELECT md5(to_jsonb(r)::text) FROM gps_ingestion_private.receipts r WHERE id="+lit(old_receipt)+';'))
 result={'status':'GO_LOCAL','checks':checks,'count':len(checks),'postgres':sql('SHOW server_version;'),'remote':False}
 (R/'outputs/GPS_PRIVACY_LOCAL_RESULTS.json').write_text(json.dumps(result,indent=2),encoding='utf-8');print(json.dumps({'passed':len(checks),'status':'GO_LOCAL'}),flush=True)
finally:
 if created:subprocess.run(['docker','rm','-f',C],capture_output=True,timeout=30)
