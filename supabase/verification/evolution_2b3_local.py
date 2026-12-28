"""Evolution 2B.3: synthetic PostgreSQL/PostGIS, no network/ports or remote URL."""
from pathlib import Path
import subprocess,uuid,time,json,hashlib,sys
ROOT=Path(__file__).resolve().parents[2];BASE=Path(__file__).resolve().parent
MIG=ROOT/'supabase/migrations/20261227204019_evolution_2b3_geofence_write_preview.sql'
CONTAINER='geofield-evo2b3-test-'+uuid.uuid4().hex[:8];DB='evolution_'+uuid.uuid4().hex[:8]
ORG='10000000-0000-4000-8000-000000000001';OTHER='10000000-0000-4000-8000-000000000002'
OWNER='00000000-0000-4000-8000-000000000001';TRACKER='00000000-0000-4000-8000-000000000002';SECOND='00000000-0000-4000-8000-000000000003';OUTSIDER='00000000-0000-4000-8000-000000000004'
checks=[];created=False
POLY={'type':'Polygon','coordinates':[[[0,0],[4,0],[4,4],[0,4],[0,0]],[[1,1],[1,2],[2,2],[2,1],[1,1]]]}
FENCE=str(uuid.uuid4());LEGACY=str(uuid.uuid4());FOREIGN=str(uuid.uuid4());PERSON=str(uuid.uuid4());FOREIGN_PERSON=str(uuid.uuid4())
def lit(v):return "'"+str(v).replace("'","''")+"'"
def js(v):return lit(json.dumps(v,separators=(',',':')))+'::jsonb'
def args(db=DB):return ['docker','exec','-i',CONTAINER,'psql','-h','/tmp','-X','-qAt','-U','postgres','-d',db,'-v','ON_ERROR_STOP=1','-v','VERBOSITY=verbose']
def run(q,db=DB):return subprocess.run(args(db),input=q,text=True,encoding='utf-8',capture_output=True,timeout=30)
def sql(q,db=DB):
 p=run(q,db)
 if p.returncode:raise RuntimeError(p.stderr+'\nSQL: '+q[:300])
 return p.stdout.strip()
def ok(label,value):
 checks.append({'name':label,'passed':bool(value)})
 if not value:raise AssertionError(label)
def bad(label,q,code='42501'):
 p=run(q);ok(label,p.returncode!=0 and code in p.stderr)
def prefix(role='service_role',claims=None):
 if claims is None:claims={'role':role}
 return 'SET ROLE '+role+';SET request.jwt.claims='+js(claims).replace('::jsonb','')+';'
def call(model='geofences',action='update',id=FENCE,data=None,org=ORG,actor=OWNER):
 return 'SELECT public.write_geofence_authorized('+','.join([lit(org),lit(actor),lit(model),lit(action),lit(id) if id else 'NULL',js({} if data is None else data)])+');'
def write(**kw):return json.loads(sql(prefix()+call(**kw)))
def snapshot():return sql("SELECT jsonb_build_object('g',(SELECT jsonb_agg(to_jsonb(x) ORDER BY id) FROM geofences x),'z',(SELECT jsonb_agg(to_jsonb(x) ORDER BY id) FROM geocercas x),'h',(SELECT jsonb_agg(to_jsonb(x) ORDER BY id) FROM operation_geofence_versions x),'r',(SELECT jsonb_agg(to_jsonb(x) ORDER BY id) FROM operation_geofence_reference_versions x),'map',(SELECT jsonb_agg(to_jsonb(x)) FROM geocerca_geofence_map x));")
def metadata():return sql("SELECT jsonb_build_object('functions',(SELECT jsonb_agg(jsonb_build_array(p.oid,p.prosrc,p.proacl,p.proconfig,p.prosecdef) ORDER BY p.oid) FROM pg_proc p WHERE p.proname NOT IN ('write_geofence_authorized','require_writer') AND p.pronamespace IN ('public'::regnamespace,'operation_coverage_history_private'::regnamespace,'operation_geofence_reference_private'::regnamespace)),'triggers',(SELECT jsonb_agg(jsonb_build_array(t.tgname,pg_get_triggerdef(t.oid)) ORDER BY t.tgname) FROM pg_trigger t WHERE NOT t.tgisinternal),'tables',(SELECT jsonb_agg(jsonb_build_array(c.relname,c.relacl,c.relrowsecurity,c.relforcerowsecurity) ORDER BY c.relname) FROM pg_class c WHERE c.relnamespace='public'::regnamespace AND c.relkind IN ('r','p')));")
def source(name):return next((ROOT/'supabase/migrations').glob('*'+name)).read_text(encoding='utf-8-sig')
def wait_sleep(name):
 deadline=time.monotonic()+8
 while time.monotonic()<deadline:
  if sql("SELECT EXISTS(SELECT 1 FROM pg_stat_activity WHERE application_name="+lit(name)+" AND wait_event='PgSleep');")=='t':return
  time.sleep(.05)
 raise RuntimeError('native concurrency barrier unavailable '+name)
