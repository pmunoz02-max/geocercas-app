"""5I-D-B service-only RPC integration on isolated PostgreSQL17, synthetic data."""
import argparse,ast,concurrent.futures,hashlib,json,pathlib,subprocess,time
p=argparse.ArgumentParser();p.add_argument('--report',required=True);args=p.parse_args()
root=pathlib.Path(__file__).resolve().parents[1];release=root/'supabase/preview-releases/incidents-stage5idb';source=next(release.glob('*_preview.sql'));name='geofield-responses5idb-pg17';checks=[];started=False;schema_hash=None
def cmd(a,**kw):return subprocess.run(a,text=True,encoding='utf8',capture_output=True,timeout=45,**kw)
def raw(s):return cmd(['docker','exec','-i',name,'psql','-U','postgres','-X','-qAt','-v','ON_ERROR_STOP=1','-v','VERBOSITY=verbose'],input=s)
def q(s,fail=None):
 r=raw(s);assert (r.returncode!=0 and fail in r.stderr) if fail else r.returncode==0,(s,r.stderr)
 return r.stdout.strip()
def ck(label,s,expected='t',fail=None):
 v=q(s,fail)
 if not fail:assert v==expected,(label,v)
 checks.append(label)
def u(n):return f'00000000-0000-4000-8000-{n:012d}'
def body(**change):return dict(dict(id=u(200),incident_id=u(60),incident_version=1,binding_id=u(100),binding_revision=1,form_id=u(30),form_version_id=u(40),schema_hash=schema_hash,answers={'q1':'Synthetic'},captured_at='2026-11-30T10:00:00.000Z'),**change)
def call(name,d=None,op=300,actor=4,org=1):return f"SET ROLE service_role;SELECT public.{name}('{u(org)}','{u(actor)}','{u(op)}','{json.dumps(body() if d is None else d).replace(chr(39),chr(39)*2)}');"
def read(actor=4,org=1,incident=60,id=None,before=None,before_id=None):
 val=lambda v:'NULL' if v is None else "'"+str(v)+"'"
 return f"SET ROLE service_role;SELECT public.read_incident_form_responses('{u(org)}','{u(actor)}','{u(incident)}',{val(None if id is None else u(id))},{val(before)},{val(before_id)});"
