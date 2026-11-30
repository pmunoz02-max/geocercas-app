"""Closed incident response foundation; PostgreSQL17, synthetic data, network none."""
import argparse,ast,concurrent.futures,hashlib,json,pathlib,subprocess,time
p=argparse.ArgumentParser();p.add_argument('--report',required=True);args=p.parse_args()
root=pathlib.Path(__file__).resolve().parents[1];release=root/'supabase/preview-releases/incidents-stage5ida';source=next(release.glob('*_preview.sql'));name='geofield-responses5ida-pg17';checks=[];started=False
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
def response(n=200,**change):
 d=dict(id="'"+u(n)+"'",org_id="'"+u(1)+"'",incident_id="'"+u(60)+"'",incident_version='1',binding_id="'"+u(100)+"'",binding_revision='1',form_id="'"+u(30)+"'",form_version_id="'"+u(40)+"'",schema_hash="(SELECT schema_hash FROM public.dynamic_form_versions WHERE id='"+u(40)+"')",actor_id="'"+u(3)+"'",operation_id="'"+u(n)+"'",answers="'{\"q1\":\"Synthetic\"}'::jsonb",captured_at="'2026-11-30T10:00:00Z'");d.update(change)
 return 'INSERT INTO public.incident_form_responses('+','.join(d)+') VALUES('+','.join(d.values())+');'
