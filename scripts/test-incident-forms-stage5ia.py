"""5I-A closed binding foundation, isolated PostgreSQL17, synthetic data only."""
import argparse, hashlib, json, pathlib, subprocess, time
p=argparse.ArgumentParser();p.add_argument('--report',required=True);args=p.parse_args()
root=pathlib.Path(__file__).resolve().parents[1];release=root/'supabase/preview-releases/incidents-stage5ia'
source=next(release.glob('*_preview.sql'));name='geofield-forms5ia-pg17';checks=[];started=False
def cmd(a,**kw):return subprocess.run(a,text=True,encoding='utf8',capture_output=True,timeout=45,**kw)
def q(s,fail=None):
 r=cmd(['docker','exec','-i',name,'psql','-U','postgres','-X','-qAt','-v','ON_ERROR_STOP=1','-v','VERBOSITY=verbose'],input=s)
 assert (r.returncode!=0 and fail in r.stderr) if fail else r.returncode==0,(s,r.stderr)
 return r.stdout.strip()
def ck(label,s,expected='t',fail=None):
 v=q(s,fail)
 if not fail:assert v==expected,(label,v)
 checks.append(label)
def u(n):return f'00000000-0000-4000-8000-{n:012d}'
def binding(n=100,org=1,cat=10,sub=None,form=30,version=40,hash_value=None,active=True):
 return f"INSERT INTO public.incident_form_bindings(id,org_id,category_id,subcategory_id,form_id,form_version_id,schema_hash,created_by,active) VALUES('{u(n)}','{u(org)}','{u(cat)}',{'NULL' if sub is None else chr(39)+u(sub)+chr(39)},'{u(form)}','{u(version)}',{hash_value or '(SELECT schema_hash FROM public.dynamic_form_versions WHERE id='+chr(39)+u(version)+chr(39)+')'},'{u(3)}',{str(active).lower()});"
