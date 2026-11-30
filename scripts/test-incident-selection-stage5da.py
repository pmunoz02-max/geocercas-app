"""Isolated PostgreSQL17 foundation checks. No remote connections."""
import argparse, concurrent.futures, hashlib, json, pathlib, subprocess, time
p=argparse.ArgumentParser();p.add_argument('--report',required=True);args=p.parse_args()
root=pathlib.Path(__file__).resolve().parents[1]
sql=(root/'supabase/preview-releases/incidents-stage5da/20261130145240_incidents_catalog_selection_stage5da_preview.sql').read_text(encoding='utf8')
rollback=(root/'supabase/preview-releases/incidents-stage5da/ROLLBACK_REVIEW.sql').read_text(encoding='utf8')
foundation=(root/'supabase/preview-releases/incidents-stage5a/20261130094958_incidents_catalog_foundation_stage5a_preview.sql').read_text(encoding='utf8')
name='geofield-selection5da-pg17';checks=[];started=False
def cmd(a,**kw):return subprocess.run(a,text=True,encoding='utf8',capture_output=True,**kw)
def raw(s):return cmd(['docker','exec','-i',name,'psql','-U','postgres','-X','-qAt','-v','ON_ERROR_STOP=1','-v','VERBOSITY=verbose'],input=s)
def q(s,fail=None):
 r=raw(s)
 assert (r.returncode!=0 and fail in r.stderr) if fail else r.returncode==0,(s,r.stderr)
 return r.stdout.strip()
def ck(label,s,expected='t',fail=None):
 value=q(s,fail)
 if not fail:assert value==expected,(label,value)
 checks.append(label)
def u(n):return f'00000000-0000-4000-8000-{n:012d}'
def insert(i=10,c=3,cv=1,s=4,sv=1,org=1):
 sub='NULL' if s is None else f"'{u(s)}'";ver='NULL' if sv is None else str(sv)
 return f"INSERT INTO public.incident_catalog_selections(incident_id,org_id,category_id,category_version,subcategory_id,subcategory_version) VALUES('{u(i)}','{u(org)}','{u(c)}',{cv},{sub},{ver});"
