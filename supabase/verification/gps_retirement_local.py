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
 # Retirement fixture extends the already certified synthetic privacy setup.
 sql("CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;ALTER TABLE tracker_positions ADD COLUMN personal_id uuid,ADD COLUMN battery integer;CREATE TABLE org_billing(org_id uuid,plan_code text);CREATE VIEW v_billing_panel AS SELECT org_id,plan_code AS effective_plan_code FROM org_billing;")
 sql((R/'supabase/migrations/20261229204848_evolution_4b_lifecycle_preview.sql').read_text(encoding='utf-8'))
 before=sql('SELECT md5(to_jsonb(p)::text) FROM tracker_positions p WHERE id='+lit(old_id)+';')
 RM=R/'supabase/migrations/20261229220104_gps_retired_capture_contract_preview.sql'
 sql("SET geofield.preview_project_ref='mujwsfhkocsuuahlrssn';"+RM.read_text(encoding='utf-8'))
 ok('installation never copies or retires a coordinate',sql('SELECT count(*) FROM gps_retirement_private.samples;')=='0' and before==sql('SELECT md5(to_jsonb(p)::text) FROM tracker_positions p WHERE id='+lit(old_id)+';'))
 def manifest(pid):return json.loads(sql("SELECT jsonb_build_array(jsonb_build_object('position_id',p.id,'receipt_id',r.id,'client_position_id',p.client_position_id,'request_key',r.request_key,'position_md5',md5(to_jsonb(p)::text),'receipt_md5',md5(to_jsonb(r)::text))) FROM tracker_positions p LEFT JOIN gps_ingestion_private.receipts r ON r.position_id=p.id WHERE p.id="+lit(pid)+';'))
 def projections():return json.loads(sql("SELECT jsonb_build_object('cursor_md5',(SELECT md5(to_jsonb(c)::text) FROM gps_ingestion_private.cursor_state c WHERE org_id="+lit(O)+" AND user_id="+lit(U)+"),'fences',(SELECT coalesce(jsonb_agg(jsonb_build_object('geofence_id',geofence_id,'row_md5',md5(to_jsonb(f)::text))),'[]'::jsonb) FROM gps_ingestion_private.fence_state f WHERE org_id="+lit(O)+" AND user_id="+lit(U)+'));'))
 def retire(m,pr=None,d=None,actor=A,org=O,subject=U):
  d=d or str(uuid.uuid4());pr={} if pr is None else pr
  return "SET geofield.preview_project_ref='mujwsfhkocsuuahlrssn';SET geofield.gps_retirement_approval="+lit(d)+";SELECT gps_retirement_private.retire_samples("+','.join(lit(x) for x in [org,subject,actor,d])+','+lit(json.dumps(m))+"::jsonb,"+lit(json.dumps(pr))+"::jsonb);"
 def check(s,token=TOKEN):return "SELECT read_tracker_withdrawal_preview("+lit(token)+','+lit(json.dumps(s))+"::jsonb);"
 m=manifest(old_id);pr=projections();decision=str(uuid.uuid4())
 ok('withdrawal lookup is not a persistence receipt',json.loads(sql(check(historical)))['withdrawn'] is False)
 for role in ['anon','authenticated']:
  bad(role+' cannot query withdrawal identities','SET ROLE '+role+';'+check(historical),'42501')
 bad('service cannot read tombstone table','SET ROLE service_role;SELECT * FROM gps_retirement_private.samples;','42501')
 bad('service cannot retire points','SET ROLE service_role;'+retire(m,pr),'42501')
 bad('runtime authentication precedes withdrawal lookup',check(historical,'b'*64),'PT401')
 sql("UPDATE memberships SET revoked_at=now() WHERE user_id="+lit(U)+';');bad('revocation blocks withdrawal lookup',check(historical),'PT403');sql('UPDATE memberships SET revoked_at=NULL;')
 bad('tracker cannot approve a retirement',retire(m,pr,actor=U),'42501')
 bad('other organization is not authorized',retire(m,pr,org=X),'42501')
 corrupt=[dict(m[0],position_md5='0'*32)];bad('changed source aborts without deletion',retire(corrupt,pr),'PT409')
 bad('explicit projection reconciliation is required',retire(m),'55000')
 ok('failed attempts leave position and receipt intact',before==sql('SELECT md5(to_jsonb(p)::text) FROM tracker_positions p WHERE id='+lit(old_id)+';') and before_receipt==sql('SELECT md5(to_jsonb(r)::text) FROM gps_ingestion_private.receipts r WHERE id='+lit(old_receipt)+';'))
 bad('canonical delete cannot bypass permanent retirement','DELETE FROM tracker_positions WHERE id='+lit(old_id)+';','55000')
 bad('raw receipt delete cannot bypass permanent retirement','DELETE FROM gps_ingestion_private.receipts WHERE id='+lit(old_receipt)+';','55000')
 # Empty uninstall/reinstall, then preserve keys permanently once used.
 RB=(R/'supabase/verification/gps_retirement_rollback.sql').read_text(encoding='utf-8')
 bad('rollback requires consumer removal',RB,'P0001')
 sql("SET geofield.preview_project_ref='mujwsfhkocsuuahlrssn';SET geofield.retirement_consumers_removed='yes';"+RB)
 ok('empty rollback keeps source GPS intact',before==sql('SELECT md5(to_jsonb(p)::text) FROM tracker_positions p WHERE id='+lit(old_id)+';'))
 sql("SET geofield.preview_project_ref='mujwsfhkocsuuahlrssn';"+RM.read_text(encoding='utf-8'))
 ok('empty contract can be reinstalled',sql('SELECT count(*) FROM gps_retirement_private.samples;')=='0')
 # Protect unselected legitimate observations in both models.
 V='20000000-0000-4000-8000-000000000003'
 sql(f"INSERT INTO memberships VALUES('{O}','{V}','tracker',NULL);INSERT INTO asignaciones(id,org_id,user_id,geofence_id,status,start_time,end_time) VALUES(gen_random_uuid(),'{O}','{V}','{F}','active',now()-interval '3 days',now()+interval '3 days');")
 sql(insert(user=V))
 for i in range(5):sql(f"INSERT INTO positions(org_id,user_id,lat,lng,recorded_at,created_at,source) VALUES('{O}','{U}',0,0,'{(origin-datetime.timedelta(minutes=i+1)).isoformat()}',now(),'synthetic-legacy');")
 sql(f"INSERT INTO tracker_latest(org_id,user_id,lat,lng,ts) VALUES('{O}','{U}',0,0,'{(origin-datetime.timedelta(minutes=1)).isoformat()}');")
 keep=sql('SELECT md5(jsonb_agg(to_jsonb(p) ORDER BY id)::text) FROM tracker_positions p WHERE id<>'+lit(old_id)+';')
 legacy=sql('SELECT md5(jsonb_agg(to_jsonb(p) ORDER BY id)::text) FROM positions p;')
 last=sql('SELECT md5(jsonb_agg(to_jsonb(p))::text) FROM tracker_latest p;')
 # A real linked event would require a separate approved manifest.
 bad('event dependencies abort without inventing or deleting events',"BEGIN;INSERT INTO tracker_geofence_events(org_id,user_id,geocerca_id,geocerca_nombre,event_type,gps_position_id,gps_receipt_id) VALUES("+','.join(lit(x) for x in [O,U,F,'SYNTHETIC','ENTER',old_id,old_receipt])+');'+retire(m,pr),'55000')
 ok('event-dependency failure is fully rolled back',sql('SELECT count(*) FROM tracker_geofence_events;')=='0')
 bad('disabled insertion guard prevents destructive execution',"BEGIN;ALTER TABLE tracker_positions DISABLE TRIGGER gps_retirement_store;"+retire(m,pr),'55000')
 # FK failure occurs after receipt deletion; PostgreSQL must roll back everything.
 sql('CREATE TABLE synthetic_dependency(position_id uuid REFERENCES tracker_positions(id));INSERT INTO synthetic_dependency VALUES('+lit(old_id)+');')
 bad('intermediate FK failure rolls back marks receipts and GPS',retire(m,pr,d=decision),'23503')
 ok('failed retirement leaves no persistent mark',sql('SELECT count(*) FROM gps_retirement_private.samples;')=='0' and before_receipt==sql('SELECT md5(to_jsonb(r)::text) FROM gps_ingestion_private.receipts r WHERE id='+lit(old_receipt)+';'))
 sql('DROP TABLE synthetic_dependency;')
 result=json.loads(sql(retire(m,pr,d=decision)))
 ok('atomic receipt retires GPS without confirming storage',result['stored'] is False and result['withdrawn'] and result['positions']==1 and result['receipts']==1)
 ok('only proven cursor and fence state reconciled',result['cursors']==1 and result['fences']==1 and sql('SELECT count(*) FROM gps_ingestion_private.cursor_state;')=='0' and sql('SELECT count(*) FROM gps_ingestion_private.fence_state;')=='0')
 ok('selected position and original raw receipt no longer exist',sql('SELECT count(*) FROM tracker_positions WHERE id='+lit(old_id)+';')=='0' and sql('SELECT count(*) FROM gps_ingestion_private.receipts WHERE id='+lit(old_receipt)+';')=='0')
 ok('all unrelated canonical GPS preserved',keep==sql('SELECT md5(jsonb_agg(to_jsonb(p) ORDER BY id)::text) FROM tracker_positions p;'))
 ok('five legitimate legacy samples and marker preserved',legacy==sql('SELECT md5(jsonb_agg(to_jsonb(p) ORDER BY id)::text) FROM positions p;') and last==sql('SELECT md5(jsonb_agg(to_jsonb(p))::text) FROM tracker_latest p;'))
 ok('no orphan receipt or invented event',sql('SELECT count(*) FROM gps_ingestion_private.receipts r LEFT JOIN tracker_positions p ON p.id=r.position_id WHERE p.id IS NULL;')=='0' and sql('SELECT count(*) FROM tracker_geofence_events;')=='0')
 ok('retirement decision is idempotent',json.loads(sql(retire(m,pr,d=decision)))['duplicate'])
 bad('same decision cannot accept a changed manifest',retire(corrupt,pr,d=decision),'PT409')
 cols=sql("SELECT string_agg(column_name,',') FROM information_schema.columns WHERE table_schema='gps_retirement_private' AND table_name='samples';").split(',')
 ok('permanent schema stores only minimal identifiers',set(cols)==set(['batch_id','org_id','user_id','position_id','receipt_id','client_position_id','request_key','capture_mac']))
 ok('no new custody or payload tables',sql("SELECT count(*) FROM information_schema.columns WHERE table_schema='gps_retirement_private' AND column_name IN('lat','lng','latitude','longitude','geom','raw_payload','position_original','receipt_original');")=='0')
 bad('same UUID cannot reappear',check(historical),'PT410')
 altered=dict(historical,lat=0,lng=0,recorded_at=origin.isoformat());bad('retired UUID cannot be reused with new body',check(altered),'PT410')
 old=dict(historical);old.pop('client_position_id');bad('legacy client without UUID is recognized',check(old),'PT410')
 aliased=dict(old);aliased['latitude']=aliased.pop('lat');aliased['longitude']=aliased.pop('lng');aliased['at']=aliased.pop('recorded_at');bad('legacy field aliases retain capture identity',check(aliased),'PT410')
 missing=dict(old);missing.pop('recorded_at');bad('unidentifiable legacy capture is not given a new time',check(missing),'22023')
 # Privacy is still active; widen only this synthetic fence to prove anti-replay
 # remains effective even when old coordinates would now pass the privacy gate.
 sql("UPDATE geofences SET geom=extensions.ST_Multi(extensions.ST_GeomFromText('POLYGON((-3 -3,3 -3,3 3,-3 3,-3 -3))',4326));")
 bad('direct service legacy insert cannot bypass tombstone','SET ROLE service_role;'+f"INSERT INTO tracker_positions(org_id,user_id,lat,lng,recorded_at) VALUES('{O}','{U}',2,2,"+lit(historical['recorded_at'])+');','PT410')
 sql('UPDATE gps_ingestion_private.org_policy SET enabled=true;')
 bad('3B historical replay is checked before cursor and receipt',rpc(historical),'PT410')
 ok('failed replay creates neither raw receipt nor derived state',sql('SELECT count(*) FROM gps_ingestion_private.receipts;')=='0' and sql('SELECT count(*) FROM gps_ingestion_private.cursor_state;')=='0')
 sql('UPDATE gps_ingestion_private.org_policy SET enabled=false;')
 # An unrelated acquisition at the same location is still legitimate.
 new=sample();new.update(lat=2,lng=2)
 sql(f"INSERT INTO tracker_positions(org_id,user_id,lat,lng,recorded_at,client_position_id) VALUES('{O}','{U}',2,2,"+lit(new['recorded_at'])+','+lit(new['client_position_id'])+');')
 ok('new acquisition at same coordinates remains allowed',json.loads(sql(check(new)))['withdrawn'] is False)
 # Isolation: another organization / user can use the same UUID and capture tuple.
 F2='30000000-0000-4000-8000-000000000002'
 sql(f"INSERT INTO memberships VALUES('{X}','{U}','tracker',NULL);INSERT INTO tracker_runtime_sessions VALUES(gen_random_uuid(),'{X}','{U}','{'b'*64}',true,now()+interval '1 day',NULL);INSERT INTO geofences(id,org_id,name,geom) SELECT '{F2}','{X}','SYNTHETIC',geom FROM geofences WHERE id='{F}';INSERT INTO asignaciones(id,org_id,user_id,geofence_id,status,start_time,end_time) VALUES(gen_random_uuid(),'{X}','{U}','{F2}','active',now()-interval '3 days',now()+interval '3 days');INSERT INTO tracker_runtime_sessions VALUES(gen_random_uuid(),'{O}','{V}','{'c'*64}',true,now()+interval '1 day',NULL);")
 ok('no retirement information leaks across organizations',json.loads(sql(check(historical,'b'*64)))['withdrawn'] is False)
 ok('no retirement information leaks across actors',json.loads(sql(check(historical,'c'*64)))['withdrawn'] is False)
 sql(f"INSERT INTO tracker_positions(id,org_id,user_id,lat,lng,recorded_at,client_position_id) VALUES('{old_id}','{X}','{U}',2,2,"+lit(historical['recorded_at'])+','+lit(historical['client_position_id'])+');')
 ok('another organization is not blocked by a foreign tombstone',sql('SELECT count(*) FROM tracker_positions WHERE org_id='+lit(X)+';')=='1')
 foreign_m=manifest(old_id)
 sql(f"INSERT INTO memberships VALUES('{X}','{A}','owner',NULL);INSERT INTO org_members VALUES('{X}','{A}','owner',true);")
 ok('scoped retirement keys do not block another organization',json.loads(sql(retire(foreign_m,org=X)))['positions']==1)
 # UUID-less 3A receipt is retired without fabricating an original server receipt.
 loose_id=str(uuid.uuid4());loose_at=(origin+datetime.timedelta(minutes=20)).isoformat()
 sql(f"INSERT INTO tracker_positions(id,org_id,user_id,lat,lng,recorded_at) VALUES('{loose_id}','{O}','{U}',1,1,"+lit(loose_at)+');')
 lm=manifest(loose_id);lr=json.loads(sql(retire(lm)))
 ok('legacy retirement does not invent a historical receipt',lr['receipts']==0 and lr['stored'] is False)
 bad('UUID-less original legacy sample cannot reappear',check({'latitude':'1.0','longitude':'1','timestamp':loose_at}),'PT410')
 bad('minimal keys cannot be deleted','DELETE FROM gps_retirement_private.samples;','55000')
 bad('minimal keys cannot be modified','UPDATE gps_retirement_private.samples SET request_key=request_key;','55000')
 bad('identity key cannot be rotated away','UPDATE gps_retirement_private.identity_key SET secret=extensions.gen_random_bytes(32);','55000')
 bad('rollback cannot remove used anti-replay evidence',"SET geofield.preview_project_ref='mujwsfhkocsuuahlrssn';SET geofield.retirement_consumers_removed='yes';"+RB,'55000')
 # Replay waits for a retiring subject and observes the committed mark.
 race_id=str(uuid.uuid4());race_at=(origin+datetime.timedelta(minutes=30)).isoformat()
 sql(f"INSERT INTO tracker_positions(id,org_id,user_id,lat,lng,recorded_at) VALUES('{race_id}','{O}','{U}',1,1,"+lit(race_at)+');')
 rm=manifest(race_id);rd=str(uuid.uuid4());retq=retire(rm,d=rd)
 with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
  retiring=pool.submit(run,"SET application_name='retirement_race';BEGIN;"+retq+"SELECT pg_sleep(1.2);COMMIT;")
  for _ in range(40):
   if sql("SELECT EXISTS(SELECT 1 FROM pg_stat_activity WHERE application_name='retirement_race' AND wait_event='PgSleep');")=='t':break
   time.sleep(.03)
  else:raise RuntimeError('retirement concurrency barrier not reached')
  replay=run(f"INSERT INTO tracker_positions(org_id,user_id,lat,lng,recorded_at) VALUES('{O}','{U}',1,1,"+lit(race_at)+');')
  ok('concurrent replay sees retirement and cannot recreate point',retiring.result().returncode==0 and replay.returncode!=0 and 'PT410' in replay.stderr)
 ok('3B and lifecycle stay off',sql("SELECT count(*) FROM gps_ingestion_private.org_policy WHERE enabled OR lifecycle_mode<>'disabled';")=='0')
 ok('legitimate legacy history still unchanged after all retries',legacy==sql('SELECT md5(jsonb_agg(to_jsonb(p) ORDER BY id)::text) FROM positions p;') and last==sql('SELECT md5(jsonb_agg(to_jsonb(p))::text) FROM tracker_latest p;'))
 ok('no events invented by retirement or recovery',sql('SELECT count(*) FROM tracker_geofence_events;')=='0')
 sql((R/'supabase/verification/gps_retirement_stop.sql').read_text(encoding='utf-8'))
 bad('safe stop preserves retirement information',check(historical),'PT410')
 bad('safe stop blocks new GPS','SET ROLE service_role;'+insert(),'PT503')
 result={'status':'GO_LOCAL','checks':checks,'count':len(checks),'postgres':sql('SHOW server_version;'),'remote':False,'synthetic_only':True}
 (R/'outputs/GPS_RETIREMENT_LOCAL_RESULTS.json').write_text(json.dumps(result,indent=2),encoding='utf-8');print(json.dumps({'passed':len(checks),'status':'GO_LOCAL'}),flush=True)
finally:
 if created:subprocess.run(['docker','rm','-f',C],capture_output=True,timeout=30)