try:
 r=cmd(['docker','run','--rm','-d','--network','none','--name',name,'-e','POSTGRES_HOST_AUTH_METHOD=trust','postgres:17']);assert r.returncode==0,r.stderr;started=True
 for _ in range(50):
  if cmd(['docker','exec',name,'pg_isready','-h','127.0.0.1','-U','postgres']).returncode==0:break
  time.sleep(.4)
 else:raise AssertionError('Postgres unavailable')
 q('CREATE ROLE anon;CREATE ROLE authenticated;CREATE ROLE service_role BYPASSRLS;CREATE SCHEMA auth;CREATE SCHEMA extensions;CREATE EXTENSION pgcrypto WITH SCHEMA extensions;CREATE TABLE auth.users(id uuid PRIMARY KEY);CREATE TABLE public.organizations(id uuid PRIMARY KEY);')
 q((root/'supabase/preview-releases/forms-stage2a/applied.sql').read_text(encoding='utf8'))
 q('ALTER TABLE public.dynamic_form_versions ADD CONSTRAINT dynamic_version_form_reference UNIQUE(org_id,form_id,id);')
 q(next((root/'supabase/preview-releases/incidents-stage5a').glob('*_preview.sql')).read_text(encoding='utf8'))
 baseline=q("SELECT md5(string_agg(pg_get_functiondef(oid),',' ORDER BY oid)) FROM pg_proc WHERE pronamespace='public'::regnamespace;")
 q('ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO PUBLIC,anon,authenticated,service_role;ALTER DEFAULT PRIVILEGES GRANT EXECUTE ON FUNCTIONS TO PUBLIC,anon,authenticated,service_role;')
 q(source.read_text(encoding='utf8'));checks.append('compiles against actual forms2A and catalog5A with broad default grants')
 q((release/'ROLLBACK_REVIEW.sql').read_text());q(source.read_text());checks.append('empty guarded rollback and reapply')
 q(f"INSERT INTO public.organizations VALUES('{u(1)}'),('{u(2)}');INSERT INTO auth.users VALUES('{u(3)}');")
 for n,org in [(10,1),(11,1),(12,2)]:q(f"INSERT INTO public.incident_categories(id,org_id,code,label_es,created_by) VALUES('{u(n)}','{u(org)}','cat{n}','Category','{u(3)}');")
 for n,cat in [(20,10),(21,11)]:q(f"INSERT INTO public.incident_subcategories(id,org_id,category_id,code,label_es,created_by) VALUES('{u(n)}','{u(1)}','{u(cat)}','child{n}','Child','{u(3)}');")
 definition='{"schema_version":1,"title":{"es":"Synthetic"},"fields":[{"id":"q1","type":"text","label":{"es":"Place"}}]}'
 for f,v,org in [(30,40,1),(31,41,2),(32,42,1)]:
  q(f"INSERT INTO public.dynamic_forms(id,org_id,code,created_by) VALUES('{u(f)}','{u(org)}','form{f}','{u(3)}');INSERT INTO public.dynamic_form_versions(id,org_id,form_id,version_number,definition,schema_hash,created_by) VALUES('{u(v)}','{u(org)}','{u(f)}',1,'{definition}','{'0'*64}','{u(3)}');")
  if v!=42:q(f"UPDATE public.dynamic_form_versions SET revision=2,status='published' WHERE id='{u(v)}';")
 ck('RLS enabled, zero policies',"SELECT relrowsecurity AND NOT EXISTS(SELECT FROM pg_policy WHERE polrelid=c.oid) FROM pg_class c WHERE oid='public.incident_form_bindings'::regclass;")
 for role in ['anon','authenticated','service_role']:
  for priv in ['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER']:ck(role+' denied '+priv,f"SELECT NOT has_table_privilege('{role}','public.incident_form_bindings','{priv}');")
  ck(role+' actual SELECT denied',f'SET ROLE {role};SELECT * FROM public.incident_form_bindings;',fail='42501')
  ck(role+' private function denied',f"SELECT NOT has_schema_privilege('{role}','incident_forms_private','USAGE') AND NOT has_function_privilege('{role}','incident_forms_private.guard_binding()','EXECUTE');")
 ck('foreign category rejected',binding(cat=12),fail='23503')
 ck('wrong child parent rejected',binding(sub=21),fail='23503')
 ck('foreign form rejected',binding(form=31,version=41),fail='23503')
 ck('wrong form version rejected',binding(form=32),fail='23503')
 ck('forged hash rejected',binding(hash_value="'"+'f'*64+"'"),fail='23503')
 ck('draft version rejected',binding(form=32,version=42),fail='incident_form_not_accepting')
 ck('inactive binding cannot target draft',binding(form=32,version=42,active=False),fail='incident_form_not_accepting')
 q(f"UPDATE public.incident_categories SET active=false WHERE id='{u(11)}';")
 ck('inactive category rejected',binding(cat=11),fail='incident_form_not_accepting')
 q(f"UPDATE public.incident_categories SET active=true WHERE id='{u(11)}';UPDATE public.incident_subcategories SET active=false WHERE id='{u(20)}';")
 ck('inactive child rejected',binding(sub=20),fail='incident_form_not_accepting')
 q(f"UPDATE public.incident_subcategories SET active=true WHERE id='{u(20)}';UPDATE public.dynamic_forms SET active=false,revision=2 WHERE id='{u(30)}';")
 ck('inactive form rejected',binding(),fail='incident_form_not_accepting')
 q(f"UPDATE public.dynamic_forms SET active=true,revision=3 WHERE id='{u(30)}';")
 q(binding());q(binding(n=101,sub=20));checks.append('root and child scopes coexist')
 ck('duplicate active root rejected',binding(n=102),fail='23505')
 ck('duplicate active child rejected',binding(n=102,sub=20),fail='23505')
 ck('stale revision rejected',f"UPDATE public.incident_form_bindings SET revision=1,active=false WHERE id='{u(100)}';",fail='PT409')
 ck('identity mutation rejected',f"UPDATE public.incident_form_bindings SET revision=2,category_id='{u(11)}' WHERE id='{u(100)}';",fail='incident_form_identity_immutable')
 ck('delete rejected',f"DELETE FROM public.incident_form_bindings WHERE id='{u(100)}';",fail='incident_form_history_preserved')
 q(f"UPDATE public.incident_form_bindings SET revision=2,active=false,updated_at='2000-01-01' WHERE id='{u(100)}';")
 ck('server update time',f"SELECT updated_at>=created_at AND updated_at>'2026-01-01' FROM public.incident_form_bindings WHERE id='{u(100)}';")
 q(binding(n=102));checks.append('deactivated history permits replacement')
 ck('reactivation conflicts with replacement',f"UPDATE public.incident_form_bindings SET revision=3,active=true WHERE id='{u(100)}';",fail='23505')
 q(f"UPDATE public.dynamic_form_versions SET revision=3,status='retired' WHERE id='{u(40)}';")
 ck('retired version rejects new active binding',binding(n=103,cat=11),fail='incident_form_not_accepting')
 q(f"UPDATE public.incident_form_bindings SET revision=2,active=false WHERE id='{u(102)}';")
 checks.append('retirement does not prevent deactivation of existing configuration')
 ck('retirement retains all binding identities',"SELECT count(*)=3 FROM public.incident_form_bindings;")
 ck('nonempty rollback refused',(release/'ROLLBACK_REVIEW.sql').read_text(),fail='rollback_refused_nonempty')
 ck('public functions unchanged',"SELECT md5(string_agg(pg_get_functiondef(oid),',' ORDER BY oid)) FROM pg_proc WHERE pronamespace='public'::regnamespace;",expected=baseline)
 report={'stage':'5I-A','status':'passed','checks':checks,'count':len(checks),'sql_sha256':hashlib.sha256(source.read_bytes()).hexdigest(),'environment':'PostgreSQL17 Docker --network none; synthetic fixtures; no Supabase mutation'}
 pathlib.Path(args.report).write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf8');print(json.dumps({'status':'passed','checks':len(checks)}))
finally:
 if started:cmd(['docker','stop',name])
