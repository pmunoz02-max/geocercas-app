"""Synthetic PostgreSQL/PostGIS 3B suite; no network, remote URLs or real credentials."""
from pathlib import Path
import subprocess,uuid,json,time,datetime,concurrent.futures,hashlib
ROOT=Path(__file__).resolve().parents[2];BASE=Path(__file__).resolve().parent
CONTAINER='geofield-evo3b-'+uuid.uuid4().hex[:8];created=False;checks=[]
ORG='10000000-0000-4000-8000-000000000001';OTHER='10000000-0000-4000-8000-000000000002'
USER='00000000-0000-4000-8000-000000000002';FENCE='20000000-0000-4000-8000-000000000001'
TOKEN='a'*64;SECOND='b'*64
origin=datetime.datetime.now(datetime.timezone.utc)-datetime.timedelta(hours=2);tick=0

def args():return ['docker','exec','-i',CONTAINER,'psql','-h','/tmp','-X','-qAt','-U','postgres','-d','postgres','-v','ON_ERROR_STOP=1','-v','VERBOSITY=verbose']
def run(q):return subprocess.run(args(),input=q,text=True,encoding='utf-8',capture_output=True,timeout=25)
def sql(q):
 p=run(q)
 if p.returncode:raise RuntimeError(p.stderr+'\n'+q[:250])
 return p.stdout.strip()
def lit(v):return "'"+str(v).replace("'","''")+"'"
def js(v):return lit(json.dumps(v,separators=(',',':')))+'::jsonb'
def ok(name,value):
 checks.append({'name':name,'passed':bool(value)})
 if not value:raise AssertionError(name)
 print('PASS '+name,flush=True)
def sample(**kw):
 global tick
 tick+=1
 return {'lat':0,'lng':0,'accuracy':0,'recorded_at':(origin+datetime.timedelta(seconds=tick)).isoformat(timespec='microseconds'),'client_position_id':str(uuid.uuid4()),**kw}
def call(x,token=TOKEN,role='service_role'):return 'SET ROLE '+role+';SELECT public.ingest_tracker_observation_preview('+lit(token)+','+js(x)+');'
def ingest(x,token=TOKEN):return json.loads(sql(call(x,token)))
def bad(name,q,code):
 p=run(q);ok(name,p.returncode!=0 and code in p.stderr)