try:
 r=cmd(['docker','run','--rm','-d','--network','none','--name',name,'-e','POSTGRES_HOST_AUTH_METHOD=trust','postgres:17']);assert r.returncode==0,r.stderr;started=True
 for _ in range(40):
  if cmd(['docker','exec',name,'pg_isready','-U','postgres']).returncode==0:break
  time.sleep(.5)
 else:raise AssertionError('postgres not ready')
 q(f"CREATE ROLE anon;CREATE ROLE authenticated;CREATE ROLE service_role BYPASSRLS;CREATE SCHEMA auth;CREATE SCHEMA incident_catalog_private;REVOKE ALL ON SCHEMA incident_catalog_private FROM PUBLIC;CREATE TABLE auth.users(id uuid PRIMARY KEY);CREATE TABLE public.organizations(id uuid PRIMARY KEY);CREATE TABLE public.incidents(id uuid PRIMARY KEY,org_id uuid NOT NULL,category text NOT NULL,UNIQUE(org_id,id));INSERT INTO auth.users VALUES('{u(2)}');INSERT INTO public.organizations VALUES('{u(1)}'),('{u(9)}');INSERT INTO public.incidents SELECT ('00000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'{u(1)}','other' FROM generate_series(10,30)n;INSERT INTO public.incidents VALUES('{u(31)}','{u(9)}','pest');ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO PUBLIC,anon,authenticated,service_role;")
 q(foundation);q(sql);checks.append('compiles with broad default grants on isolated PostgreSQL17')
 q(f"INSERT INTO public.incident_categories(id,org_id,code,label_es,label_en,created_by) VALUES('{u(3)}','{u(1)}','fleet','Flota','Fleet','{u(2)}'),('{u(5)}','{u(1)}','other','Otro',NULL,'{u(2)}'),('{u(6)}','{u(9)}','foreign','Ajeno',NULL,'{u(2)}');INSERT INTO public.incident_subcategories(id,org_id,category_id,code,label_es,created_by) VALUES('{u(4)}','{u(1)}','{u(3)}','tires','Neumáticos','{u(2)}'),('{u(7)}','{u(1)}','{u(5)}','other','Otro','{u(2)}');")
 q(insert());ck('server derives snapshot without client labels',"SELECT category_snapshot->>'label_es'='Flota' AND subcategory_snapshot->>'label_es'='Neumáticos' AND category_snapshot->>'label_en'='Fleet' AND category_snapshot->'label_fr'='null'::jsonb AND received_at<=clock_timestamp() FROM public.incident_catalog_selections;")
 q(insert(i=11,s=None,sv=None));checks.append('optional child accepted')
 ck('duplicate incident rejected',insert(),fail='23505')
 ck('stale category rejected',insert(i=12,cv=2),fail='category_version_conflict')
 ck('stale child rejected',insert(i=12,sv=2),fail='subcategory_version_conflict')
 ck('wrong parent rejected',insert(i=12,s=7),fail='subcategory_unavailable')
 ck('foreign org category hidden',insert(i=12,c=6),fail='category_unavailable')
 ck('foreign org incident rejected',insert(i=31),fail='23503')
 ck('partial child rejected',insert(i=12,s=None,sv=1),fail='invalid_subcategory')
 ck('missing child version rejected',insert(i=12,sv=None),fail='subcategory_version_conflict')
 q(f"UPDATE public.incident_subcategories SET active=false WHERE id='{u(4)}';")
 ck('inactive child rejected',insert(i=12),fail='subcategory_unavailable')
 q(f"UPDATE public.incident_categories SET active=false WHERE id='{u(3)}';")
 ck('inactive category rejected',insert(i=12,s=None,sv=None),fail='category_unavailable')
 q(f"UPDATE public.incident_categories SET active=true,label_es='Renombrada',version=2 WHERE id='{u(3)}';UPDATE public.incident_subcategories SET active=true,label_es='Revisados',version=2 WHERE id='{u(4)}';")
 ck('old snapshots survive rename and deactivation',f"SELECT category_snapshot->>'label_es'='Flota' AND category_version=1 AND subcategory_snapshot->>'label_es'='Neumáticos' FROM public.incident_catalog_selections WHERE incident_id='{u(10)}';")
 ck('old version never silently remapped',insert(i=12),fail='category_version_conflict')
 q(insert(i=12,cv=2,sv=2));checks.append('new selection uses current explicit versions')
 ck('snapshots immutable',f"UPDATE public.incident_catalog_selections SET category_snapshot='{{}}' WHERE incident_id='{u(10)}';",fail='catalog_selection_immutable')
 ck('history cannot be deleted',f"DELETE FROM public.incident_catalog_selections WHERE incident_id='{u(10)}';",fail='catalog_selection_immutable')
 ck('RLS enabled with no policies',"SELECT c.relrowsecurity AND NOT EXISTS(SELECT FROM pg_policy WHERE polrelid=c.oid) FROM pg_class c WHERE c.oid='public.incident_catalog_selections'::regclass;")
 for role in ['anon','authenticated','service_role']:
  for statement in ['SELECT * FROM public.incident_catalog_selections',insert(i=13,cv=2,sv=2),'UPDATE public.incident_catalog_selections SET category_version=3','DELETE FROM public.incident_catalog_selections']:
   ck(role+' direct table access denied '+statement.split()[0],f'SET ROLE {role};{statement};',fail='42501')
 ck('trigger invoker with closed search path',"SELECT NOT prosecdef AND proconfig=ARRAY['search_path=\"\"']::text[] FROM pg_proc WHERE oid='incident_catalog_private.incident_catalog_selection_guard()'::regprocedure;")
 ck('legacy rows retained',"SELECT count(*)=22 AND count(*) FILTER(WHERE category='other')=21 FROM public.incidents;")
 ck('rollback refuses used history',rollback,fail='rollback_refused_nonempty')
 # Exercise the shared catalog lock with a real concurrent selection and version change.
 def edit():return raw(f"BEGIN;SELECT pg_advisory_xact_lock(hashtextextended('incident-catalog:{u(1)}',0));UPDATE public.incident_categories SET version=3 WHERE id='{u(3)}';SELECT pg_sleep(.4);COMMIT;")
 with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
  f=pool.submit(edit);time.sleep(.1);r=raw(insert(i=14,cv=2,sv=2));a=f.result()
 assert a.returncode==0 and r.returncode!=0 and 'category_version_conflict' in r.stderr,(a.stderr,r.stderr)
 checks.append('catalog lock serializes concurrent rename and rejects stale selection')
 # Rollback is allowed only on an empty table; clean local fixtures using TRUNCATE as postgres.
 q('TRUNCATE public.incident_catalog_selections;');q(rollback);q(sql);checks.append('empty rollback and reapply succeed')
 result={'stage':'5D-A','environment':'isolated PostgreSQL17, network none, synthetic fixture','checks':checks,'passed':len(checks),'sql_sha256':hashlib.sha256(sql.encode()).hexdigest().upper(),'remote_sql_applied':False}
 path=pathlib.Path(args.report);path.parent.mkdir(parents=True,exist_ok=True);path.write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf8');print(json.dumps({'passed':len(checks),'sha256':result['sql_sha256']}))
finally:
 if started:cmd(['docker','stop',name])
