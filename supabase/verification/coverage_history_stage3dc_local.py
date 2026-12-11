from pathlib import Path
import subprocess,uuid,re,json
repo=Path(__file__).resolve().parents[2];container='geofield-stage7lf-pilot-local';database='coverage3dc_test_'+uuid.uuid4().hex[:10]
assert subprocess.check_output(['docker','inspect','--format','{{.HostConfig.NetworkMode}}',container],text=True).strip()=='none'
def run(sql,db=None,user='postgres'):
 return subprocess.run(['docker','exec','-i',container,'psql','-X','-qAt','-U',user,'-d',db or database,'-v','ON_ERROR_STOP=1','-v','VERBOSITY=verbose'],input=sql,text=True,encoding='utf-8',capture_output=True,timeout=30)
def good(sql,**kw):
 r=run(sql,**kw)
 if r.returncode:raise RuntimeError(r.stderr)
 return r.stdout.strip()
checks=[];samples=[]
def check(name,value):
 checks.append({'name':name,'passed':bool(value)})
 if not value:raise AssertionError(name)
def bad(name,sql,code,user='postgres'):
 r=run(sql,user=user);check(name,r.returncode!=0 and code in r.stderr)
org=str(uuid.uuid4());other=str(uuid.uuid4());actor=str(uuid.uuid4());tracker=str(uuid.uuid4());fence=str(uuid.uuid4());missing=str(uuid.uuid4())
geometry="extensions.ST_GeomFromText('MULTIPOLYGON(((0 0,4 0,4 4,0 4,0 0),(1 1,1 2,2 2,2 1,1 1)))',4326)"
def insert(name='Original',kind='observed',id=fence,organization=org):
 return f"INSERT INTO operation_geofence_versions(org_id,geofence_id,event_kind,name,active,geom,reason) VALUES('{organization}','{id}','{kind}','{name}',true,{geometry},'Synthetic source');"
def rpc(id=None,at=None,user=actor,organization=org):
 return f"SELECT public.read_geofence_history('{organization}','{user}',"+(f"'{id}'" if id else 'null')+','+(at or 'null')+');'