def count(table):return int(sql('SELECT count(*) FROM '+table))
try:
 p=subprocess.run(['docker','run','-d','--name',CONTAINER,'--pull','never','--network','none','--memory','768m','--cpus','2','--pids-limit','128','--user','postgres','--entrypoint','sh','--tmpfs','/tmp:rw,mode=1777','public.ecr.aws/supabase/postgres:17.6.1.063','-c','initdb -D /tmp/evo-pg --auth=trust >/tmp/init.log && exec postgres -D /tmp/evo-pg -c listen_addresses= -c unix_socket_directories=/tmp'],capture_output=True,text=True,timeout=60)
 if p.returncode:raise RuntimeError(p.stderr)
 created=True
 for _ in range(80):
  if subprocess.run(['docker','exec',CONTAINER,'pg_isready','-h','/tmp','-U','postgres'],capture_output=True,timeout=5).returncode==0:break
  time.sleep(.2)
 else:raise RuntimeError('local PostgreSQL unavailable')
 info=json.loads(subprocess.check_output(['docker','inspect',CONTAINER],text=True))[0]
 ok('isolated container without network or ports',info['HostConfig']['NetworkMode']=='none' and not info['HostConfig']['PortBindings'])
 sql((BASE/'evolution_3b_fixture.sql').read_text(encoding='utf-8'))
 sql((ROOT/'supabase/migrations/20261229150239_evolution_3b_gps_ingestion_preview.sql').read_text(encoding='utf-8'))
 sql((BASE/'evolution_3b_remove_reviewed.sql').read_text(encoding='utf-8'))
 ok('safe removal before activation',sql("SELECT to_regnamespace('gps_ingestion_private') IS NULL;")=='t')
 sql((ROOT/'supabase/migrations/20261229150239_evolution_3b_gps_ingestion_preview.sql').read_text(encoding='utf-8'))
 ok('reinstallation after safe rollback',sql("SELECT to_regprocedure('public.ingest_tracker_observation_preview(text,jsonb)') IS NOT NULL;")=='t')
 sql(f"INSERT INTO organizations(id) VALUES('{ORG}'),('{OTHER}');INSERT INTO memberships VALUES('{ORG}','{USER}','tracker',NULL),('{OTHER}','{USER}','tracker',NULL);INSERT INTO tracker_runtime_sessions VALUES(gen_random_uuid(),'{ORG}','{USER}','{TOKEN}',true,now()+interval '1 day',NULL),(gen_random_uuid(),'{OTHER}','{USER}','{SECOND}',true,now()+interval '1 day',NULL);")
 x=sample();bad('disabled org fails closed',call(x),'PT503')
 sql(f"INSERT INTO gps_ingestion_private.org_policy(org_id,enabled) VALUES('{ORG}',true),('{OTHER}',true);")
 sql(f"INSERT INTO geofences(id,org_id,name,geom,geojson) VALUES('{FENCE}','{ORG}','SYNTHETIC',extensions.ST_Multi(extensions.ST_GeomFromText('POLYGON((-0.01 -0.01,0.01 -0.01,0.01 0.01,-0.01 0.01,-0.01 -0.01))',4326)),'{{\"type\":\"Polygon\"}}');INSERT INTO asignaciones(id,org_id,user_id,geofence_id,status) VALUES(gen_random_uuid(),'{ORG}','{USER}','{FENCE}','active');")
 before_events=count('tracker_geofence_events');outside=sample(lat=.02,lng=.02);reply=ingest(outside)
 ok('outside route stored with real receipt',reply['stored'] and reply['position_id'] and reply['events_created']==0)
 n=count('tracker_positions');again=ingest(outside)
 ok('same client UUID reuses position and receipt without insert',again['duplicate'] and again['position_id']==reply['position_id'] and again['receipt_id']==reply['receipt_id'] and count('tracker_positions')==n)
 bad('same UUID changed content is conflict',call({**outside,'accuracy':2}),'PT409')
 ok('first inside sample waits for contextual confirmation',ingest(sample())['events_created']==0)
 entered=ingest(sample());ok('second clear sample emits one ENTER',entered['events_created']==1 and sql("SELECT event_type FROM tracker_geofence_events ORDER BY created_at DESC LIMIT 1;")=='ENTER')
 ok('retry never duplicates event',ingest({**outside})['events_created']==0 and count('tracker_geofence_events')==before_events+1)
 ok('first outside sample waits',ingest(sample(lat=.02,lng=.02))['events_created']==0)
 exited=ingest(sample(lat=.02,lng=.02));ok('confirmed outside emits EXIT in same receipt transaction',exited['events_created']==1)
 legacy=sample();legacy.pop('client_position_id');first=ingest(legacy);second=ingest(legacy)
 ok('legacy exact payload/time is idempotent after activation',first['idempotency']=='legacy_exact_payload' and second['duplicate'] and first['position_id']==second['position_id'])
 bad('legacy without capture time is not assigned invented identity',call({'lat':0,'lng':0}),'22023')
 a=sample();b={**a,'client_position_id':str(uuid.uuid4())};r1=ingest(a);r2=ingest(b)
 ok('different sample IDs at same time remain distinct positions',r1['position_id']!=r2['position_id'] and r2['evaluation']=='late_or_equal_time')
 late=ingest(sample(recorded_at=origin.isoformat(),lat=.03));ok('out of order position preserved without events',late['stored'] and late['evaluation']=='late_or_equal_time' and late['events_created']==0)
 future=ingest(sample(recorded_at=(datetime.datetime.now(datetime.timezone.utc)+datetime.timedelta(days=2)).isoformat()));ok('future clock kept without advancing event state',future['stored'] and future['evaluation']=='future_time_unverified' and future['events_created']==0)
 ok('vehicle speed is not a discard filter',ingest(sample(speed=1000))['stored'])
 ok('poor precision preserved without event',ingest(sample(accuracy=5000))['events_created']==0)
 ok('unknown precision preserved without event',ingest(sample(accuracy=None))['events_created']==0)
 ok('explicit mock observation does not emit event',ingest(sample(is_mock=True))['events_created']==0)
 for label,change in [('range',{'lat':91}),('accuracy',{'accuracy':-1}),('date',{'recorded_at':'2026-02-30T12:00:00Z'}),('null coordinate',{'lat':None}),('bool coordinate',{'lat':True}),('heading',{'heading':360})]:bad('invalid '+label,call(sample(**change)),'22023')
 bad('body org cannot override runtime',call(sample(org_id=OTHER)),'PT409')
 cross=ingest(sample(client_position_id=outside['client_position_id']),SECOND);ok('same ID in another authorized org isolated',cross['org_id']==OTHER and cross['position_id']!=reply['position_id'])
 bad('anon cannot invoke RPC',call(sample(),role='anon'),'42501');bad('authenticated cannot invoke privileged RPC',call(sample(),role='authenticated'),'42501')
 for table in ['org_policy','receipts','cursor_state','fence_state','tracker_policy']:bad('no direct service access to '+table,'SET ROLE service_role;SELECT * FROM gps_ingestion_private.'+table+';','42501')
 sql(f"UPDATE memberships SET revoked_at=now() WHERE org_id='{ORG}';")
 bad('revocation rejects old receipt replay',call(outside),'PT403');sql(f"UPDATE memberships SET revoked_at=NULL WHERE org_id='{ORG}';")
 sql(f"UPDATE tracker_runtime_sessions SET expires_at=now()-interval '1 second' WHERE access_token_hash='{TOKEN}';")
 bad('expired runtime cannot replay',call(outside),'PT401');sql(f"UPDATE tracker_runtime_sessions SET expires_at=now()+interval '1 day' WHERE access_token_hash='{TOKEN}';")
 sql(f"UPDATE organizations SET suspended=true WHERE id='{ORG}';")
 bad('suspended org rejected',call(sample()),'PT403');sql(f"UPDATE organizations SET suspended=false WHERE id='{ORG}';")
 # Verify a failed event write rolls back the original position AND receipt.
 sql("CREATE FUNCTION public.synthetic_event_failure() RETURNS trigger LANGUAGE plpgsql AS $$BEGIN RAISE EXCEPTION 'synthetic failure';END$$;CREATE TRIGGER synthetic_event_failure BEFORE INSERT ON tracker_geofence_events FOR EACH ROW EXECUTE FUNCTION public.synthetic_event_failure();")
 # Reset baseline explicitly in the synthetic fixture, not in production SQL.
 sql(f"DELETE FROM gps_ingestion_private.fence_state WHERE org_id='{ORG}';")
 ingest(sample(lat=.02,lng=.02));ingest(sample());n=count('tracker_positions');nr=count('gps_ingestion_private.receipts')
 bad('event failure aborts transaction',call(sample()),'P0001')
 ok('no orphan position or receipt after event failure',count('tracker_positions')==n and count('gps_ingestion_private.receipts')==nr)
 sql('DROP TRIGGER synthetic_event_failure ON tracker_geofence_events;DROP FUNCTION synthetic_event_failure();')
 # Parallel identical requests: one cursor row lock, one insert, one receipt.
 parallel_sample=sample();n=count('tracker_positions')
 with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
  results=list(pool.map(lambda _:ingest(parallel_sample),range(2)))
 ok('parallel duplicate requests produce one position',count('tracker_positions')==n+1 and {v['duplicate'] for v in results}=={True,False} and len({v['receipt_id'] for v in results})==1)
 sql(f"UPDATE geofences SET lat=1,lng=1,radius_m=100 WHERE id='{FENCE}';UPDATE gps_ingestion_private.org_policy SET capture_mode='inside_only' WHERE org_id='{ORG}';")
 ok('inside-only reuses explicit circle geometry',ingest(sample(lat=1,lng=1))['stored'])
 n=count('tracker_positions');excluded=ingest(sample(lat=0,lng=0));ok('inside-only exclusions stay explicit',excluded['stored']==False and count('tracker_positions')==n)
 sql(f"UPDATE gps_ingestion_private.org_policy SET capture_mode='full_route' WHERE org_id='{ORG}';")
 # Historic row without request evidence must not be silently adopted or duplicated.
 old=sample();sql(f"INSERT INTO tracker_positions(org_id,user_id,lat,lng,recorded_at,client_position_id) VALUES('{ORG}','{USER}',0,0,{lit(old['recorded_at'])},{lit(old['client_position_id'])});")
 bad('historical UUID without receipt is unverified, not confirmed',call(old),'PT409')
 pre=sql('SELECT jsonb_agg(to_jsonb(p) ORDER BY id)::text FROM tracker_positions p;');ingest(sample(lat=3,lng=3));
 ok('earlier original positions remain byte equivalent as rows',all(p in json.loads(sql('SELECT jsonb_agg(to_jsonb(p) ORDER BY id)::text FROM tracker_positions p;')) for p in json.loads(pre)))
 raw=sample(recorded_at=(origin+datetime.timedelta(seconds=1000)).isoformat(timespec='microseconds'))
 raw_receipt=ingest(raw)
 ok('raw acquisition text and payload preserved',json.loads(sql('SELECT raw_payload FROM gps_ingestion_private.receipts WHERE id='+lit(raw_receipt['receipt_id'])+';'))==raw and raw_receipt['recorded_at']==raw['recorded_at'])
 legacy_parallel=sample(recorded_at=(origin+datetime.timedelta(seconds=1001)).isoformat());legacy_parallel.pop('client_position_id');n=count('tracker_positions')
 with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:results=list(pool.map(lambda _:ingest(legacy_parallel),range(2)))
 ok('parallel exact legacy requests produce one original',count('tracker_positions')==n+1 and len({v['position_id'] for v in results})==1)
 sql(f"INSERT INTO gps_ingestion_private.tracker_policy(org_id,user_id,profile,confirmations,dwell_seconds) VALUES('{ORG}','{USER}','fleet',1,0);")
 base_at=origin+datetime.timedelta(seconds=1100)
 ok('profile change initializes context without inventing transition',ingest(sample(lat=2,lng=2,recorded_at=base_at.isoformat()))['events_created']==0)
 ok('fleet profile uses its own confirmation count',ingest(sample(lat=1,lng=1,recorded_at=(base_at+datetime.timedelta(seconds=1)).isoformat()))['events_created']==1)
 sql(f"UPDATE tracker_runtime_sessions SET revoked_at=now() WHERE access_token_hash='{TOKEN}';")
 bad('revoked runtime rejected even if active flag remains true',call(outside),'PT401');sql(f"UPDATE tracker_runtime_sessions SET revoked_at=NULL WHERE access_token_hash='{TOKEN}';")
 bad('physical rollback refuses used data', (BASE/'evolution_3b_remove_reviewed.sql').read_text(encoding='utf-8'),'55000')
 positions_before=count('tracker_positions');receipts_before=count('gps_ingestion_private.receipts');events_before=count('tracker_geofence_events')
 sql((BASE/'evolution_3b_stop.sql').read_text(encoding='utf-8'))
 bad('logical stop blocks service RPC',call(sample()),'42501')
 ok('logical stop preserves all originals and evidence',count('tracker_positions')==positions_before and count('gps_ingestion_private.receipts')==receipts_before and count('tracker_geofence_events')==events_before)
 result={'status':'GO_LOCAL' ,'postgres':sql('SHOW server_version;'),'checks':checks,'count':len(checks),'migration_sha256':hashlib.sha256((ROOT/'supabase/migrations/20261229150239_evolution_3b_gps_ingestion_preview.sql').read_bytes()).hexdigest(),'remote':False}
 (ROOT/'outputs/EVOLUTION_3B_LOCAL_RESULTS.json').write_text(json.dumps(result,indent=2),encoding='utf-8');print(json.dumps({'status':'GO_LOCAL','passed':len(checks)}),flush=True)
finally:
 if created:subprocess.run(['docker','rm','-f',CONTAINER],capture_output=True,timeout=30,check=False)
