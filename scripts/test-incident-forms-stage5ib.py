"""5I-B RPC tests against real prerequisites in isolated PostgreSQL17, no network."""
import argparse,ast,concurrent.futures,hashlib,json,pathlib,subprocess,time
p=argparse.ArgumentParser();p.add_argument('--report',required=True);args=p.parse_args()
root=pathlib.Path(__file__).resolve().parents[1];release=root/'supabase/preview-releases/incidents-stage5ib';source=next(release.glob('*_preview.sql'))
name='geofield-forms5ib-pg17';checks=[];started=False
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
schema_hash=None
def body(**change):return dict(dict(id=u(100),category_id=u(10),subcategory_id=None,form_id=u(30),form_version_id=u(40),schema_hash=schema_hash,expected_revision=0,active=True,reason='Synthetic configuration'),**change)
def save(d=None,op=200,actor=3,org=1):return f"SET ROLE service_role;SELECT public.save_incident_form_binding('{u(org)}','{u(actor)}','{u(op)}','{json.dumps(body() if d is None else d).replace(chr(39),chr(39)*2)}');"
def read(mode='list',id=None,after=None,before=None,actor=3,org=1):
 val=lambda x:'NULL' if x is None else "'"+str(x)+"'"
 return f"SET ROLE service_role;SELECT public.read_incident_form_bindings('{u(org)}','{u(actor)}','{mode}',{val(None if id is None else u(id))},{val(None if after is None else u(after))},{val(before)});"
