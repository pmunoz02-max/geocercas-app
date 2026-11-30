"""5D-B RPC integration on isolated PostgreSQL17. No Supabase connections."""
import argparse, concurrent.futures, hashlib, json, pathlib, subprocess, time
p=argparse.ArgumentParser();p.add_argument('--report',required=True);args=p.parse_args()
root=pathlib.Path(__file__).resolve().parents[1];name='geofield-capture5db-pg17';checks=[];started=False
sql=(root/'supabase/preview-releases/incidents-stage5db/20261130150239_incidents_catalog_capture_stage5db_preview.sql').read_text(encoding='utf8')
rollback=(root/'supabase/preview-releases/incidents-stage5db/ROLLBACK_REVIEW.sql').read_text(encoding='utf8')
def cmd(a,**kw):return subprocess.run(a,text=True,encoding='utf8',capture_output=True,**kw)
def raw(s):return cmd(['docker','exec','-i',name,'psql','-U','postgres','-X','-qAt','-v','ON_ERROR_STOP=1','-v','VERBOSITY=verbose'],input=s)
def q(s,fail=None):
 r=raw(s);assert (r.returncode!=0 and fail in r.stderr) if fail else r.returncode==0,(s,r.stderr)
 return r.stdout.strip()
def ck(label,s,expected='t',fail=None):
 v=q(s,fail)
 if not fail:assert v==expected,(label,v)
 checks.append(label)
def u(n):return f'00000000-0000-4000-8000-{n:012d}'
def lit(v):return "'"+json.dumps(v,ensure_ascii=False).replace("'","''")+"'::jsonb"
def body(i=20):return {'id':u(i),'geofence_id':u(10),'title':'Synthetic fleet test','category':'other','severity':'low','lat':0,'lng':0,'accuracy_m':0,'location_source':'gps','captured_at':'2026-01-01T00:00:00Z','observed_at':'2026-01-01T00:00:00Z','note':'Synthetic','catalog_selection':{'category_id':u(12),'category_version':1,'subcategory_id':u(13),'subcategory_version':1}}
def create(d=None,op=100,actor=3,org=1,role='service_role'):
 return f"SET ROLE {role};SELECT public.create_incident_with_catalog('{u(org)}','{u(actor)}','{u(op)}',{lit(body() if d is None else d)});"
def read(id=None,actor=3,org=1,before=None,before_id=None,role='service_role'):
 value=lambda x:'NULL' if x is None else "'"+str(x)+"'"
 return f"SET ROLE {role};SELECT public.read_incident_with_catalog('{u(org)}','{u(actor)}',{value(None if id is None else u(id))},{value(before)},{value(None if before_id is None else u(before_id))});"
