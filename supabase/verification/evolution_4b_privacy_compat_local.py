"""Evolution4B SQL fixture, synthetic only, network none. Never calls remote services."""
from pathlib import Path
import subprocess,time,uuid,json
R=Path(__file__).resolve().parents[2];C='geofield-evo4-'+uuid.uuid4().hex[:8];checks=[];created=False
ORG='10000000-0000-4000-8000-000000000001';OTHER='10000000-0000-4000-8000-000000000002';ACT='20000000-0000-4000-8000-000000000001';U='30000000-0000-4000-8000-000000000001';V='30000000-0000-4000-8000-000000000002'
M=R/'supabase/migrations/20261229204848_evolution_4b_lifecycle_preview.sql';BACK=R/'supabase/verification/evolution_4b_rollback.sql'
def run(s):return subprocess.run(['docker','exec','-i',C,'psql','-XqAt','-h','/tmp','-U','postgres','-v','ON_ERROR_STOP=1'],input=s,text=True,capture_output=True,timeout=35)
def sql(s):
 p=run(s)
 if p.returncode:raise RuntimeError(p.stderr)
 return p.stdout.strip()
def ok(name,value):
 checks.append({'name':name,'passed':bool(value)})
 if not value:raise AssertionError(name)
 print('PASS '+name,flush=True)
def bad(name,s):ok(name,run(s).returncode!=0)
def latest(org=ORG,actor=ACT,limit=500,after='NULL'):
 return json.loads(sql(f"SELECT public.read_tracking_latest_preview('{org}','{actor}',{limit},{after});"))