def start(q,name):
 p=subprocess.Popen(args(),stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True,encoding='utf-8')
 p.stdin.write('SET application_name='+lit(name)+';'+q);p.stdin.close();p.stdin=None
 return p
try:
 p=subprocess.run(['docker','run','-d','--name',CONTAINER,'--pull','never','--network','none','--memory','768m','--cpus','2','--pids-limit','128','--user','postgres','--entrypoint','sh','--tmpfs','/tmp:rw,mode=1777','public.ecr.aws/supabase/postgres:17.6.1.063','-c','initdb -D /tmp/evo-pg --auth=trust >/tmp/init.log && exec postgres -D /tmp/evo-pg -c listen_addresses= -c unix_socket_directories=/tmp'],capture_output=True,text=True,timeout=30)
 if p.returncode:raise RuntimeError(p.stderr)
 created=True
 for _ in range(80):
  ready=subprocess.run(['docker','exec',CONTAINER,'pg_isready','-h','/tmp','-U','postgres'],capture_output=True,timeout=5)
  if ready.returncode==0:break
  time.sleep(.2)
 else:raise RuntimeError('local PostgreSQL unavailable')
 info=json.loads(subprocess.check_output(['docker','inspect',CONTAINER],text=True,timeout=10))[0]
 ok('container has no network or exposed ports',info['HostConfig']['NetworkMode']=='none' and not info['HostConfig']['PortBindings'])
 sql('CREATE DATABASE '+DB+';',db='postgres')
 sql((BASE/'evolution_2b3_fixture.sql').read_text(encoding='utf-8'))
 sql('ALTER DATABASE '+DB+' SET search_path=public,extensions;')
 sql('SET check_function_bodies=off;'+(BASE/'coverage_history_stage3db_live_functions.sql').read_text(encoding='utf-8-sig'))
 sql('''CREATE TRIGGER geofences_before_set_geom BEFORE INSERT OR UPDATE OF geojson,polygon_geojson,lat,lng,radius_m ON geofences FOR EACH ROW EXECUTE FUNCTION tg_geofences_set_geom();
 CREATE TRIGGER geofences_before_set_default BEFORE INSERT OR UPDATE OF is_default,active,org_id ON geofences FOR EACH ROW EXECUTE FUNCTION tg_geofences_before_set_default();
 CREATE TRIGGER geofences_after_ensure_default AFTER INSERT OR DELETE OR UPDATE OF is_default,active,org_id ON geofences FOR EACH ROW EXECUTE FUNCTION tg_geofences_after_ensure_default();
 CREATE TRIGGER geocercas_after_sync AFTER INSERT OR UPDATE ON geocercas FOR EACH ROW EXECUTE FUNCTION tg_geocercas_after_sync();
 CREATE TRIGGER geocercas_after_delete_sync AFTER DELETE ON geocercas FOR EACH ROW EXECUTE FUNCTION tg_geocercas_after_delete_sync();''')
 sql(source('_coverage_history_stage3da_preview.sql'));sql(source('_coverage_history_stage3db_preview.sql'));sql(source('_coverage_geofence_references_stage3ha_preview.sql'))
 sql(source('_geofence_quota_exclude_inactive.sql'))
 sql((BASE/'evolution_2b3_abuse_guard_fixture.sql').read_text(encoding='utf-8-sig'))
 sql('CREATE TRIGGER trg_saas_enforce_geocercas_abuse_guard BEFORE INSERT OR UPDATE ON geocercas FOR EACH ROW EXECUTE FUNCTION saas_enforce_geocercas_abuse_guard();')
 sql('''CREATE TRIGGER trg_enforce_geofence_limit__geofences BEFORE INSERT OR UPDATE OF org_id ON geofences FOR EACH ROW EXECUTE FUNCTION enforce_geofence_limit_geofences_only_direct();
 CREATE TRIGGER trg_enforce_geofence_limit__geocercas BEFORE INSERT OR UPDATE OF org_id ON geocercas FOR EACH ROW EXECUTE FUNCTION enforce_geofence_limit_universal();''')
 sql(f"INSERT INTO organizations(id) VALUES('{ORG}'),('{OTHER}');INSERT INTO auth.users VALUES('{OWNER}'),('{TRACKER}'),('{SECOND}'),('{OUTSIDER}');INSERT INTO local_quota VALUES('{ORG}',1000),('{OTHER}',1000);")
 for org,user,role in [(ORG,OWNER,'owner'),(ORG,TRACKER,'tracker'),(OTHER,OWNER,'tracker'),(OTHER,SECOND,'admin')]:
  sql(f"INSERT INTO org_members VALUES('{org}','{user}',true,'{role}');INSERT INTO memberships(org_id,user_id,role,is_default) VALUES('{org}','{user}','{role}',true);")
 sql(f"INSERT INTO personal VALUES('{PERSON}','{ORG}'),('{FOREIGN_PERSON}','{OTHER}');")
 before=snapshot();meta=metadata();sql('ALTER TABLE geocercas DISABLE TRIGGER trg_saas_enforce_geocercas_abuse_guard;');bad('missing abuse guard blocks installation',MIG.read_text(encoding='utf-8'),'55000');sql('ALTER TABLE geocercas ENABLE TRIGGER trg_saas_enforce_geocercas_abuse_guard;');sql(MIG.read_text(encoding='utf-8'))
 ok('installation does not change business or historical rows',snapshot()==before);ok('old definitions, ACLs, quota functions and triggers unchanged',metadata()==meta)
 sql((BASE/'evolution_2b3_verify.sql').read_text());ok('read-only metadata verification passes',True)
 bad('reinstallation aborts without changes',MIG.read_text(),'55000');ok('failed reinstall retains data',snapshot()==before)
 for role in ['anon','authenticated']:bad('public caller cannot forge actor: '+role,prefix(role,{'role':'service_role','sub':OWNER})+call())
 bad('service identity claim required',prefix('service_role',{})+call())
 for actor in [TRACKER,OUTSIDER]:bad('non-manager actor rejected '+actor[-1],prefix()+call(actor=actor))
 bad('owner in A remains tracker in B',prefix()+call(org=OTHER))
 for change,reset,label in [(f"UPDATE memberships SET revoked_at=now() WHERE org_id='{ORG}' AND user_id='{OWNER}';",f"UPDATE memberships SET revoked_at=null WHERE org_id='{ORG}' AND user_id='{OWNER}';",'revoked'),(f"UPDATE org_members SET is_active=false WHERE org_id='{ORG}' AND user_id='{OWNER}';",f"UPDATE org_members SET is_active=true WHERE org_id='{ORG}' AND user_id='{OWNER}';",'inactive'),(f"UPDATE organizations SET suspended=true WHERE id='{ORG}';",f"UPDATE organizations SET suspended=false WHERE id='{ORG}';",'suspended')]:
  sql(change);bad('reject '+label,prefix()+call());sql(reset)
 sql(f"UPDATE org_members SET role='admin' WHERE org_id='{ORG}' AND user_id='{OWNER}';");bad('role projections must agree',prefix()+call());sql(f"UPDATE org_members SET role='owner' WHERE org_id='{ORG}' AND user_id='{OWNER}';")
 bad('repeatable read mutation rejected','BEGIN ISOLATION LEVEL REPEATABLE READ;'+prefix()+call(),'PT409')
 r=write(action='create',data={'name':'Synthetic canonical','geojson':POLY});ok('canonical create preserves UUID',r['id']==FENCE and r['item']['id']==FENCE)
 ok('new canonical history captured',sql(f"SELECT count(*) FROM operation_geofence_versions WHERE geofence_id='{FENCE}';")=='1')
 initial=json.loads(sql(f"SELECT to_jsonb(g)-'geom' FROM geofences g WHERE id='{FENCE}';"));vcount=sql('SELECT count(*) FROM operation_geofence_versions;')
 r=write(data={'description':'Untracked metadata','is_default':True})
 ok('metadata update preserves identity/creator',r['item']['user_id']==OWNER and r['item']['created_at']==initial['created_at']);ok('metadata no invented history version',sql('SELECT count(*) FROM operation_geofence_versions;')==vcount)
 for field,value in [('org_id',OTHER),('tenant_id',OTHER),('id',str(uuid.uuid4())),('user_id',TRACKER),('created_at','2000-01-01'),('created_by',TRACKER),('updated_by',TRACKER),('bbox',[])]:bad('reject server-owned '+field,prefix()+call(data={field:value}),'22023')
 for field,value in [('name','Denied'),('description','Denied'),('geojson',POLY),('polygon_geojson',POLY),('lat',0),('lng',0),('radius_m',5),('active',False),('is_default',False),('source_geocerca_id',None)]:bad('tracker cannot change canonical '+field,prefix()+call(actor=TRACKER,data={field:value}))
 before=snapshot();bad('invalid geometry is atomic',prefix()+call(data={'geojson':{'type':'Polygon','coordinates':[[[0,0],[2,2],[2,0],[0,2],[0,0]]]}}),'22023');ok('invalid geometry preserves rows/history',snapshot()==before)
 changed={'type':'MultiPolygon','coordinates':[[[[0,0],[5,0],[5,5],[0,5],[0,0]]]]}
 write(data={'geojson':changed});ok('single JSON update matches PostGIS',sql(f"SELECT extensions.ST_Equals(geom,public.geojson_to_geom_4326_any(geojson)) AND polygon_geojson=geojson FROM geofences WHERE id='{FENCE}';")=='t')
 ok('original history preserves polygon hole',sql(f"SELECT extensions.ST_NumInteriorRings(extensions.ST_GeometryN(geom,1)) FROM operation_geofence_versions WHERE geofence_id='{FENCE}' AND version=1;")=='1')
 write(org=OTHER,actor=SECOND,action='create',id=FOREIGN,data={'name':'Other canonical','geojson':POLY});bad('cross-org update rejected',prefix()+call(id=FOREIGN));bad('absence gives same authorization error',prefix()+call(id=str(uuid.uuid4())))
 write(action='create',id=LEGACY,model='geocercas',data={'nombre':'Synthetic legacy','geojson':POLY,'personal_ids':[PERSON]})
 mirror=sql(f"SELECT id FROM geofences WHERE org_id='{ORG}' AND source_geocerca_id='{LEGACY}';");ok('bridge creates distinct linked UUID',bool(mirror) and mirror!=LEGACY)
 original=sql(f"SELECT geometry_sha256 FROM operation_geofence_versions WHERE geofence_id='{mirror}' AND version=1;")
 for field,value in [('name','x'),('nombre','x'),('descripcion','x'),('geojson',POLY),('polygon',POLY),('geom',POLY),('geometry',POLY),('lat',0),('lng',0),('radius_m',1),('active',False),('activa',False),('activo',False),('visible',False),('is_deleted',True),('personal_ids',[]),('asignacion_ids',[])]:bad('tracker cannot change legacy '+field,prefix()+call(model='geocercas',id=LEGACY,actor=TRACKER,data={field:value}))
 before=snapshot();bad('foreign person rejected',prefix()+call(model='geocercas',id=LEGACY,data={'personal_ids':[FOREIGN_PERSON]}));ok('reference rejection atomic',snapshot()==before)
 sql(f"INSERT INTO asignaciones VALUES('{PERSON}','{ORG}','{FENCE}'),('{FOREIGN_PERSON}','{OTHER}','{FOREIGN}');");bad('foreign assignment reference rejected',prefix()+call(model='geocercas',id=LEGACY,data={'asignacion_ids':[FOREIGN_PERSON]}));write(model='geocercas',id=LEGACY,data={'descripcion':'Metadata preserved','asignacion_ids':[PERSON]})
 ok('legacy retains mirror UUID and history',sql(f"SELECT id FROM geofences WHERE source_geocerca_id='{LEGACY}';")==mirror and sql(f"SELECT geometry_sha256 FROM operation_geofence_versions WHERE geofence_id='{mirror}' AND version=1;")==original)
 bad('legacy cannot adopt by name',prefix()+call(model='geocercas',action='create',id=str(uuid.uuid4()),data={'name':'Synthetic canonical','geojson':POLY}),'PT409');bad('source identity immutable',prefix()+call(id=FENCE,data={'source_geocerca_id':LEGACY}),'22023')
 write(action='delete');ok('referenced canonical deactivates without deletion',sql(f"SELECT NOT active FROM geofences WHERE id='{FENCE}';")=='t' and sql(f"SELECT count(*) FROM asignaciones WHERE org_id='{ORG}';")=='1')
 write(model='geocercas',id=LEGACY,action='delete');ok('legacy delete preserves both UUIDs',sql(f"SELECT is_deleted AND NOT active FROM geocercas WHERE id='{LEGACY}';")=='t' and sql(f"SELECT NOT active FROM geofences WHERE id='{mirror}';")=='t')
 circle=str(uuid.uuid4());r=write(action='create',id=circle,data={'name':'Circle','lat':0,'lng':0,'radius_m':25});ok('circle preserves center/radius',r['item']['lat']==0 and r['item']['lng']==0 and r['item']['radius_m']==25)
 bad('invalid center rejected',prefix()+call(action='create',id=str(uuid.uuid4()),data={'name':'Invalid circle','lat':95,'lng':200,'radius_m':25}),'22023')
 before=snapshot();sql(f"INSERT INTO billing_guard_events(org_id,resource_type,action) SELECT '{ORG}','geocerca','create' FROM generate_series(1,25);");bad('abuse quota guard remains effective',prefix()+call(model='geocercas',action='create',id=str(uuid.uuid4()),data={'name':'Rate denied','geojson':POLY}),'P0001');ok('abuse rejection preserves source and history',snapshot()==before);sql("DELETE FROM billing_guard_events;")
 p=start(f"BEGIN;UPDATE memberships SET revoked_at=clock_timestamp() WHERE org_id='{ORG}' AND user_id='{OWNER}';SELECT pg_sleep(1.2);COMMIT;",'evo_revoke_first');wait_sleep('evo_revoke_first');t=time.monotonic();bad('concurrent revocation wins',prefix()+call(id=circle,data={'description':'Must not commit'}));p.communicate(timeout=10);ok('writer waits then rejects',p.returncode==0 and time.monotonic()-t>.15)
 sql(f"UPDATE memberships SET revoked_at=null WHERE org_id='{ORG}' AND user_id='{OWNER}';")
 p=start('BEGIN;'+prefix()+call(id=circle,data={'description':'Before revoke'})+'SELECT pg_sleep(1.2);COMMIT;','evo_writer_first');wait_sleep('evo_writer_first');t=time.monotonic();sql(f"UPDATE memberships SET revoked_at=now() WHERE org_id='{ORG}' AND user_id='{OWNER}';");p.communicate(timeout=10);ok('revocation waits for authorized writer',p.returncode==0 and time.monotonic()-t>.15);bad('write after revocation denied',prefix()+call(id=circle,data={'description':'After revoke'}))
 sql(f"UPDATE memberships SET revoked_at=null WHERE org_id='{ORG}' AND user_id='{OWNER}';")
 p=start(f"BEGIN;UPDATE org_members SET is_active=false WHERE org_id='{ORG}' AND user_id='{OWNER}';SELECT pg_sleep(1.2);COMMIT;",'evo_canonical_revoke');wait_sleep('evo_canonical_revoke');bad('canonical concurrent revocation wins',prefix()+call(id=circle,data={'description':'Denied'}));p.communicate(timeout=10);ok('canonical revoker commits',p.returncode==0);sql(f"UPDATE org_members SET is_active=true WHERE org_id='{ORG}' AND user_id='{OWNER}';")
 active=int(sql(f"SELECT count(*) FROM geofences WHERE org_id='{ORG}' AND active=true;"));sql(f"UPDATE local_quota SET capacity={active} WHERE org_id='{ORG}';")
 before=snapshot();bad('quota failure rolls back all effects',prefix()+call(action='create',id=str(uuid.uuid4()),data={'name':'Over quota','geojson':POLY}),'P0001');ok('quota leaves rows/history unchanged',snapshot()==before);bad('reactivation quota enforced',prefix()+call(data={'active':True}),'P0001')
 sql(f"UPDATE local_quota SET capacity={active+1} WHERE org_id='{ORG}';");first=str(uuid.uuid4());second=str(uuid.uuid4())
 p=start('BEGIN;'+prefix()+call(action='create',id=first,data={'name':'Quota first','geojson':POLY})+'SELECT pg_sleep(1.2);COMMIT;','evo_quota_first');wait_sleep('evo_quota_first');bad('concurrent last slot cannot overspend quota',prefix()+call(action='create',id=second,data={'name':'Quota second','geojson':POLY}),'P0001');p.communicate(timeout=10);ok('only first quota contender commits',p.returncode==0 and sql(f"SELECT count(*) FROM geofences WHERE id IN ('{first}','{second}');")=='1')
 ok('existing definitions unchanged after writes',metadata()==meta)
 before=snapshot();sql((BASE/'evolution_2b3_rollback.sql').read_text());bad('rollback disables entrypoint',prefix()+call(id=circle));ok('rollback preserves rows/history',snapshot()==before)
 remove=(BASE/'evolution_2b3_remove_reviewed.sql').read_text();bad('removal requires reviewed inventory',remove,'P0001')
 sql("CREATE FUNCTION public.local_indirect_consumer() RETURNS jsonb LANGUAGE plpgsql AS $$ BEGIN RETURN public.write_geofence_authorized(null,null,'geofences','update',null,'{}');END $$;");bad('removal blocks PLpgSQL consumer',"SET geofield.rollback_inventory_verified='yes';"+remove,'P0001');sql('DROP FUNCTION public.local_indirect_consumer();')
 sql("CREATE VIEW public.local_sql_consumer AS SELECT public.write_geofence_authorized(null,null,'geofences','update',null,'{}') AS result;");bad('removal blocks view consumer',"SET geofield.rollback_inventory_verified='yes';"+remove,'P0001');sql('DROP VIEW public.local_sql_consumer;')
 sql("SET geofield.rollback_inventory_verified='yes';"+remove);ok('reviewed removal retains data',snapshot()==before);sql(MIG.read_text());sql((BASE/'evolution_2b3_verify.sql').read_text());ok('reinstallation succeeds without data changes',snapshot()==before)
 result={'status':'GO_LOCAL','checks':checks,'passed':len(checks),'failed':0,'postgres':sql('SHOW server_version;'),'postgis':sql("SELECT extversion FROM pg_extension WHERE extname='postgis';"),'network':'none','ports':[],'remote_sql':False,'api_writes_enabled':False,'migration_sha256':hashlib.sha256(MIG.read_bytes()).hexdigest(),'limits':['Synthetic identity tables and quota configuration/callbacks; original quota core and history/conversion bodies reused.','Old direct writers/RLS/helpers remain outside this additive contract until 2B.4.','Constructed dynamic SQL/external consumers cannot be proven absent by removal metadata checks.']}
 out=ROOT/'outputs/EVOLUTION_2B3_LOCAL_RESULTS.json';out.parent.mkdir(exist_ok=True);out.write_text(json.dumps(result,indent=2),encoding='utf-8');print(json.dumps({k:v for k,v in result.items() if k!='checks'},indent=2))
finally:
 if created:subprocess.run(['docker','rm','-f',CONTAINER],capture_output=True,timeout=15,check=True)