def obj(s):return json.loads(q(s))
try:
 r=cmd(['docker','run','--rm','-d','--network','none','--name',name,'-e','POSTGRES_HOST_AUTH_METHOD=trust','postgres:17']);assert r.returncode==0,r.stderr;started=True
 for _ in range(40):
  if cmd(['docker','exec',name,'pg_isready','-U','postgres']).returncode==0:break
  time.sleep(.5)
 else:raise AssertionError('postgres unavailable')
 q("CREATE ROLE anon;CREATE ROLE authenticated;CREATE ROLE service_role BYPASSRLS;CREATE SCHEMA auth;CREATE SCHEMA extensions;CREATE EXTENSION pgcrypto WITH SCHEMA extensions;CREATE SCHEMA storage;CREATE TABLE storage.buckets(id text PRIMARY KEY,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);CREATE TABLE auth.users(id uuid PRIMARY KEY);CREATE TABLE public.organizations(id uuid PRIMARY KEY,active boolean NOT NULL DEFAULT true,suspended boolean NOT NULL DEFAULT false);CREATE TABLE public.memberships(org_id uuid,user_id uuid,role text,revoked_at timestamptz,PRIMARY KEY(org_id,user_id));CREATE TABLE public.org_members(org_id uuid,user_id uuid,role text,is_active boolean,PRIMARY KEY(org_id,user_id));CREATE TABLE public.geofences(id uuid PRIMARY KEY,org_id uuid,name text,active boolean);CREATE TABLE public.field_visits(id uuid PRIMARY KEY,org_id uuid,geofence_id uuid,user_id uuid);CREATE TABLE public.personal(id uuid PRIMARY KEY,org_id uuid,user_id uuid);CREATE TABLE public.asignaciones(org_id uuid,geofence_id uuid,user_id uuid,personal_id uuid,is_deleted boolean,status text,estado text,start_time timestamptz,end_time timestamptz);")
 for path in ['supabase/migrations/20261104194644_incident_core_preview.sql','supabase/migrations/20261104202018_incident_evidence_preview.sql','supabase/preview-releases/incidents-stage5a/20261130094958_incidents_catalog_foundation_stage5a_preview.sql','supabase/preview-releases/incidents-stage5b/20261130100339_incidents_catalog_api_stage5b_preview.sql','supabase/preview-releases/incidents-stage5da/20261130145240_incidents_catalog_selection_stage5da_preview.sql']:
  q((root/path).read_text(encoding='utf8'))
 old_hash=q("SELECT md5(string_agg(pg_get_functiondef(oid),',' ORDER BY proname)) FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname IN ('save_incident_core','read_incident_core','save_incident_catalog','read_incident_catalog');")
 q(sql);checks.append('new RPCs compile with real legacy core/evidence and 5A/5B/5D-A migrations')
 ck('four old RPC definitions unchanged',"SELECT md5(string_agg(pg_get_functiondef(oid),',' ORDER BY proname)) FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname IN ('save_incident_core','read_incident_core','save_incident_catalog','read_incident_catalog');",old_hash)
 q(f"INSERT INTO public.organizations(id) VALUES('{u(1)}'),('{u(2)}');INSERT INTO auth.users VALUES('{u(3)}'),('{u(4)}'),('{u(5)}'),('{u(6)}');INSERT INTO public.org_members VALUES('{u(1)}','{u(3)}','tracker',true),('{u(1)}','{u(4)}','owner',true),('{u(1)}','{u(5)}','tracker',true),('{u(2)}','{u(6)}','owner',true);INSERT INTO public.memberships SELECT org_id,user_id,role,NULL FROM public.org_members;INSERT INTO public.org_incident_settings(org_id,enabled,updated_by) VALUES('{u(1)}',true,'{u(4)}'),('{u(2)}',true,'{u(6)}');INSERT INTO public.geofences VALUES('{u(10)}','{u(1)}','Synthetic geofence',true),('{u(11)}','{u(2)}','Other org',true);INSERT INTO public.asignaciones(org_id,geofence_id,user_id,status) VALUES('{u(1)}','{u(10)}','{u(3)}','active');INSERT INTO public.incident_categories(id,org_id,code,label_es,label_en,created_by) VALUES('{u(12)}','{u(1)}','fleet','Flota','Fleet','{u(4)}'),('{u(14)}','{u(1)}','other','Otro',NULL,'{u(4)}');INSERT INTO public.incident_subcategories(id,org_id,category_id,code,label_es,created_by) VALUES('{u(13)}','{u(1)}','{u(12)}','tires','Neumáticos','{u(4)}'),('{u(15)}','{u(1)}','{u(14)}','other','Otro','{u(4)}');")
 original=obj(create());assert original['ok'] and original['observation_id'] and original['catalog_selection']['category']['label_es']=='Flota';checks.append('assigned tracker creates incident, observation, event, journal and snapshot atomically')
 assert obj(create())==original;checks.append('identical replay keeps original observation and snapshot')
 d=body();d['title']='Changed';ck('operation payload conflict',create(d),fail='operation_conflict')
 q(f"UPDATE public.incident_subcategories SET active=false,version=2 WHERE id='{u(13)}';UPDATE public.incident_categories SET active=false,label_es='Renombrada',version=2 WHERE id='{u(12)}';")
 assert obj(create())==original;checks.append('replay precedes catalog validation after rename/deactivation')
 detail=obj(read(20));assert detail['incident']['catalog_selection']==original['catalog_selection'];assert len(detail['observations'])==1 and len(detail['events'])==1;checks.append('detail returns immutable snapshots and legacy evidence/event envelope')
 ck('other tracker cannot read author incident',read(20,actor=5),fail='42501')
 assert obj(read(actor=5))['items']==[];checks.append('list does not leak another tracker snapshot')
 assert len(obj(read(actor=4))['items'])==1;checks.append('manager can list organization incidents')
 ck('foreign org denied',read(20,org=2),fail='42501')
 ck('inactive category rejects new capture',create(body(21),op=101),fail='category_unavailable')
 ck('failed capture rolls back incident and journal',f"SELECT NOT EXISTS(SELECT FROM public.incidents WHERE id='{u(21)}') AND NOT EXISTS(SELECT FROM public.incident_operations WHERE operation_id='{u(101)}');")
 q(f"UPDATE public.incident_categories SET active=true WHERE id='{u(12)}';")
 ck('stale category rejected',create(body(21),op=101),fail='category_version_conflict')
 d=body(21);d['catalog_selection']['category_version']=2
 ck('inactive child rejected',create(d,op=101),fail='subcategory_unavailable')
 q(f"UPDATE public.incident_subcategories SET active=true WHERE id='{u(13)}';")
 ck('stale child rejected',create(d,op=101),fail='subcategory_version_conflict')
 d['catalog_selection']['subcategory_version']=2;obj(create(d,op=101));checks.append('fresh explicit versions accepted without silent replacement')
 bad=body(22);bad['catalog_selection']={'category_id':u(14),'category_version':1,'subcategory_id':u(13),'subcategory_version':2}
 ck('child with wrong parent rejected',create(bad,op=102),fail='subcategory_unavailable')
 bad['catalog_selection']={'category_id':u(14),'category_version':1};obj(create(bad,op=102));checks.append('optional child accepted with null snapshot')
 d=body(23);d['catalog_selection']={'category_id':u(14),'category_version':1};d['geofence_id']=u(11)
 ck('legacy geofence authorization retained',create(d,op=103),fail='invalid_geofence')
 d['geofence_id']=u(10);ck('unassigned tracker denied',create(d,op=103,actor=5),fail='assignment_required')
 d['location_source']='manual';ck('legacy GPS requirement retained',create(d,op=103),fail='gps_required')
 d['location_source']='gps';d['category']='pest';ck('no agricultural equivalence silently assigned',create(d,op=103),fail='invalid_request')
 d['category']='other';d['catalog_selection']['label_es']='Forged';ck('client supplied labels rejected',create(d,op=103),fail='invalid_request')
 d['catalog_selection'].pop('label_es');d['catalog_selection']['category_version']='1';ck('string version rejected',create(d,op=103),fail='invalid_request')
 q(f"UPDATE public.org_members SET is_active=false WHERE user_id='{u(3)}';")
 ck('inactive canonical membership blocks replay',create(),fail='42501');ck('inactive membership blocks reads',read(20),fail='42501')
 q(f"UPDATE public.org_members SET is_active=true WHERE user_id='{u(3)}';UPDATE public.memberships SET revoked_at=now() WHERE user_id='{u(3)}';")
 ck('revoked membership blocks replay',create(),fail='42501')
 q(f"UPDATE public.memberships SET revoked_at=NULL,role='owner' WHERE user_id='{u(3)}';")
 ck('discordant membership roles blocked',create(),fail='42501')
 q(f"UPDATE public.memberships SET role='tracker' WHERE user_id='{u(3)}';UPDATE public.org_incident_settings SET enabled=false WHERE org_id='{u(1)}';")
 ck('disabled module blocks replay',create(),fail='module_disabled');assert obj(read(20))['incident'];checks.append('authorized historical read survives module disabled')
 q(f"UPDATE public.org_incident_settings SET enabled=true WHERE org_id='{u(1)}';UPDATE public.organizations SET suspended=true WHERE id='{u(1)}';")
 ck('suspended organization blocked',read(),fail='42501');q(f"UPDATE public.organizations SET suspended=false WHERE id='{u(1)}';")
 # Legacy payload/journal remain compatible; category snapshot is explicitly null.
 legacy=body(24);legacy.pop('catalog_selection');legacy['category']='disease'
 legacy_sql=f"SET ROLE service_role;SELECT public.save_incident_core('{u(1)}','{u(3)}','{u(104)}','create',{lit(legacy)});"
 first=obj(legacy_sql);assert obj(legacy_sql)==first;assert obj(read(24))['incident']['catalog_selection'] is None;checks.append('legacy create and exact replay retain category and no invented snapshot')
 ck('legacy UUID cannot be reused for catalog capture',create(body(24),op=104),fail='operation_conflict')
 ck('catalog UUID cannot be reused on legacy request',f"SET ROLE service_role;SELECT public.save_incident_core('{u(1)}','{u(3)}','{u(100)}','create',{lit({k:v for k,v in body().items() if k!='catalog_selection'})});",fail='operation_conflict')
 # Parallel duplicate deliveries create exactly one row/event/observation/journal entry.
 d=body(25);d['catalog_selection']={'category_id':u(14),'category_version':1};statement=create(d,op=105)
 with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:values=list(pool.map(raw,[statement,statement]))
 assert all(v.returncode==0 for v in values) and json.loads(values[0].stdout)==json.loads(values[1].stdout);checks.append('parallel replay returns one response')
 ck('one of each record after concurrent delivery',f"SELECT (SELECT count(*) FROM public.incidents WHERE id='{u(25)}')=1 AND (SELECT count(*) FROM public.incident_catalog_selections WHERE incident_id='{u(25)}')=1 AND (SELECT count(*) FROM public.incident_observations WHERE incident_id='{u(25)}')=1 AND (SELECT count(*) FROM public.incident_events WHERE incident_id='{u(25)}')=1 AND (SELECT count(*) FROM public.incident_operations WHERE operation_id='{u(105)}')=1;")
 # Legacy module configuration and new capture must use the same lock order.
 configure=f"SET application_name='5db-configure-test';BEGIN;SELECT pg_advisory_xact_lock(hashtextextended('incidents:{u(1)}',0));SELECT pg_sleep(1);SELECT public.save_incident_core('{u(1)}','{u(4)}','{u(106)}','configure','{{\"enabled\":false}}');COMMIT;"
 with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
  f=pool.submit(raw,configure)
  for _ in range(30):
   if q("SELECT EXISTS(SELECT FROM pg_stat_activity WHERE application_name='5db-configure-test' AND wait_event='PgSleep');")=='t':break
   time.sleep(.03)
  else:raise AssertionError('configuration lock not observed')
  d=body(26);d['catalog_selection']={'category_id':u(14),'category_version':1};r=raw(create(d,op=107));a=f.result()
 assert a.returncode==0 and r.returncode!=0 and 'module_disabled' in r.stderr,(a.stderr,r.stderr)
 checks.append('legacy configure and capture share lock order without deadlock or stale module check')
 q(f"UPDATE public.org_incident_settings SET enabled=true WHERE org_id='{u(1)}';")
 # Test page order/cursor with 101+ real legacy rows, not a mocked RPC.
 q(f"INSERT INTO public.incidents(id,org_id,author_id,geofence_id,geofence_name_snapshot,title,category,severity,lat,lng,location_source,captured_at,observed_at,received_at) SELECT ('00000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'{u(1)}','{u(3)}','{u(10)}','Synthetic','Page','other','unknown',0,0,'gps',now(),now(),now() FROM generate_series(1000,1100)n;")
 page=obj(read());assert len(page['items'])==100;last=page['items'][-1];page2=obj(f"SET ROLE service_role;SELECT public.read_incident_with_catalog('{u(1)}','{u(3)}',NULL,'{last['received_at']}','{last['id']}');")
 assert not {i['id'] for i in page['items']} & {i['id'] for i in page2['items']};assert len(page2['items'])==6;checks.append('100-row pages keep exact order and exclusive cursor without duplicates')
 for role in ['anon','authenticated']:
  ck(role+' cannot create through RPC',create(role=role),fail='42501');ck(role+' cannot read through RPC',read(role=role),fail='42501')
 for role in ['anon','authenticated','service_role']:
  ck(role+' still cannot read table',f'SET ROLE {role};SELECT * FROM public.incident_catalog_selections;',fail='42501')
  ck(role+' cannot call helper',f"SET ROLE {role};SELECT incident_catalog_private.authorize_capture('{u(1)}','{u(3)}',false);",fail='42501')
 ck('new public RPC ACL restricted',"SELECT bool_and(NOT has_function_privilege('anon',oid,'EXECUTE') AND NOT has_function_privilege('authenticated',oid,'EXECUTE') AND has_function_privilege('service_role',oid,'EXECUTE') AND proconfig @> ARRAY['search_path=\"\"']) FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname IN ('create_incident_with_catalog','read_incident_with_catalog');")
 ck('rollback refuses used history',rollback,fail='rollback_refused_nonempty')
 q('TRUNCATE public.incident_catalog_selections;');q(rollback);q(sql);checks.append('empty rollback preserves legacy and permits reapply')
 result={'stage':'5D-B','environment':'PostgreSQL17 isolated, synthetic fixtures, no network or published ports','passed':len(checks),'checks':checks,'sql_sha256':hashlib.sha256(sql.encode()).hexdigest().upper(),'remote_sql_applied':False}
 path=pathlib.Path(args.report);path.parent.mkdir(parents=True,exist_ok=True);path.write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf8');print(json.dumps({'passed':len(checks),'sql_sha256':result['sql_sha256']}))
finally:
 if started:cmd(['docker','stop',name])