try:
 subprocess.run(['docker','run','-d','--name',C,'--pull','never','--network','none','--memory','768m','--cpus','2','--pids-limit','128','--user','postgres','--entrypoint','sh','--tmpfs','/tmp:rw,mode=1777','public.ecr.aws/supabase/postgres:17.6.1.063','-c','initdb -D /tmp/evo-pg --auth=trust >/tmp/init.log && exec postgres -D /tmp/evo-pg -c listen_addresses= -c unix_socket_directories=/tmp'],capture_output=True,text=True,timeout=60,check=True);created=True
 for _ in range(100):
  if subprocess.run(['docker','exec',C,'pg_isready','-h','/tmp','-U','postgres'],capture_output=True).returncode==0:break
  time.sleep(.2)
 sql((R/'supabase/verification/evolution_3b_fixture.sql').read_text(encoding='utf-8'))
 sql((R/'supabase/migrations/20261229150239_evolution_3b_gps_ingestion_preview.sql').read_text(encoding='utf-8'))
 sql("ALTER TABLE tracker_positions ADD COLUMN personal_id uuid,ADD COLUMN battery integer;CREATE TABLE org_members(org_id uuid,user_id uuid,role text,is_active boolean);CREATE TABLE org_billing(org_id uuid,plan_code text);CREATE VIEW v_billing_panel AS SELECT org_id,plan_code AS effective_plan_code FROM org_billing;")
 sql(f"INSERT INTO organizations(id) VALUES('{ORG}'),('{OTHER}');INSERT INTO memberships VALUES('{ORG}','{ACT}','owner',NULL),('{ORG}','{U}','tracker',NULL),('{ORG}','{V}','tracker',NULL);INSERT INTO org_members VALUES('{ORG}','{ACT}','owner',true);INSERT INTO org_billing VALUES('{ORG}','pro');INSERT INTO gps_ingestion_private.org_policy(org_id) VALUES('{ORG}');")
 sql(f"INSERT INTO tracker_positions(org_id,user_id,lat,lng,recorded_at,created_at) SELECT '{ORG}','{U}',0,0,now()-interval '1 hour'+i*interval '1 second',now() FROM generate_series(1,1200) i;INSERT INTO tracker_positions(org_id,user_id,lat,lng,recorded_at,created_at) VALUES('{ORG}','{V}',1,1,now()-interval '2 days',now()),('{OTHER}','{V}',2,2,now(),now()),('{ORG}','{V}',3,3,now()+interval '1 day',now());")
 before=sql("SELECT md5(jsonb_agg(to_jsonb(p) ORDER BY id)::text) FROM tracker_positions p;")
 sql("CREATE SCHEMA auth;CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;CREATE TABLE trackers(id uuid PRIMARY KEY,org_id uuid,active boolean,asset_kind text,UNIQUE(org_id,id));CREATE TABLE tracker_devices(id uuid PRIMARY KEY,org_id uuid,active boolean,UNIQUE(org_id,id));CREATE TABLE tracker_device_bindings(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),org_id uuid,tracker_id uuid,device_id uuid,started_at timestamptz,ended_at timestamptz);")
 sql("SET geofield.preview_project_ref='mujwsfhkocsuuahlrssn';"+(R/'supabase/migrations/20261229210307_evolution_gps_privacy_guard_preview.sql').read_text(encoding='utf-8'))
 ok('privacy guard installed before lifecycle',sql("SELECT count(*) FROM pg_trigger WHERE tgname='gps_privacy_store' AND tgenabled='A';")=='2')
 sql(M.read_text(encoding='utf-8'));ok('installation preserves originals',before==sql("SELECT md5(jsonb_agg(to_jsonb(p) ORDER BY id)::text) FROM tracker_positions p;"))
 data=latest();ok('one position per tracker despite 1200 samples from another',len(data['items'])==2 and {p['user_id'] for p in data['items']}=={U,V})
 ok('future sample and other organization excluded',all(p['org_id']==ORG for p in data['items']) and next(p for p in data['items'] if p['user_id']==V)['lat']==1)
 page=latest(limit=1);ok('user pagination has continuation',page['has_more'] and len(page['items'])==1)
 page2=latest(limit=1,after="'"+page['next_user']+"'");ok('next user page complete without duplicates',not page2['has_more'] and page2['items'][0]['user_id']!=page['items'][0]['user_id'])
 bad('tracker cannot act as administrative reader',f"SELECT read_tracking_latest_preview('{ORG}','{U}',500,NULL);")
 bad('actor cannot read another organization',f"SELECT read_tracking_latest_preview('{OTHER}','{ACT}',500,NULL);")
 bad('invalid page size rejected',f"SELECT read_tracking_latest_preview('{ORG}','{ACT}',501,NULL);")
 for role in ['anon','authenticated']:bad(role+' cannot execute RPC',f"SET ROLE {role};SELECT read_tracking_latest_preview('{ORG}','{ACT}',500,NULL);")
 ok('service role can read with verified actor',json.loads(sql(f"SET ROLE service_role;SELECT read_tracking_latest_preview('{ORG}','{ACT}',1,NULL);"))['org_id']==ORG)
 for table in ['policy_versions','archive_manifests']:bad('no direct service read '+table,'SET ROLE service_role;SELECT * FROM gps_ingestion_private.'+table+';')
 sql(f"UPDATE memberships SET revoked_at=now() WHERE user_id='{ACT}';");bad('membership revocation effective',f"SELECT read_tracking_latest_preview('{ORG}','{ACT}',1,NULL);");sql(f"UPDATE memberships SET revoked_at=NULL WHERE user_id='{ACT}';")
 sql(f"UPDATE org_members SET is_active=false WHERE user_id='{ACT}';");bad('inactive canonical membership rejected',f"SELECT read_tracking_latest_preview('{ORG}','{ACT}',1,NULL);");sql(f"UPDATE org_members SET is_active=true WHERE user_id='{ACT}';")
 sql(f"UPDATE organizations SET suspended=true WHERE id='{ORG}';");bad('suspended organization rejected',f"SELECT read_tracking_latest_preview('{ORG}','{ACT}',1,NULL);");sql(f"UPDATE organizations SET suspended=false WHERE id='{ORG}';")
 policy=json.loads(sql(f"SELECT read_tracking_lifecycle_preview('{ORG}','{ACT}');"));ok('default retention unconfigured and no execution',not policy['configured'] and not policy['execution_enabled'] and not policy['delete_enabled'] and policy['policy'] is None)
 ok('GPS remains off',sql('SELECT count(*) FROM gps_ingestion_private.org_policy WHERE enabled;')=='0')
 bad('rollback requires removed-consumer confirmation',BACK.read_text(encoding='utf-8'))
 sql("CREATE FUNCTION public.synthetic_consumer() RETURNS text LANGUAGE plpgsql AS $$BEGIN RETURN 'read_tracking_latest_preview';END$$;")
 bad('indirect function blocks rollback',"SET geofield.lifecycle_consumers_removed='yes';"+BACK.read_text(encoding='utf-8'));sql('DROP FUNCTION public.synthetic_consumer();')
 sql("SET geofield.lifecycle_consumers_removed='yes';"+BACK.read_text(encoding='utf-8'));ok('safe empty rollback preserves originals',before==sql("SELECT md5(jsonb_agg(to_jsonb(p) ORDER BY id)::text) FROM tracker_positions p;"))
 sql(M.read_text(encoding='utf-8'));ok('reinstallation succeeds',len(latest()['items'])==2)
 sql(f"INSERT INTO gps_ingestion_private.policy_versions(id,plan_code,version,state,created_by,approved_by,approved_at,hot_days) VALUES('40000000-0000-4000-8000-000000000001','pro',1,'approved','{ACT}','{ACT}',now(),30);UPDATE gps_ingestion_private.org_policy SET lifecycle_policy_id='40000000-0000-4000-8000-000000000001',lifecycle_mode='preview' WHERE org_id='{ORG}';")
 conf=json.loads(sql(f"SELECT read_tracking_lifecycle_preview('{ORG}','{ACT}');"));ok('configured policy is preview only',conf['configured'] and not conf['execution_enabled'] and not conf['delete_enabled'])
 bad('approved policy cannot be mutated',"UPDATE gps_ingestion_private.policy_versions SET hot_days=1;")
 sql(f"UPDATE org_billing SET plan_code='free' WHERE org_id='{ORG}';");ok('plan change cannot apply old policy',not json.loads(sql(f"SELECT read_tracking_lifecycle_preview('{ORG}','{ACT}');"))['configured'])
 bad('rollback refuses stored policy evidence',"SET geofield.lifecycle_consumers_removed='yes';"+BACK.read_text(encoding='utf-8'))
 ok('all reads preserve original positions',before==sql("SELECT md5(jsonb_agg(to_jsonb(p) ORDER BY id)::text) FROM tracker_positions p;"))
 (R/'outputs/EVOLUTION_4B_PRIVACY_COMPAT_RESULTS.json').write_text(json.dumps({'status':'GO_LOCAL','checks':checks,'count':len(checks),'remote':False,'postgres':sql('SHOW server_version;')},indent=2),encoding='utf-8')
 print(json.dumps({'passed':len(checks),'status':'GO_LOCAL'}),flush=True)
finally:
 if created:subprocess.run(['docker','rm','-f',C],capture_output=True,timeout=30)