def binding(n=100,sub=None,version=40):return f"INSERT INTO public.incident_form_bindings(id,org_id,category_id,subcategory_id,form_id,form_version_id,schema_hash,created_by) VALUES('{u(n)}','{u(1)}','{u(10)}',{'NULL' if sub is None else chr(39)+u(sub)+chr(39)},'{u(30)}','{u(version)}',(SELECT schema_hash FROM public.dynamic_form_versions WHERE id='{u(version)}'),'{u(3)}');"
try:
 r=cmd(['docker','run','--rm','-d','--network','none','--name',name,'-e','POSTGRES_HOST_AUTH_METHOD=trust','postgres:17']);assert r.returncode==0,r.stderr;started=True
 for _ in range(50):
  if cmd(['docker','exec',name,'pg_isready','-h','127.0.0.1','-U','postgres']).returncode==0:break
  time.sleep(.4)
 else:raise AssertionError('Postgres unavailable')
 tree=ast.parse((root/'scripts/test-incident-capture-stage5db.py').read_text(encoding='utf8'))
 q(next(n.value for n in ast.walk(tree) if isinstance(n,ast.Constant) and isinstance(n.value,str) and n.value.startswith('CREATE ROLE anon;')))
 q('ALTER TABLE public.personal ADD COLUMN nombre text,ADD COLUMN apellido text,ADD COLUMN is_deleted boolean DEFAULT false,ADD COLUMN vigente boolean DEFAULT true,ADD COLUMN activo boolean,ADD COLUMN activo_bool boolean,ADD COLUMN fecha_inicio date,ADD COLUMN fecha_fin date,ADD UNIQUE(org_id,id);')
 tree=ast.parse((root/'scripts/test-incident-actions-stage5gb.py').read_text(encoding='utf8'))
 paths=next(ast.literal_eval(n.value) for n in ast.walk(tree) if isinstance(n,ast.Assign) and any(isinstance(t,ast.Name) and t.id=='paths' for t in n.targets))
 for path in paths[:-1]:q((root/path).read_text(encoding='utf8'))
 q((root/'supabase/preview-releases/forms-stage2a/applied.sql').read_text(encoding='utf8'))
 q('ALTER TABLE public.dynamic_form_versions ADD CONSTRAINT dynamic_version_form_reference UNIQUE(org_id,form_id,id);')
 q(next((root/'supabase/preview-releases/incidents-stage5ia').glob('*_preview.sql')).read_text(encoding='utf8'))
 q(next((root/'supabase/preview-releases/incidents-stage5ib').glob('*_preview.sql')).read_text(encoding='utf8'))
 public_hash=q("SELECT md5(string_agg(pg_get_functiondef(oid),',' ORDER BY oid)) FROM pg_proc WHERE pronamespace='public'::regnamespace;")
 q('ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO PUBLIC,anon,authenticated,service_role;ALTER DEFAULT PRIVILEGES GRANT EXECUTE ON FUNCTIONS TO PUBLIC,anon,authenticated,service_role;')
 q(source.read_text());checks.append('compiles with actual prerequisites and broad default grants')
 q((release/'ROLLBACK_REVIEW.sql').read_text());q(source.read_text());checks.append('empty rollback and reapply')
 q(f"INSERT INTO public.organizations(id) VALUES('{u(1)}'),('{u(2)}');INSERT INTO auth.users VALUES('{u(3)}');INSERT INTO public.org_members VALUES('{u(1)}','{u(3)}','owner',true);INSERT INTO public.memberships VALUES('{u(1)}','{u(3)}','owner',NULL);INSERT INTO public.org_incident_settings(org_id,enabled,updated_by) VALUES('{u(1)}',true,'{u(3)}');INSERT INTO public.geofences(id,org_id,name) VALUES('{u(50)}','{u(1)}','Synthetic');")
 for n in [10,11]:q(f"INSERT INTO public.incident_categories(id,org_id,code,label_es,created_by) VALUES('{u(n)}','{u(1)}','cat{n}','Original classification','{u(3)}');")
 q(f"INSERT INTO public.incident_subcategories(id,org_id,category_id,code,label_es,created_by) VALUES('{u(20)}','{u(1)}','{u(10)}','child','Original child','{u(3)}');")
 definition='{"schema_version":1,"title":{"es":"Synthetic"},"fields":[{"id":"q1","type":"text","label":{"es":"Place"}}]}'
 q(f"INSERT INTO public.dynamic_forms(id,org_id,code,created_by) VALUES('{u(30)}','{u(1)}','synthetic','{u(3)}');INSERT INTO public.dynamic_form_versions(id,org_id,form_id,version_number,definition,schema_hash,created_by) SELECT ('00000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'{u(1)}','{u(30)}',n-39,'{definition}','{'0'*64}','{u(3)}' FROM generate_series(40,40)n;UPDATE public.dynamic_form_versions SET revision=2,status='published' WHERE id='{u(40)}';")
 q(binding());q(binding(101,20))
 for n in [60,61,62,63]:
  q(f"INSERT INTO public.incidents(id,org_id,author_id,geofence_id,geofence_name_snapshot,title,category,severity,status,lat,lng,location_source,captured_at,observed_at) VALUES('{u(n)}','{u(1)}','{u(3)}','{u(50)}','Synthetic','Synthetic incident','other','unknown','{'closed' if n==63 else 'detected'}',0,0,'manual',now(),now());")
  if n!=62:q(f"INSERT INTO public.incident_catalog_selections(incident_id,org_id,category_id,category_version,subcategory_id,subcategory_version) VALUES('{u(n)}','{u(1)}','{u(10)}',1,{'NULL' if n!=61 else chr(39)+u(20)+chr(39)},{'NULL' if n!=61 else '1'});")
 incident_hash=q('SELECT md5(jsonb_agg(to_jsonb(i) ORDER BY id)::text) FROM public.incidents i;')
 ck('RLS enabled with zero policies',"SELECT relrowsecurity AND NOT EXISTS(SELECT FROM pg_policy WHERE polrelid=c.oid) FROM pg_class c WHERE oid='public.incident_form_responses'::regclass;")
 for role in ['anon','authenticated','service_role']:
  for priv in ['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER']:ck(role+' denied '+priv,f"SELECT NOT has_table_privilege('{role}','public.incident_form_responses','{priv}');")
  ck(role+' actual read denied',f'SET ROLE {role}; SELECT * FROM public.incident_form_responses;',fail='42501')
  ck(role+' actual insert denied',f'SET ROLE {role};'+response(),fail='42501')
  ck(role+' private trigger denied',f"SELECT NOT has_function_privilege('{role}','incident_forms_private.guard_response()','EXECUTE');")
 ck('trigger is invoker locked search path',"SELECT NOT prosecdef AND proconfig @> ARRAY['search_path=\"\"'] FROM pg_proc WHERE oid='incident_forms_private.guard_response()'::regprocedure;")
 for label,change,error in [
  ('foreign org',{'org_id':"'"+u(2)+"'"},'23503'),('legacy without classification',{'incident_id':"'"+u(62)+"'"},'incident_classification_required'),('closed incident',{'incident_id':"'"+u(63)+"'"},'incident_closed'),
  ('stale incident',{'incident_version':'2'},'incident_version_conflict'),('stale binding',{'binding_revision':'2'},'incident_form_binding_conflict'),('unknown binding',{'binding_id':"'"+u(999)+"'"},'incident_form_binding_conflict'),
  ('wrong form',{'form_id':"'"+u(99)+"'"},'incident_form_version_conflict'),('wrong version',{'form_version_id':"'"+u(99)+"'"},'incident_form_version_conflict'),('wrong schema',{'schema_hash':"'"+'f'*64+"'"},'incident_form_version_conflict'),
  ('array answers',{'answers':"'[]'::jsonb"},'23514'),('large answers',{'answers':"jsonb_build_object('q1',repeat('x',65537))"},'23514'),('infinite capture',{'captured_at':"'infinity'"},'23514'),('missing actor',{'actor_id':"'"+u(99)+"'"},'23503'),
  ('root shadowed by exact child',{'incident_id':"'"+u(61)+"'"},'incident_form_binding_conflict')]:ck(label+' rejected',response(**change),fail=error)
 q(response(binding_snapshot="'{\"forged\":true}'",classification_snapshot="'{\"forged\":true}'",answers_hash="'"+'f'*64+"'",received_at="'2000-01-01'",form_version_number='999'))
 ck('binding snapshot derived from database',f"SELECT r.binding_snapshot=to_jsonb(b) FROM public.incident_form_responses r JOIN public.incident_form_bindings b ON b.id=r.binding_id WHERE r.id='{u(200)}';")
 ck('classification snapshot original label',f"SELECT classification_snapshot->'category_snapshot'->>'label_es'='Original classification' FROM public.incident_form_responses WHERE id='{u(200)}';")
 ck('version number hash and server time derived',f"SELECT form_version_number=1 AND answers_hash=encode(sha256(convert_to(answers::text,'UTF8')),'hex') AND received_at>'2026-01-01' AND captured_at='2026-11-30T10:00:00Z'::timestamptz FROM public.incident_form_responses WHERE id='{u(200)}';")
 q(response(201,incident_id="'"+u(61)+"'",binding_id="'"+u(101)+"'"));checks.append('exact child binding accepted')
 frozen=q(f"SELECT to_jsonb(r)::text FROM public.incident_form_responses r WHERE id='{u(201)}';")
 q(f"UPDATE public.incident_form_bindings SET active=false,revision=2 WHERE id='{u(101)}';")
 q(response(202,incident_id="'"+u(61)+"'"));checks.append('root fallback when exact child inactive')
 q(f"UPDATE public.incident_categories SET label_es='Renamed',version=2 WHERE id='{u(10)}';")
 ck('historical response survives rename and binding deactivation',f"SELECT to_jsonb(r)::text FROM public.incident_form_responses r WHERE id='{u(201)}';",expected=frozen)
 ck('answers cannot change',f"UPDATE public.incident_form_responses SET answers='{{}}' WHERE id='{u(200)}';",fail='incident_form_response_immutable')
 ck('responses cannot delete',f"DELETE FROM public.incident_form_responses WHERE id='{u(200)}';",fail='incident_form_response_immutable')
 ck('duplicate operation rejected',response(203,operation_id="'"+u(200)+"'"),fail='23505')
 q(f"UPDATE public.incident_categories SET active=false WHERE id='{u(10)}';")
 ck('inactive category rejected',response(203),fail='incident_form_not_accepting');q(f"UPDATE public.incident_categories SET active=true WHERE id='{u(10)}';")
 q(f"UPDATE public.incident_subcategories SET active=false WHERE id='{u(20)}';")
 ck('inactive selected child rejects root fallback',response(203,incident_id="'"+u(61)+"'"),fail='incident_form_not_accepting');q(f"UPDATE public.incident_subcategories SET active=true WHERE id='{u(20)}';")
 q(f"UPDATE public.dynamic_forms SET active=false,revision=2 WHERE id='{u(30)}';")
 ck('inactive form rejected',response(203),fail='incident_form_not_accepting');q(f"UPDATE public.dynamic_forms SET active=true,revision=3 WHERE id='{u(30)}';")
 # Same actor/operation cannot yield two envelopes under concurrency.
 with concurrent.futures.ThreadPoolExecutor(2) as ex:results=list(ex.map(raw,[response(203,operation_id="'"+u(900)+"'"),response(204,operation_id="'"+u(900)+"'")]))
 assert sum(r.returncode==0 for r in results)==1 and any('23505' in r.stderr for r in results);checks.append('concurrent duplicate operation has exactly one stored envelope')
 q(f"UPDATE public.dynamic_form_versions SET revision=3,status='retired' WHERE id='{u(40)}';")
 ck('retired form version rejects new response',response(205),fail='incident_form_not_accepting')
 ck('historical response survives retirement',f"SELECT to_jsonb(r)::text FROM public.incident_form_responses r WHERE id='{u(201)}';",expected=frozen)
 q(f"INSERT INTO public.dynamic_form_versions(id,org_id,form_id,version_number,definition,schema_hash,created_by) VALUES('{u(41)}','{u(1)}','{u(30)}',2,'{definition}','{'0'*64}','{u(3)}');UPDATE public.dynamic_form_versions SET revision=2,status='published' WHERE id='{u(41)}';UPDATE public.incident_form_bindings SET active=false,revision=2 WHERE id='{u(100)}';")
 q(binding(102,version=41));q(response(205,binding_id="'"+u(102)+"'",form_version_id="'"+u(41)+"'",schema_hash="(SELECT schema_hash FROM public.dynamic_form_versions WHERE id='"+u(41)+"')"))
 ck('new binding records version2 without rewriting version1',f"SELECT form_version_number=2 FROM public.incident_form_responses WHERE id='{u(205)}';")
 ck('old response unchanged after replacement',f"SELECT to_jsonb(r)::text FROM public.incident_form_responses r WHERE id='{u(201)}';",expected=frozen)
 ck('nonempty rollback refused',(release/'ROLLBACK_REVIEW.sql').read_text(),fail='rollback_refused_nonempty')
 ck('incidents unchanged',"SELECT md5(jsonb_agg(to_jsonb(i) ORDER BY id)::text) FROM public.incidents i;",expected=incident_hash)
 ck('public functions unchanged',"SELECT md5(string_agg(pg_get_functiondef(oid),',' ORDER BY oid)) FROM pg_proc WHERE pronamespace='public'::regnamespace;",expected=public_hash)
 report={'stage':'5I-D-A','status':'passed','count':len(checks),'checks':checks,'sql_sha256':hashlib.sha256(source.read_bytes()).hexdigest(),'environment':'PostgreSQL17 Docker --network none; synthetic data only; no Supabase writes'}
 pathlib.Path(args.report).write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf8');print(json.dumps({'status':'passed','checks':len(checks)}))
finally:
 if started:cmd(['docker','stop',name])