service="SET request.jwt.claims='{\"role\":\"service_role\"}';"
def read(id=None,at=None,**kw):return json.loads(good(service+rpc(id,at,**kw)))
migration=next((repo/'supabase/migrations').glob('*_coverage_history_stage3dc_preview.sql')).read_text(encoding='utf-8-sig')
rollback=(repo/'supabase/verification/coverage_history_stage3dc_rollback.sql').read_text(encoding='utf-8-sig')
good('CREATE DATABASE '+database+' OWNER postgres;',db='postgres',user='supabase_admin')
try:
 good('CREATE SCHEMA extensions;CREATE EXTENSION postgis WITH SCHEMA extensions;GRANT USAGE ON SCHEMA extensions TO postgres;',user='supabase_admin')
 good(f"""CREATE SCHEMA auth;CREATE TABLE auth.users(id uuid PRIMARY KEY);
 CREATE TABLE organizations(id uuid PRIMARY KEY,active boolean DEFAULT true,suspended boolean DEFAULT false);
 CREATE TABLE org_members(org_id uuid,user_id uuid,is_active boolean,role text);CREATE TABLE memberships(org_id uuid,user_id uuid,revoked_at timestamptz,role text);
 GRANT USAGE ON SCHEMA public TO anon,authenticated,service_role;
 INSERT INTO organizations(id) VALUES('{org}'),('{other}');INSERT INTO auth.users VALUES('{actor}'),('{tracker}');
 INSERT INTO org_members VALUES('{org}','{actor}',true,'owner'),('{org}','{tracker}',true,'tracker');
 INSERT INTO memberships VALUES('{org}','{actor}',null,'owner');""")
 good(next((repo/'supabase/migrations').glob('*_coverage_history_stage3da_preview.sql')).read_text(encoding='utf-8-sig'))
 good("CREATE TABLE operation_coverage_history_private.activation(singleton boolean primary key,activated_at timestamptz,baseline_count bigint,stopped_at timestamptz);INSERT INTO operation_coverage_history_private.activation VALUES(true,clock_timestamp(),0,null);")
 good(migration);good(rollback);good(migration);check('read rollback/reapply preserves foundation',good('select count(*) from operation_geofence_versions;')=='0')
 check('empty catalog',read()['catalog']==[])
 good(insert());v1=read(fence,'statement_timestamp()');samples.append({'value':v1,'options':{'org':org,'geofence':fence,'at':v1['requested_at']}})
 check('known snapshot and canonical geometry',v1['state']=='known' and v1['version']['number']==1 and v1['version']['geojson']['type']=='MultiPolygon' and len(v1['version']['geojson']['coordinates'][0])==2)
 check('no sensitive audit or user fields',set(v1['version'])=={'id','number','name','active','event_kind','observed_at','next_observed_at','geometry_sha256','geojson'})
 unknown=read(fence,"statement_timestamp()-interval '1 year'");check('prehistory unknown without geometry',unknown['state']=='unknown' and unknown['version'] is None);samples.append({'value':unknown,'options':{'org':org,'geofence':fence,'at':unknown['requested_at']}})
 good(insert('Renamed'));old=read(fence,f"'{v1['version']['observed_at']}'::timestamptz");check('older timestamp returns original name',old['version']['name']=='Original' and old['version']['number']==1 and old['version']['next_observed_at'] is not None)
 good(insert('Renamed','deleted'));deleted=read(fence,'statement_timestamp()');check('deleted fence has no polygon',deleted['state']=='deleted' and deleted['version']['geojson'] is None);samples.append({'value':deleted,'options':{'org':org,'geofence':fence,'at':deleted['requested_at']}})
 catalog=read();check('catalog retains deleted UUID and latest name',catalog['catalog'][0]['id']==fence and catalog['catalog'][0]['last_event']=='deleted' and catalog['catalog'][0]['latest_version']==3);samples.append({'value':catalog,'options':{'org':org}})
 good(insert('Recreated'));check('recreation reads new version',read(fence,'statement_timestamp()')['version']['number']==4)
 good('UPDATE operation_coverage_history_private.activation SET stopped_at=clock_timestamp();')
 stopped=read(fence,'statement_timestamp()');check('stopped interval unknown',stopped['state']=='unknown' and stopped['unknown_reason']=='capture_stopped' and stopped['version'] is None)
 check('pre-stop observation remains readable',read(fence,f"'{v1['version']['observed_at']}'::timestamptz")['state']=='known')
 for label,stmt,reset in [('revoked membership','UPDATE memberships SET revoked_at=now();','UPDATE memberships SET revoked_at=null;'),('inactive member','UPDATE org_members SET is_active=false;','UPDATE org_members SET is_active=true;'),('suspended organization','UPDATE organizations SET suspended=true;','UPDATE organizations SET suspended=false;')]:
  good(stmt);bad(label,service+rpc(),'42501');good(reset)
 bad('tracker cannot read',service+rpc(user=tracker),'42501')
 bad('actor cross organization denied',service+rpc(organization=other),'42501')
 bad('foreign UUID does not leak',service+rpc(missing,'statement_timestamp()'),'P0002')
 for label,query in [('infinite time',rpc(fence,"'infinity'::timestamptz")),('future time',rpc(fence,"statement_timestamp()+interval '1 day'")),('missing time',rpc(fence)),('missing fence',rpc(at='statement_timestamp()'))]:bad(label,service+query,'22023')
 bad('missing service claim',rpc(),'42501')
 bad('forged nonservice claim',"SET request.jwt.claims='{\"role\":\"authenticated\"}';"+rpc(),'42501')
 for role in ['anon','authenticated']:
  bad(role+' execute denied','SET ROLE '+role+';'+service+rpc(),'42501',user='supabase_admin')
 check('service execute allowed',bool(json.loads(good('SET ROLE service_role;'+service+rpc(),user='supabase_admin'))['catalog']))
 for role in ['anon','authenticated','service_role']:bad(role+' direct table remains denied','SET ROLE '+role+';SELECT * FROM operation_geofence_versions;','42501',user='supabase_admin')
 good('UPDATE operation_coverage_history_private.activation SET stopped_at=null;')
 good(insert(id=missing,organization=other));check('catalog organization isolation',len(read()['catalog'])==1)
 # Both real JSON serialization and the shared HTTP/browser boundary must agree.
 script="import {validateGeofenceHistory} from './lib/geofence-history.js';let s='';for await(const c of process.stdin)s+=c;for(const x of JSON.parse(s))validateGeofenceHistory(x.value,x.options);console.log('validated');"
 result=subprocess.run(['C:/Users/pmuno/AppData/Local/nvm/v24.12.0/node.exe','--input-type=module','-e',script],cwd=repo,input=json.dumps(samples),text=True,capture_output=True,timeout=30)
 check('actual PostgreSQL JSON passes shared client validator',result.returncode==0 and 'validated' in result.stdout)
 check('read-only function marked stable',good("select provolatile='s' and prosecdef and proconfig @> array['search_path=\"\"'] from pg_proc where oid='public.read_geofence_history(uuid,uuid,uuid,timestamptz)'::regprocedure;")=='t')
 check('queries do not mutate history',good('select count(*) from operation_geofence_versions;')=='5')
 bad('catalog budget rejects excess without partial result',"BEGIN;INSERT INTO operation_geofence_versions(org_id,geofence_id,event_kind,name,active,geom,reason) SELECT '"+org+"',gen_random_uuid(),'observed','Budget test',true,"+geometry+",'Synthetic budget' FROM generate_series(1,2000);"+service+rpc(),'54000')
 check('failed budget test rolls back synthetic rows',good('select count(*) from operation_geofence_versions;')=='5')
 out=repo.parents[1]/'outputs/GEOFIELD_COVERAGE_STAGE3DC_LOCAL.json';out.write_text(json.dumps({'engine':'isolated PostgreSQL17/PostGIS','passed':len(checks),'checks':checks},indent=2),encoding='utf-8');print(json.dumps({'passed':len(checks),'evidence':str(out)}))
finally:
 assert re.fullmatch(r'coverage3dc_test_[a-f0-9]{10}',database)
 good('DROP DATABASE '+database+' WITH (FORCE);',db='postgres',user='supabase_admin')