def obj(s):return json.loads(q(s))
try:
 r=cmd(['docker','run','--rm','-d','--network','none','--name',name,'-e','POSTGRES_HOST_AUTH_METHOD=trust','postgres:17']);assert r.returncode==0,r.stderr;started=True
 for _ in range(50):
  if cmd(['docker','exec',name,'pg_isready','-h','127.0.0.1','-U','postgres']).returncode==0:break
  time.sleep(.4)
 else:raise AssertionError('Postgres unavailable')
 tree=ast.parse((root/'scripts/test-incident-capture-stage5db.py').read_text(encoding='utf8'));q(next(n.value for n in ast.walk(tree) if isinstance(n,ast.Constant) and isinstance(n.value,str) and n.value.startswith('CREATE ROLE anon;')))
 q('ALTER TABLE public.personal ADD COLUMN nombre text,ADD COLUMN apellido text,ADD COLUMN is_deleted boolean DEFAULT false,ADD COLUMN vigente boolean DEFAULT true,ADD COLUMN activo boolean,ADD COLUMN activo_bool boolean,ADD COLUMN fecha_inicio date,ADD COLUMN fecha_fin date,ADD UNIQUE(org_id,id);')
 tree=ast.parse((root/'scripts/test-incident-actions-stage5gb.py').read_text(encoding='utf8'));paths=next(ast.literal_eval(n.value) for n in ast.walk(tree) if isinstance(n,ast.Assign) and any(isinstance(t,ast.Name) and t.id=='paths' for t in n.targets))
 for path in paths[:-1]:q((root/path).read_text(encoding='utf8'))
 q((root/'supabase/preview-releases/forms-stage2a/applied.sql').read_text(encoding='utf8'));q('ALTER TABLE public.dynamic_form_versions ADD CONSTRAINT dynamic_version_form_reference UNIQUE(org_id,form_id,id);')
 for stage in ['5ia','5ib','5ida']:q(next((root/('supabase/preview-releases/incidents-stage'+stage)).glob('*_preview.sql')).read_text(encoding='utf8'))
 public_hash=q("SELECT md5(string_agg(pg_get_functiondef(oid),',' ORDER BY oid)) FROM pg_proc WHERE pronamespace='public'::regnamespace;")
 q('ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO PUBLIC,anon,authenticated,service_role;ALTER DEFAULT PRIVILEGES GRANT EXECUTE ON FUNCTIONS TO PUBLIC,anon,authenticated,service_role;');q(source.read_text());checks.append('compiles against actual prerequisites despite broad defaults')
 q((release/'ROLLBACK_REVIEW.sql').read_text());q(source.read_text());checks.append('empty rollback and reapply')
 q(f"INSERT INTO public.organizations(id) VALUES('{u(1)}'),('{u(2)}');INSERT INTO auth.users SELECT ('00000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid FROM generate_series(3,7)n;INSERT INTO public.org_members VALUES('{u(1)}','{u(3)}','owner',true),('{u(1)}','{u(4)}','tracker',true),('{u(1)}','{u(5)}','tracker',true),('{u(1)}','{u(6)}','admin',true),('{u(2)}','{u(7)}','owner',true);INSERT INTO public.memberships SELECT org_id,user_id,role,NULL FROM public.org_members;INSERT INTO public.org_incident_settings(org_id,enabled,updated_by) VALUES('{u(1)}',true,'{u(3)}');INSERT INTO public.geofences(id,org_id,name) VALUES('{u(50)}','{u(1)}','Synthetic'),('{u(51)}','{u(2)}','Foreign');INSERT INTO public.incident_categories(id,org_id,code,label_es,created_by) VALUES('{u(10)}','{u(1)}','synthetic','Synthetic','{u(3)}');INSERT INTO public.incident_subcategories(id,org_id,category_id,code,label_es,created_by) VALUES('{u(20)}','{u(1)}','{u(10)}','child','Synthetic child','{u(3)}');")
 definition='{"schema_version":1,"title":{"es":"Synthetic"},"fields":[{"id":"q1","type":"text","label":{"es":"Place"},"required":true,"max_length":200}]}'
 q(f"INSERT INTO public.dynamic_forms(id,org_id,code,created_by) VALUES('{u(30)}','{u(1)}','synthetic','{u(3)}');INSERT INTO public.dynamic_form_versions(id,org_id,form_id,version_number,definition,schema_hash,created_by) VALUES('{u(40)}','{u(1)}','{u(30)}',1,'{definition}','{'0'*64}','{u(3)}');UPDATE public.dynamic_form_versions SET revision=2,status='published' WHERE id='{u(40)}';INSERT INTO public.incident_form_bindings(id,org_id,category_id,form_id,form_version_id,schema_hash,created_by) VALUES('{u(100)}','{u(1)}','{u(10)}','{u(30)}','{u(40)}',(SELECT schema_hash FROM public.dynamic_form_versions WHERE id='{u(40)}'),'{u(3)}');")
 schema_hash=q(f"SELECT schema_hash FROM public.dynamic_form_versions WHERE id='{u(40)}';")
 for n,actor,org,fence in [(60,4,1,50),(61,5,1,50),(62,4,1,50),(63,4,1,50),(64,7,2,51)]:
  q(f"INSERT INTO public.incidents(id,org_id,author_id,geofence_id,geofence_name_snapshot,title,category,severity,status,lat,lng,location_source,captured_at,observed_at) VALUES('{u(n)}','{u(org)}','{u(actor)}','{u(fence)}','Synthetic','Synthetic incident','other','unknown','{'closed' if n==63 else 'detected'}',0,0,'manual',now(),now());")
  if n not in [62,64]:q(f"INSERT INTO public.incident_catalog_selections(incident_id,org_id,category_id,category_version) VALUES('{u(n)}','{u(1)}','{u(10)}',1);")
 incident_hash=q('SELECT md5(jsonb_agg(to_jsonb(i) ORDER BY id)::text) FROM public.incidents i;')
 for role in ['anon','authenticated','service_role']:
  ck(role+' no direct journal privileges',f"SELECT NOT has_table_privilege('{role}','public.incident_form_response_operations','SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER');")
  ck(role+' no direct response privileges',f"SELECT NOT has_table_privilege('{role}','public.incident_form_responses','SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER');")
 ck('journal RLS zero policies',"SELECT relrowsecurity AND NOT EXISTS(SELECT FROM pg_policy WHERE polrelid=c.oid) FROM pg_class c WHERE oid='public.incident_form_response_operations'::regclass;")
 signatures=['prepare_incident_form_response(uuid,uuid,uuid,jsonb)','save_incident_form_response(uuid,uuid,uuid,jsonb)','read_incident_form_capture(uuid,uuid,uuid)','read_incident_form_responses(uuid,uuid,uuid,uuid,timestamptz,uuid)']
 for sig in signatures:ck('service-only locked RPC '+sig,f"SELECT prosecdef AND proconfig @> ARRAY['search_path=\"\"','TimeZone=UTC','lock_timeout=2s','statement_timeout=15s'] AND has_function_privilege('service_role',oid,'EXECUTE') AND NOT has_function_privilege('anon',oid,'EXECUTE') AND NOT has_function_privilege('authenticated',oid,'EXECUTE') FROM pg_proc WHERE oid='public.{sig}'::regprocedure;")
 for actor in [5,7,99]:
  ck('unauthorized prepare '+str(actor),call('prepare_incident_form_response',actor=actor),fail='42501');ck('unauthorized read '+str(actor),read(actor=actor),fail='42501')
 ck('foreign incident refused',call('prepare_incident_form_response',body(incident_id=u(64))),fail='42501')
 ck('closed incident refuses new response',call('prepare_incident_form_response',body(incident_id=u(63))),fail='incident_closed')
 ck('legacy classification missing',call('prepare_incident_form_response',body(incident_id=u(62))),fail='incident_classification_required')
 for change,error in [({'incident_version':2},'incident_version_conflict'),({'binding_revision':2},'incident_form_binding_conflict'),({'schema_hash':'f'*64},'incident_form_version_conflict'),({'captured_at':'2099-01-01T00:00:00.000Z'},'invalid_capture_time'),({'actor_id':u(3)},'invalid_request')]:ck('invalid '+str(change),call('prepare_incident_form_response',body(**change)),fail=error)
 prepared=obj(call('prepare_incident_form_response'));assert not prepared['replay'] and prepared['context']['version']['schema_hash']==schema_hash;checks.append('prepare returns pinned definition without inserting rows')
 ck('prepare writes nothing','SELECT (SELECT count(*) FROM public.incident_form_responses)=0 AND (SELECT count(*) FROM public.incident_form_response_operations)=0;')
 original=obj(call('save_incident_form_response'));assert original['response']['actor_id']==u(4) and original['response']['binding_revision']==1;checks.append('author tracker inserts immutable response and operation atomically')
 assert obj(call('save_incident_form_response'))==original and obj(call('prepare_incident_form_response'))=={'replay':True,'result':original};checks.append('prepare and save exact replays return original result')
 ck('changed answer operation conflict',call('prepare_incident_form_response',body(answers={'q1':'Changed'})),fail='operation_conflict')
 ck('changed answer write conflict',call('save_incident_form_response',body(answers={'q1':'Changed'})),fail='operation_conflict')
 admin=obj(call('save_incident_form_response',body(id=u(201)),op=301,actor=6));assert admin['response']['actor_id']==u(6);checks.append('admin may answer another author incident with own audit actor')
 q(f"UPDATE public.incident_form_bindings SET active=false,revision=2 WHERE id='{u(100)}';UPDATE public.incidents SET status='closed',version=2 WHERE id='{u(60)}';UPDATE public.org_incident_settings SET enabled=false WHERE org_id='{u(1)}';")
 assert obj(call('prepare_incident_form_response'))['result']==original and obj(call('save_incident_form_response'))==original;checks.append('lost-response replay survives binding disable incident closure and module disable')
 ck('new write disabled module denied',call('save_incident_form_response',body(id=u(202)),op=302),fail='module_disabled')
 historical=obj(read(id=200));assert historical['response']==original['response'];checks.append('historical detail remains readable when capture disabled')
 q(f"UPDATE public.memberships SET revoked_at=now() WHERE org_id='{u(1)}' AND user_id='{u(4)}';")
 ck('revoked actor cannot replay',call('prepare_incident_form_response'),fail='42501');q(f"UPDATE public.memberships SET revoked_at=NULL WHERE user_id='{u(4)}';UPDATE public.org_incident_settings SET enabled=true WHERE org_id='{u(1)}';UPDATE public.incidents SET status='detected',version=1 WHERE id='{u(60)}';UPDATE public.incident_form_bindings SET active=true,revision=3 WHERE id='{u(100)}';")
 d=body(id=u(202),binding_revision=3);s=call('save_incident_form_response',d,op=302)
 with concurrent.futures.ThreadPoolExecutor(2) as ex:results=list(ex.map(raw,[s,s]))
 assert all(r.returncode==0 for r in results) and json.loads(results[0].stdout)==json.loads(results[1].stdout);checks.append('concurrent identical submission has one response/journal')
 a=call('save_incident_form_response',body(id=u(203),binding_revision=3),op=303);b=call('save_incident_form_response',body(id=u(204),binding_revision=3),op=303)
 with concurrent.futures.ThreadPoolExecutor(2) as ex:results=list(ex.map(raw,[a,b]))
 assert sum(r.returncode==0 for r in results)==1 and any('operation_conflict' in r.stderr for r in results);checks.append('concurrent changed payload same operation has one winner')
 q(f"ALTER TABLE public.incident_form_response_operations ADD CONSTRAINT synthetic_failure CHECK(response_id<>'{u(205)}');")
 ck('journal failure rolls back response',call('save_incident_form_response',body(id=u(205),binding_revision=3),op=305),fail='23514')
 ck('no partial response after journal failure',f"SELECT NOT EXISTS(SELECT FROM public.incident_form_responses WHERE id='{u(205)}');");q('ALTER TABLE public.incident_form_response_operations DROP CONSTRAINT synthetic_failure;')
 # Stable timestamp ties in one transaction exercise exclusive tuple cursors.
 payload=json.dumps(body(binding_revision=3))
 q(f"DO $$ DECLARE d jsonb:='{payload}';BEGIN FOR n IN 1000..1104 LOOP d:=jsonb_set(d,ARRAY['id'],to_jsonb(('00000000-0000-4000-8000-'||lpad(n::text,12,'0'))));PERFORM public.save_incident_form_response('{u(1)}','{u(4)}',('00000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,d);END LOOP;END $$;")
 page=obj(read());tail=obj(read(before=page['next']['before'],before_id=page['next']['before_id']));assert len(page['items'])==100 and page['has_more'] and len(tail['items'])==9 and not tail['has_more'];assert not set(i['id'] for i in page['items'])&set(i['id'] for i in tail['items']);checks.append('109 responses paginated100 plus9 without duplicates')
 assert all('answers' not in r and 'binding_snapshot' not in r for r in page['items']);checks.append('list excludes large answer/snapshot bodies')
 ck('partial cursor rejected',read(before='2026-01-01T00:00:00Z'),fail='invalid_cursor')
 for role in ['anon','authenticated']:
  ck(role+' actual prepare denied',call('prepare_incident_form_response').replace('SET ROLE service_role;',f'SET ROLE {role};'),fail='42501')
  ck(role+' actual read denied',read().replace('SET ROLE service_role;',f'SET ROLE {role};'),fail='42501')
 ck('journal immutable','DELETE FROM public.incident_form_response_operations;',fail='incident_form_history_preserved')
 ck('nonempty rollback refused',(release/'ROLLBACK_REVIEW.sql').read_text(),fail='rollback_refused_nonempty')
 ck('incidents unchanged',"SELECT md5(jsonb_agg(to_jsonb(i) ORDER BY id)::text) FROM public.incidents i;",expected=incident_hash)
 ck('public RPCs preserved',"SELECT md5(string_agg(pg_get_functiondef(oid),',' ORDER BY oid)) FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname NOT IN ('prepare_incident_form_response','save_incident_form_response','read_incident_form_capture','read_incident_form_responses');",expected=public_hash)
 report={'stage':'5I-D-B','status':'passed','count':len(checks),'checks':checks,'sql_sha256':hashlib.sha256(source.read_bytes()).hexdigest(),'environment':'PostgreSQL17 Docker --network none; synthetic data; no remote mutation'}
 pathlib.Path(args.report).write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf8');print(json.dumps({'status':'passed','checks':len(checks)}))
finally:
 if started:cmd(['docker','stop',name])