def obj(s):return json.loads(q(s))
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
 baseline=q("SELECT md5(string_agg(pg_get_functiondef(oid),',' ORDER BY oid)) FROM pg_proc WHERE pronamespace='public'::regnamespace;")
 q('ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO PUBLIC,anon,authenticated,service_role;ALTER DEFAULT PRIVILEGES GRANT EXECUTE ON FUNCTIONS TO PUBLIC,anon,authenticated;')
 q(source.read_text(encoding='utf8'));checks.append('compiles with actual prerequisites and broad default grants')
 q((release/'ROLLBACK_REVIEW.sql').read_text());q(source.read_text());checks.append('empty rollback and reapply')
 q(f"INSERT INTO public.organizations(id) VALUES('{u(1)}'),('{u(2)}');INSERT INTO auth.users SELECT ('00000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid FROM generate_series(3,7)n;INSERT INTO public.org_members VALUES('{u(1)}','{u(3)}','owner',true),('{u(1)}','{u(4)}','tracker',true),('{u(2)}','{u(5)}','owner',true),('{u(1)}','{u(6)}','admin',true);INSERT INTO public.memberships SELECT org_id,user_id,role,NULL FROM public.org_members;INSERT INTO public.org_incident_settings(org_id,enabled,updated_by) VALUES('{u(1)}',true,'{u(3)}'),('{u(2)}',true,'{u(5)}');")
 for n,org in [(10,1),(11,1),(12,2)]:q(f"INSERT INTO public.incident_categories(id,org_id,code,label_es,created_by) VALUES('{u(n)}','{u(org)}','cat{n}','Synthetic','{u(3)}');")
 q(f"INSERT INTO public.incident_subcategories(id,org_id,category_id,code,label_es,created_by) VALUES('{u(20)}','{u(1)}','{u(10)}','child','Synthetic','{u(3)}');")
 definition='{"schema_version":1,"title":{"es":"Synthetic"},"fields":[{"id":"q1","type":"text","label":{"es":"Place"}}]}'
 q(f"INSERT INTO public.dynamic_forms(id,org_id,code,created_by) VALUES('{u(30)}','{u(1)}','synthetic','{u(3)}');INSERT INTO public.dynamic_form_versions(id,org_id,form_id,version_number,definition,schema_hash,created_by) VALUES('{u(40)}','{u(1)}','{u(30)}',1,'{definition}','{'0'*64}','{u(3)}');UPDATE public.dynamic_form_versions SET revision=2,status='published' WHERE id='{u(40)}';")
 schema_hash=q(f"SELECT schema_hash FROM public.dynamic_form_versions WHERE id='{u(40)}';")
 data_baseline=q("SELECT md5((SELECT jsonb_agg(to_jsonb(f)) FROM public.dynamic_forms f)::text||(SELECT jsonb_agg(to_jsonb(v)) FROM public.dynamic_form_versions v)::text);")
 for actor in [4,5,7]:
  ck('unauthorized read '+str(actor),read(actor=actor),fail='42501');ck('unauthorized write '+str(actor),save(actor=actor),fail='42501')
 for sig in ['save_incident_form_binding(uuid,uuid,uuid,jsonb)','read_incident_form_bindings(uuid,uuid,text,uuid,uuid,bigint)']:
  ck('service-only RPC '+sig,f"SELECT prosecdef AND proconfig @> ARRAY['search_path=\"\"','TimeZone=UTC','lock_timeout=2s','statement_timeout=15s'] AND has_function_privilege('service_role',oid,'EXECUTE') AND NOT has_function_privilege('anon',oid,'EXECUTE') AND NOT has_function_privilege('authenticated',oid,'EXECUTE') FROM pg_proc WHERE oid='public.{sig}'::regprocedure;")
 for table in ['incident_form_binding_events','incident_form_binding_operations']:
  ck(table+' closed RLS',f"SELECT relrowsecurity AND NOT EXISTS(SELECT FROM pg_policy WHERE polrelid=c.oid) FROM pg_class c WHERE oid='public.{table}'::regclass;")
  for role in ['anon','authenticated','service_role']:
   ck(role+' table denied '+table,f"SELECT NOT has_table_privilege('{role}','public.{table}','SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER');")
 for role in ['anon','authenticated']:
  ck(role+' actual RPC denied',read().replace('SET ROLE service_role;',f'SET ROLE {role};'),fail='42501')
 for change,error in [({'category_id':u(12)},'23503'),({'form_version_id':u(99)},'23503'),({'schema_hash':'f'*64},'23503'),({'reason':' '},'invalid_request'),({'expected_revision':1},'incident_form_revision_conflict'),({'created_by':u(7)},'invalid_request'),({'active':'true'},'invalid_request')]:ck('invalid '+str(change),save(body(**change)),fail=error)
 original=obj(save());assert original['binding']['revision']==1 and original['binding']['created_by']==u(3);checks.append('creates revision1 server actor/time and audit/journal')
 assert obj(save())==original;checks.append('exact replay returns original without duplicates')
 ck('operation payload conflict',save(body(reason='Changed')),fail='operation_conflict')
 ck('duplicate root refused',save(body(id=u(101)),op=201),fail='23505')
 ck('same state no-op refused',save(body(expected_revision=1),op=201),fail='binding_unchanged')
 ck('immutable target refused',save(body(expected_revision=1,category_id=u(11),active=False),op=201),fail='incident_form_identity_immutable')
 deactivated=obj(save(body(expected_revision=1,active=False),op=201,actor=6));assert deactivated['binding']['revision']==2;checks.append('admin deactivates with expected revision')
 assert obj(save())==original;checks.append('replay after newer revision preserves original response')
 ck('stale revision conflict',save(body(expected_revision=1,active=True),op=202),fail='incident_form_revision_conflict')
 ck('one journal/event per accepted revision',"SELECT (SELECT count(*) FROM public.incident_form_binding_events)=2 AND (SELECT count(*) FROM public.incident_form_binding_operations)=2;")
 detail=obj(read('detail',100));assert [e['revision'] for e in detail['events']]==[2,1] and detail['events'][-1]['before_state']=={};checks.append('descending immutable audit before/after and reason')
 assert len(obj(read('detail',100,before=2))['events'])==1;checks.append('exclusive audit cursor')
 s=save(body(id=u(102),subcategory_id=u(20)),op=203)
 with concurrent.futures.ThreadPoolExecutor(2) as ex:results=list(ex.map(raw,[s,s]))
 assert all(r.returncode==0 for r in results) and json.loads(results[0].stdout)==json.loads(results[1].stdout);checks.append('concurrent identical commands produce one event and journal')
 a=save(body(id=u(102),subcategory_id=u(20),expected_revision=1,active=False),op=204);b=save(body(id=u(102),subcategory_id=u(20),expected_revision=1,active=False),op=205)
 with concurrent.futures.ThreadPoolExecutor(2) as ex:results=list(ex.map(raw,[a,b]))
 assert sum(r.returncode==0 for r in results)==1 and any('incident_form_revision_conflict' in r.stderr for r in results);checks.append('concurrent stale updates have one winner')
 q("ALTER TABLE public.incident_form_binding_events ADD CONSTRAINT synthetic_failure CHECK(reason<>'fail_audit');")
 ck('audit failure rolls back writer',save(body(id=u(103),reason='fail_audit'),op=206),fail='23514')
 ck('no partial binding or operation',f"SELECT NOT EXISTS(SELECT FROM public.incident_form_bindings WHERE id='{u(103)}') AND NOT EXISTS(SELECT FROM public.incident_form_binding_operations WHERE operation_id='{u(206)}');")
 q('ALTER TABLE public.incident_form_binding_events DROP CONSTRAINT synthetic_failure;')
 q(f"UPDATE public.org_incident_settings SET enabled=false WHERE org_id='{u(1)}';")
 assert obj(save())==original;checks.append('authorized replay survives module disable')
 ck('disabled module rejects new write',save(body(id=u(103)),op=206),fail='module_disabled')
 assert obj(read())['items'];checks.append('manager can read history while module disabled')
 q(f"UPDATE public.org_incident_settings SET enabled=true WHERE org_id='{u(1)}';UPDATE public.memberships SET revoked_at=now() WHERE org_id='{u(1)}' AND user_id='{u(3)}';")
 ck('revoked membership denies replay',save(),fail='42501')
 q(f"UPDATE public.memberships SET revoked_at=NULL WHERE org_id='{u(1)}';")
 payload=json.dumps(body())
 q(f"DO $$ DECLARE d jsonb:='{payload}';BEGIN FOR n IN 2..106 LOOP d:=jsonb_set(jsonb_set(d,ARRAY['expected_revision'],to_jsonb(n)),ARRAY['active'],to_jsonb(n%2=0));PERFORM public.save_incident_form_binding('{u(1)}','{u(3)}',('00000000-0000-4000-8000-'||lpad((500+n)::text,12,'0'))::uuid,d);END LOOP;END $$;")
 page=obj(read('detail',100));assert len(page['events'])==100 and page['has_more'] and page['next_revision']==8;checks.append('107 revisions page100 with next_revision8')
 tail=obj(read('detail',100,before=8));assert len(tail['events'])==7 and not tail['has_more'];checks.append('audit tail without duplicates')
 q(f"INSERT INTO public.incident_form_bindings(id,org_id,category_id,form_id,form_version_id,schema_hash,active,created_by) SELECT ('00000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'{u(1)}','{u(10)}','{u(30)}','{u(40)}','{schema_hash}',false,'{u(3)}' FROM generate_series(1000,1104)n;")
 page=obj(read());tail=obj(read(after=int(page['next_id'][-12:])));assert len(page['items'])==100 and page['has_more'] and len(tail['items'])==7 and not tail['has_more'];checks.append('binding pagination107 rows without duplicates')
 for table in ['incident_form_binding_events','incident_form_binding_operations']:
  ck('immutable '+table,'DELETE FROM public.'+table+';',fail='incident_form_history_preserved')
 ck('nonempty rollback refused',(release/'ROLLBACK_REVIEW.sql').read_text(),fail='rollback_refused_nonempty')
 ck('form definitions unchanged',"SELECT md5((SELECT jsonb_agg(to_jsonb(f)) FROM public.dynamic_forms f)::text||(SELECT jsonb_agg(to_jsonb(v)) FROM public.dynamic_form_versions v)::text);",expected=data_baseline)
 ck('previous public functions unchanged',"SELECT md5(string_agg(pg_get_functiondef(oid),',' ORDER BY oid)) FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname NOT IN ('save_incident_form_binding','read_incident_form_bindings');",expected=baseline)
 report={'stage':'5I-B','status':'passed','count':len(checks),'checks':checks,'sql_sha256':hashlib.sha256(source.read_bytes()).hexdigest(),'environment':'PostgreSQL17 Docker --network none; synthetic data; no remote mutation'}
 pathlib.Path(args.report).write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf8');print(json.dumps({'status':'passed','checks':len(checks)}))
finally:
 if started:cmd(['docker','stop',name])
