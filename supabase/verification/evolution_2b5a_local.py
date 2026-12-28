"""Evolution 2B.4 joint migration suite (2B.3 tests remain unchanged): synthetic PostgreSQL/PostGIS, no network/ports or remote URL."""
from pathlib import Path
import subprocess,uuid,time,json,hashlib,sys
ROOT=Path(__file__).resolve().parents[2];BASE=Path(__file__).resolve().parent
MIG=ROOT/'supabase/migrations/20261227204019_evolution_2b3_geofence_write_preview.sql'
CONTAINER='geofield-evo2b5a-test-'+uuid.uuid4().hex[:8];DB='evolution_'+uuid.uuid4().hex[:8]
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
 if len(checks)%25==0:print(str(len(checks))+' checks passed',flush=True)
def bad(label,q,code='42501'):
 p=run(q)
 if not (p.returncode!=0 and code in p.stderr):print('Unexpected SQL outcome '+label+': '+str(p.returncode)+' '+p.stderr[:1200],flush=True)
 ok(label,p.returncode!=0 and code in p.stderr)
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
 created=True
 p=subprocess.run(['docker','run','-d','--name',CONTAINER,'--pull','never','--network','none','--memory','768m','--cpus','2','--pids-limit','128','--user','postgres','--entrypoint','sh','--tmpfs','/tmp:rw,mode=1777','public.ecr.aws/supabase/postgres:17.6.1.063','-c','initdb -D /tmp/evo-pg --auth=trust >/tmp/init.log && exec postgres -D /tmp/evo-pg -c listen_addresses= -c unix_socket_directories=/tmp'],capture_output=True,text=True,timeout=60)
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
 sql("CREATE TABLE org_tenant_map(org_id uuid PRIMARY KEY,tenant_id uuid NOT NULL);CREATE FUNCTION ensure_tenant_id_for_org(p_org_id uuid) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE t uuid;BEGIN SELECT tenant_id INTO t FROM public.org_tenant_map WHERE org_id=p_org_id;IF t IS NULL THEN INSERT INTO public.org_tenant_map VALUES(p_org_id,p_org_id) ON CONFLICT DO NOTHING;SELECT tenant_id INTO t FROM public.org_tenant_map WHERE org_id=p_org_id;END IF;RETURN t;END $$;")
 sql("CREATE FUNCTION trg_geocercas_set_tenant_id() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN IF TG_OP='INSERT' OR NEW.org_id IS DISTINCT FROM OLD.org_id OR NEW.tenant_id IS NULL OR NEW.tenant_id IS DISTINCT FROM public.ensure_tenant_id_for_org(NEW.org_id) THEN NEW.tenant_id:=public.ensure_tenant_id_for_org(NEW.org_id);END IF;RETURN NEW;END $$;CREATE TRIGGER geocercas_set_tenant_id BEFORE INSERT OR UPDATE ON geocercas FOR EACH ROW EXECUTE FUNCTION trg_geocercas_set_tenant_id();")
 # A real compatibility case: tenant UUID differs from organization UUID.
 tenant=str(uuid.uuid4());sql(f"INSERT INTO org_tenant_map VALUES('{ORG}','{tenant}');")
 sql(MIG.read_text(encoding='utf-8'))
 MIG4=ROOT/'supabase/migrations/20261228010813_evolution_2b4_geofence_authorization_preview.sql'
 sql("CREATE TABLE tracker_assignments(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),org_id uuid,geofence_id uuid,tracker_user_id uuid,active boolean,start_date date,end_date date);")
 write(action='create',data={'name':'Default A','geojson':POLY})
 write(model='geocercas',action='create',id=LEGACY,data={'nombre':'Assigned legacy','geojson':POLY,'personal_ids':[PERSON]})
 mirror=sql(f"SELECT id FROM geofences WHERE source_geocerca_id='{LEGACY}';")
 write(org=OTHER,actor=SECOND,action='create',id=FOREIGN,data={'name':'Default B','geojson':POLY})
 other_legacy=str(uuid.uuid4());write(org=OTHER,actor=SECOND,model='geocercas',action='create',id=other_legacy,data={'nombre':'Legacy B','geojson':POLY})
 other_mirror=sql(f"SELECT id FROM geofences WHERE source_geocerca_id='{other_legacy}';")
 inactive=str(uuid.uuid4());write(action='create',id=inactive,data={'name':'Inactive','geojson':POLY,'active':False})
 unassigned=str(uuid.uuid4());write(action='create',id=unassigned,data={'name':'Unassigned','geojson':POLY})
 sql(f"INSERT INTO geocerca_geofence_map VALUES('{ORG}','{LEGACY}','{mirror}'),('{OTHER}','{other_legacy}','{other_mirror}'),('{ORG}','{uuid.uuid4()}','{FOREIGN}');")
 sql(f"INSERT INTO tracker_assignments(org_id,geofence_id,tracker_user_id,active,start_date,end_date) VALUES('{ORG}','{mirror}','{TRACKER}',NULL,(now() AT TIME ZONE 'UTC')::date,(now() AT TIME ZONE 'UTC')::date);")
 # Representative old permissive policies, owner views, column ACLs and definer wrapper.
 for t in ['geofences','geocercas','geocerca_geofence_map']:
  sql(f"ALTER TABLE {t} ENABLE ROW LEVEL SECURITY;CREATE POLICY old_open ON {t} FOR ALL TO authenticated USING(true) WITH CHECK(true);GRANT ALL ON {t} TO anon,authenticated,service_role;")
 sql("GRANT UPDATE(name) ON geofences TO authenticated;GRANT UPDATE(geofence_id) ON geocerca_geofence_map TO authenticated;")
 sql("CREATE VIEW v_geocercas_tracker_ui AS SELECT * FROM geocercas WHERE NOT is_deleted;CREATE VIEW local_nested_view AS SELECT * FROM v_geocercas_tracker_ui;GRANT SELECT ON v_geocercas_tracker_ui,local_nested_view TO authenticated;")
 sql("CREATE FUNCTION local_old_writer(uuid) RETURNS void LANGUAGE sql SECURITY DEFINER AS $$ UPDATE public.geofences SET description='bypassed' WHERE id=$1 $$;GRANT EXECUTE ON FUNCTION local_old_writer(uuid) TO authenticated,service_role;")
 sql("CREATE FUNCTION create_geocerca_safe(text,jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$ BEGIN RETURN '{\"ok\":true}';END $$;")
 MIG5=ROOT/'supabase/migrations/20261228012948_evolution_2b5a_geofence_contract_preview.sql'
 bad('readiness installation refuses incomplete 2B3-only package',MIG5.read_text(),'55000')
 before=snapshot();history=sql('SELECT count(*) FROM operation_geofence_versions;')
 # Exact source precondition fails closed on drift, with no partial policies/capability.
 sql("ALTER FUNCTION geofence_write_private.require_writer(uuid,uuid) RENAME TO local_original_guard;CREATE FUNCTION geofence_write_private.require_writer(uuid,uuid) RETURNS void LANGUAGE plpgsql AS $$ BEGIN RETURN;END $$;")
 bad('installation rejects drifted guard',MIG4.read_text(),'55000');ok('failed install does not leave scope table',sql("SELECT to_regclass('geofence_write_private.write_scope') IS NULL;")=='t')
 sql('DROP FUNCTION geofence_write_private.require_writer(uuid,uuid);ALTER FUNCTION geofence_write_private.local_original_guard(uuid,uuid) RENAME TO require_writer;')
 sql(MIG4.read_text());sql(MIG5.read_text());sql(source('_evolution_2b5b_fix01_organization_status_preview.sql'));sql((BASE/'evolution_2b5a_verify.sql').read_text());ok('joint installation preserves all source and history bytes',snapshot()==before)
 sql((BASE/'evolution_2b3_verify.sql').read_text());sql((BASE/'evolution_2b4_verify.sql').read_text());ok('both metadata verifiers pass',True)
 bad('repeat install aborts atomically',MIG4.read_text(),'55000');ok('failed repeat retains rows',snapshot()==before)
 def auth(user=OWNER,claims=None):return prefix('authenticated',{'role':'authenticated','sub':user} if claims is None else claims)
 def count(t,user=OWNER,where='true'):return int(sql(auth(user)+f'SELECT count(*) FROM {t} WHERE '+where+';'))
 # Reproduce deployed organizations RLS with zero policies; do not grant table access.
 sql("ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;ALTER TABLE memberships ENABLE ROW LEVEL SECURITY;ALTER TABLE org_members ENABLE ROW LEVEL SECURITY;CREATE POLICY self ON memberships FOR SELECT TO authenticated USING(user_id=auth.uid());CREATE POLICY self ON org_members FOR SELECT TO authenticated USING(user_id=auth.uid());")
 sql((BASE/'evolution_2b5b_fix01_verify.sql').read_text())
 def orgrole(user=OWNER,org=ORG):return sql(auth(user)+f"SELECT coalesce(public.read_geofence_organization_role('{org}'),'DENIED');")
 ok('FIX01 reproduces hidden organizations',sql(auth()+"SELECT count(*) FROM organizations;")=='0')
 ok('FIX01 owner uses authorized predicate without table access',orgrole()=='owner')
 ok('FIX01 admin authorized in own org',orgrole(SECOND,OTHER)=='admin')
 ok('FIX01 tracker role retained without write elevation',orgrole(TRACKER)=='tracker')
 ok('FIX01 roles do not cross orgs',orgrole(OWNER,OTHER)=='tracker')
 ok('FIX01 external and missing org indistinguishable',orgrole(OUTSIDER)==orgrole(OUTSIDER,str(uuid.uuid4()))=='DENIED')
 for q,reset,label in [
  (f"UPDATE organizations SET suspended=true WHERE id='{ORG}';",f"UPDATE organizations SET suspended=false WHERE id='{ORG}';",'suspended'),
  (f"UPDATE organizations SET active=false WHERE id='{ORG}';",f"UPDATE organizations SET active=true WHERE id='{ORG}';",'inactive'),
  (f"UPDATE memberships SET revoked_at=now() WHERE org_id='{ORG}' AND user_id='{OWNER}';",f"UPDATE memberships SET revoked_at=null WHERE org_id='{ORG}' AND user_id='{OWNER}';",'revoked'),
  (f"UPDATE org_members SET is_active=false WHERE org_id='{ORG}' AND user_id='{OWNER}';",f"UPDATE org_members SET is_active=true WHERE org_id='{ORG}' AND user_id='{OWNER}';",'canonical revoked'),
  (f"UPDATE org_members SET role='unknown' WHERE org_id='{ORG}' AND user_id='{OWNER}';",f"UPDATE org_members SET role='owner' WHERE org_id='{ORG}' AND user_id='{OWNER}';",'unknown role')]:
  sql(q);ok('FIX01 '+label+' denied immediately',orgrole()=='DENIED');sql(reset)
 ok('FIX01 forged runtime claim denied',sql(auth(OWNER,{'role':'service_role','sub':OWNER})+f"SELECT public.read_geofence_organization_role('{ORG}') IS NULL;")=='t')
 for role in ['anon','service_role']:bad('FIX01 no execute '+role,prefix(role,{'role':role,'sub':OWNER})+f"SELECT public.read_geofence_organization_role('{ORG}');")
 before_fix=snapshot();sql((BASE/'evolution_2b5b_fix01_rollback.sql').read_text());bad('FIX01 logical rollback closed',auth()+f"SELECT public.read_geofence_organization_role('{ORG}');")
 ok('FIX01 rollback preserves rows',snapshot()==before_fix)
 sql((BASE/'evolution_2b5b_fix01_recover.sql').read_text())
 sql((BASE/'evolution_2b5b_fix01_verify.sql').read_text());ok('FIX01 recovery exact predicate works',orgrole()=='owner')
 ok('manager sees only own organization catalog',count('geofences',where=f"org_id='{OTHER}'")==1 and count('geofences',where=f"org_id='{ORG}'")==4)
 ok('owner A is only tracker in B (default only)',count('geofences',where=f"org_id='{OTHER}' AND id<>'{FOREIGN}'")==0)
 ok('admin B sees its full catalog',count('geofences',SECOND)==2)
 ok('external user sees no catalog',count('geofences',OUTSIDER)==0)
 ok('tracker sees default and date-valid assigned only',count('geofences',TRACKER)==2)
 ok('tracker cannot see inactive or unassigned',count('geofences',TRACKER,f"id IN ('{inactive}','{unassigned}')")==0)
 ok('map manager sees only coherent local correspondence',count('geocerca_geofence_map')==1)
 ok('tracker map read requires assigned canonical',count('geocerca_geofence_map',TRACKER)==1)
 ok('foreign admin cannot see A map',count('geocerca_geofence_map',SECOND,f"org_id='{ORG}'")==0)
 ok('legacy reads require explicit source assignment',count('geocercas',TRACKER)==1)
 ok('owner view preserves RLS',count('v_geocercas_tracker_ui',TRACKER)==1 and count('v_geocercas_tracker_ui',OUTSIDER)==0)
 ok('indirect owner view preserves RLS',count('local_nested_view',OUTSIDER)==0)
 for value,label in [('false','inactive'),('NULL','null coalesces active')]:
  sql(f"UPDATE tracker_assignments SET active={value};");ok('assignment '+label,count('geofences',TRACKER)==(1 if value=='false' else 2))
 sql("UPDATE tracker_assignments SET start_date=(now() AT TIME ZONE 'UTC')::date-2,end_date=(now() AT TIME ZONE 'UTC')::date-1;")
 ok('expired assignment denied',count('geofences',TRACKER)==1 and count('geocerca_geofence_map',TRACKER)==0)
 sql("UPDATE tracker_assignments SET start_date=NULL,end_date=NULL;");ok('missing dates do not satisfy assignment',count('geofences',TRACKER)==1)
 sql("UPDATE tracker_assignments SET start_date=(now() AT TIME ZONE 'UTC')::date,end_date=(now() AT TIME ZONE 'UTC')::date;")
 ok('assignment dates use UTC across session zones',sql("SET timezone='Pacific/Kiritimati';"+auth(TRACKER)+f"SELECT geofence_write_private.can_read_geofence('{ORG}','{mirror}');")=='t')
 for change,reset,label in [(f"UPDATE memberships SET revoked_at=now() WHERE org_id='{ORG}' AND user_id='{TRACKER}';",f"UPDATE memberships SET revoked_at=null WHERE org_id='{ORG}' AND user_id='{TRACKER}';",'membership revoked'),(f"UPDATE org_members SET is_active=false WHERE org_id='{ORG}' AND user_id='{TRACKER}';",f"UPDATE org_members SET is_active=true WHERE org_id='{ORG}' AND user_id='{TRACKER}';",'canonical revoked'),(f"UPDATE organizations SET suspended=true WHERE id='{ORG}';",f"UPDATE organizations SET suspended=false WHERE id='{ORG}';",'org suspended'),(f"UPDATE org_members SET role='unknown' WHERE org_id='{ORG}' AND user_id='{TRACKER}';",f"UPDATE org_members SET role='tracker' WHERE org_id='{ORG}' AND user_id='{TRACKER}';",'unknown role')]:
  sql(change);ok(label+' removes all target reads',count('geofences',TRACKER)==0 and count('geocercas',TRACKER)==0 and count('geocerca_geofence_map',TRACKER)==0);sql(reset)
 sql(f"INSERT INTO memberships(org_id,user_id,role) VALUES('{ORG}','{TRACKER}','admin');");ok('multiple contradictory roles fail closed',count('geofences',TRACKER)==0);sql(f"DELETE FROM memberships WHERE org_id='{ORG}' AND user_id='{TRACKER}' AND role='admin';")
 ok('forged service runtime claim cannot elevate reader',sql(auth(TRACKER,{'role':'service_role','sub':TRACKER})+'SELECT count(*) FROM geofences;')=='0')
 for role in ['anon','authenticated','service_role']:
  pre=prefix(role,{'role':role,'sub':OWNER})
  for table,patch in [('geofences',"description='raw'"),('geocercas',"descripcion='raw'"),('geocerca_geofence_map',"org_id=org_id")]:
   bad(role+' direct update denied '+table,pre+f'UPDATE {table} SET {patch};')
   bad(role+' direct delete denied '+table,pre+f'DELETE FROM {table};')
   bad(role+' direct truncate denied '+table,pre+f'TRUNCATE {table};')
  bad(role+' cannot call legacy sync',pre+f"SELECT sync_geocerca_to_geofence('{LEGACY}');")
  bad(role+' cannot call default helper',pre+f"SELECT ensure_default_geofence_for_org('{ORG}');")
  bad(role+' cannot call fake-success wrapper',pre+"SELECT create_geocerca_safe('x','{}');")
  bad(role+' cannot mint scope',pre+f"INSERT INTO geofence_write_private.write_scope VALUES(pg_current_xact_id(),pg_backend_pid(),'{ORG}','{OWNER}');")
  bad(role+' cannot call private authorizer',pre+f"SELECT geofence_write_private.require_writer('{ORG}','{OWNER}');")
 bad('owner definer wrapper cannot bypass guard',auth()+f"SELECT local_old_writer('{FENCE}');")
 for t in ['geofences','geocercas','geocerca_geofence_map']:
  bad('postgres direct row DML also needs scope '+t,f'UPDATE {t} SET org_id=org_id;')
  bad('postgres truncate blocked '+t,f'TRUNCATE {t}'+(',asignaciones' if t=='geofences' else '')+';')
 bad('GUC cannot forge capability',"SET geofield.writer_actor='"+OWNER+"';UPDATE geofences SET description='forged';")
 ok('all rejected mutations leave sources and history intact',snapshot()==before)
 new=str(uuid.uuid4());r=write(action='create',id=new,data={'name':'Authorized after hardening','geojson':POLY});ok('authorized writer still returns original identity',r['id']==new and r['actor_id']==OWNER)
 write(id=new,data={'description':'Authorized update'})
 write(model='geocercas',id=LEGACY,data={'descripcion':'Authorized bridge','personal_ids':[PERSON]})
 ok('distinct tenant mapping survives authorized update',sql(f"SELECT tenant_id FROM geocercas WHERE id='{LEGACY}';")==tenant)
 new_legacy=str(uuid.uuid4());write(model='geocercas',action='create',id=new_legacy,data={'nombre':'New mapped tenant','geojson':POLY});ok('new legacy preserves tenant contract',sql(f"SELECT tenant_id FROM geocercas WHERE id='{new_legacy}';")==tenant)
 ok('legacy bridge still updates same mirror',sql(f"SELECT id FROM geofences WHERE source_geocerca_id='{LEGACY}' AND description='Authorized bridge';")==mirror)
 ok('history quota triggers retained',sql('SELECT count(*) FROM operation_geofence_versions;')!=history)
 ok('no scope remains after return',sql('SELECT count(*) FROM geofence_write_private.write_scope;')=='0')
 before=snapshot();bad('writer followed by old definer in same transaction denied','BEGIN;'+prefix()+call(id=new,data={'description':'Should roll back'})+'RESET ROLE;'+f"SELECT local_old_writer('{new}');")
 ok('post-return bypass failure rolls back writer',snapshot()==before)
 bad('invalid geometry still atomic',prefix()+call(id=new,data={'geojson':{'type':'Polygon','coordinates':[[[0,0],[2,2],[2,0],[0,2],[0,0]]]}}),'22023');ok('failure leaks no scope',sql('SELECT count(*) FROM geofence_write_private.write_scope;')=='0')
 write(id=FENCE,action='delete');ok('default helper operates through restricted trigger',sql(f"SELECT count(*) FROM geofences WHERE org_id='{ORG}' AND active AND is_default;")=='1')
 # Same native two-session barriers used by 2B.3, now with BOTH migrations installed.
 p=start(f"BEGIN;UPDATE memberships SET revoked_at=now() WHERE org_id='{ORG}' AND user_id='{OWNER}';SELECT pg_sleep(1.2);COMMIT;",'evo2b4_revoke');wait_sleep('evo2b4_revoke');bad('joint concurrent revocation defeats writer',prefix()+call(id=new));p.communicate(timeout=10);ok('revoker commits',p.returncode==0)
 sql(f"UPDATE memberships SET revoked_at=null WHERE org_id='{ORG}' AND user_id='{OWNER}';")
 p=start('BEGIN;'+prefix()+call(id=new,data={'description':'First writer'})+'SELECT pg_sleep(1.2);COMMIT;','evo2b4_write');wait_sleep('evo2b4_write');t=time.monotonic();sql(f"UPDATE memberships SET revoked_at=now() WHERE org_id='{ORG}' AND user_id='{OWNER}';");p.communicate(timeout=10);ok('joint writer coordinates concurrent revocation',p.returncode==0 and time.monotonic()-t>.15)
 bad('joint writes after revocation denied',prefix()+call(id=new));sql(f"UPDATE memberships SET revoked_at=null WHERE org_id='{ORG}' AND user_id='{OWNER}';")
 active=int(sql(f"SELECT count(*) FROM geofences WHERE org_id='{ORG}' AND active;"));sql(f"UPDATE local_quota SET capacity={active+1} WHERE org_id='{ORG}';")
 first=str(uuid.uuid4());second=str(uuid.uuid4());p=start('BEGIN;'+prefix()+call(action='create',id=first,data={'name':'Last slot 1','geojson':POLY})+'SELECT pg_sleep(1.2);COMMIT;','evo2b4_quota');wait_sleep('evo2b4_quota');bad('joint concurrent quota last slot protected',prefix()+call(action='create',id=second,data={'name':'Last slot 2','geojson':POLY}),'P0001');p.communicate(timeout=10);ok('only one quota contender commits',p.returncode==0 and sql(f"SELECT count(*) FROM geofences WHERE id IN ('{first}','{second}');")=='1')
 bad('qualified scope cannot change UUID','BEGIN;'+f"SELECT geofence_write_private.require_writer('{ORG}','{OWNER}');UPDATE geofences SET id=gen_random_uuid() WHERE id='{new}';")
 bad('qualified scope cannot change org','BEGIN;'+f"SELECT geofence_write_private.require_writer('{ORG}','{OWNER}');UPDATE geofences SET org_id='{OTHER}' WHERE id='{new}';")
 bad('qualified scope cannot attach foreign map','BEGIN;'+f"SELECT geofence_write_private.require_writer('{ORG}','{OWNER}');INSERT INTO geocerca_geofence_map VALUES('{ORG}','{new_legacy}','{other_mirror}');")
 sql("CREATE FUNCTION local_redirect_trigger() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN NEW.org_id:='"+OTHER+"';RETURN NEW;END $$;CREATE TRIGGER zzzzzz_test_redirect BEFORE UPDATE ON geofences FOR EACH ROW EXECUTE FUNCTION local_redirect_trigger();")
 bad('final guard rejects redirection by a later BEFORE trigger',prefix()+call(id=new,data={'description':'redirect attempt'}));sql('DROP TRIGGER zzzzzz_test_redirect ON geofences;DROP FUNCTION local_redirect_trigger();')
 ok('failed nested attempts leak no scope',sql('SELECT count(*) FROM geofence_write_private.write_scope;')=='0')
 sql((BASE/'evolution_2b5a_verify.sql').read_text());ok('read-only readiness verifier passes',True)
 for role in ['anon','authenticated']:bad('readiness not exposed to '+role,prefix(role,{'role':role,'sub':OWNER})+'SELECT read_geofence_write_contract();')
 bad('service readiness requires service claim',prefix('service_role',{})+'SELECT read_geofence_write_contract();')
 def ready():return json.loads(sql(prefix()+'SELECT read_geofence_write_contract();'))['ready']
 ok('service reads exact ready contract',ready() is True)
 sql('GRANT UPDATE(name) ON geofences TO authenticated;');ok('readiness detects write column grant',ready() is False);sql('REVOKE UPDATE(name) ON geofences FROM authenticated;')
 sql('ALTER TABLE geofences DISABLE TRIGGER zzzz_evolution_geofence_final_guard;');ok('readiness detects disabled final guard',ready() is False);sql('ALTER TABLE geofences ENABLE TRIGGER zzzz_evolution_geofence_final_guard;')
 sql('GRANT EXECUTE ON FUNCTION ensure_default_geofence_for_org(uuid) TO authenticated;');ok('readiness detects helper exposure',ready() is False);sql('REVOKE EXECUTE ON FUNCTION ensure_default_geofence_for_org(uuid) FROM authenticated;')
 sql(f"UPDATE local_quota SET capacity=1000 WHERE org_id='{ORG}';")
 import os
 node=Path('C:/Program Files/WindowsApps/OpenAI.CodexPrimaryRuntime.v26-1218-836-0_26.1218.836.0_x64__3k8sg7r9htsxt/dependencies/node/bin/node.exe')
 wire=subprocess.run([str(node),str(BASE/'evolution_2b5a_http_local.mjs'),CONTAINER,DB,ORG,OWNER,TRACKER,OTHER],capture_output=True,text=True,encoding='utf-8',timeout=180)
 if wire.returncode:raise RuntimeError(wire.stderr+'\n'+wire.stdout)
 http=json.loads(wire.stdout.strip().splitlines()[-1]);ok('real local HTTP + PostgreSQL contract scenarios pass',http['passed']>=20 and http['forbidden_routes']==0)
 before=snapshot();sql((BASE/'evolution_2b5a_stop.sql').read_text());bad('combined package stop disables writer',prefix()+call(id=new));bad('combined stop disables service readiness',prefix()+'SELECT read_geofence_write_contract();');ok('stop preserves rows and history',snapshot()==before)
 sql('ALTER TABLE geofences DISABLE TRIGGER zzzz_evolution_geofence_final_guard;');bad('recovery aborts if protection missing',(BASE/'evolution_2b5a_recover.sql').read_text(),'55000');ok('failed recovery does not reopen execution',sql("SELECT has_function_privilege('service_role','public.write_geofence_authorized(uuid,uuid,text,text,uuid,jsonb)','EXECUTE');")=='f');sql('ALTER TABLE geofences ENABLE TRIGGER zzzz_evolution_geofence_final_guard;')
 sql((BASE/'evolution_2b5a_recover.sql').read_text());ok('safe recovery returns ready without replay',ready() is True);ok('recovery changes no business/history rows',snapshot()==before)
 before=snapshot();sql((BASE/'evolution_2b4_rollback.sql').read_text());bad('safe rollback stops backend writer',prefix()+call(id=new));ok('rollback preserves all sources/history',snapshot()==before);sql((BASE/'evolution_2b4_verify.sql').read_text());ok('rollback retains RLS and guards',True)
 bad('2B3 physical removal aborts with 2B4 consumers',"SET geofield.rollback_inventory_verified='yes';"+(BASE/'evolution_2b3_remove_reviewed.sql').read_text(),'P0001')
 result={'status':'GO_LOCAL','passed':len(checks),'failed':0,'checks':checks,'postgres':sql('SHOW server_version;'),'postgis':sql("SELECT extversion FROM pg_extension WHERE extname='postgis';"),'network':'none','ports':[],'remote_sql':False,'api_writes_enabled':False,'http':http,'migration_fix01_sha256':hashlib.sha256(next((ROOT/'supabase/migrations').glob('*_evolution_2b5b_fix01_organization_status_preview.sql')).read_bytes()).hexdigest(),'migration_2b5a_sha256':hashlib.sha256(MIG5.read_bytes()).hexdigest(),'migration_2b3_sha256':hashlib.sha256(MIG.read_bytes()).hexdigest(),'migration_2b4_sha256':hashlib.sha256(MIG4.read_bytes()).hexdigest()}
 out=ROOT/'outputs/EVOLUTION_2B5B_FIX01_LOCAL_RESULTS.json';out.write_text(json.dumps(result,indent=2),encoding='utf-8');print(json.dumps({k:v for k,v in result.items() if k!='checks'},indent=2))
finally:
 if created:subprocess.run(['docker','rm','-f',CONTAINER],capture_output=True,timeout=30,check=False)
