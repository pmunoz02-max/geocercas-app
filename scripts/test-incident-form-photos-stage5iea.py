"""5I-D-B service-only RPC integration on isolated PostgreSQL17, synthetic data."""
import argparse,ast,concurrent.futures,hashlib,json,pathlib,subprocess,time
p=argparse.ArgumentParser();p.add_argument('--report',required=True);args=p.parse_args()
root=pathlib.Path(__file__).resolve().parents[1];release=root/'supabase/preview-releases/incidents-stage5iea';source=next(release.glob('*_preview.sql'));name='geofield-photos5iea-pg17';checks=[];started=False;schema_hash=None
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

def photo(n=500,response=200,field='q1',**change):
 d=dict(id="'"+u(n)+"'",org_id="'"+u(1)+"'",response_id="'"+u(response)+"'",field_id="'"+field+"'",actor_id="'"+u(4)+"'",mime_type="'image/jpeg'",byte_size='128',sha256="'"+'a'*64+"'",object_path="'"+u(1)+'/'+u(60)+'/'+u(response)+'/'+field+'/'+u(n)+"'");d.update(change)
 return 'INSERT INTO public.incident_form_photos('+','.join(d)+') VALUES('+','.join(d.values())+');'
def response(n,answers):
 d=body(id=u(n),answers=answers)
 return "INSERT INTO public.incident_form_responses("+','.join(['org_id','actor_id','operation_id']+list(d))+') VALUES('+','.join(["'"+u(1)+"'","'"+u(4)+"'","'"+u(n)+"'"]+["'"+json.dumps(v).replace(chr(39),chr(39)*2)+"'::jsonb" if isinstance(v,dict) else str(v) if isinstance(v,int) else "'"+str(v)+"'" for v in d.values()])+');'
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

 q(next((root/'supabase/preview-releases/incidents-stage5idb').glob('*_preview.sql')).read_text(encoding='utf8'))
 q('CREATE TABLE storage.objects(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),bucket_id text REFERENCES storage.buckets(id),name text,metadata jsonb,UNIQUE(bucket_id,name));CREATE TABLE public.operation_units(id uuid,org_id uuid,label text,symbol text,decimal_places integer,active boolean);CREATE TABLE public.dynamic_form_responses(id uuid PRIMARY KEY,org_id uuid,actor_id uuid,form_version_id uuid,answers jsonb,UNIQUE(org_id,id));')
 q((root/'supabase/preview-releases/forms-stage2c-foundation/PREREQUISITE_ALREADY_APPLIED.sql').read_text(encoding='utf8'))
 public_hash=q("SELECT md5(string_agg(pg_get_functiondef(oid),',' ORDER BY oid)) FROM pg_proc WHERE pronamespace='public'::regnamespace;")
 q('ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO PUBLIC,anon,authenticated,service_role;ALTER DEFAULT PRIVILEGES GRANT EXECUTE ON FUNCTIONS TO PUBLIC,anon,authenticated,service_role;')
 q(source.read_text());checks.append('compiles with actual prerequisites and broad defaults')
 q((release/'ROLLBACK_REVIEW.sql').read_text());checks.append('empty rollback')
 q("INSERT INTO storage.buckets(id,name,public) VALUES('incident-form-evidence-preview','incident-form-evidence-preview',true);")
 ck('bucket collision fails closed',source.read_text(),fail='incident_form_photo_bucket_collision')
 ck('collision rolls back new table',"SELECT to_regclass('public.incident_form_photos') IS NULL;")
 q("DELETE FROM storage.buckets WHERE id='incident-form-evidence-preview';");q(source.read_text());checks.append('reapply after collision')
 q(f"INSERT INTO public.organizations(id) VALUES('{u(1)}'),('{u(2)}');INSERT INTO auth.users SELECT ('00000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid FROM generate_series(3,7)n;INSERT INTO public.org_members VALUES('{u(1)}','{u(3)}','owner',true),('{u(1)}','{u(4)}','tracker',true),('{u(1)}','{u(5)}','tracker',true),('{u(1)}','{u(6)}','admin',true),('{u(2)}','{u(7)}','owner',true);INSERT INTO public.memberships SELECT org_id,user_id,role,NULL FROM public.org_members;INSERT INTO public.org_incident_settings(org_id,enabled,updated_by) VALUES('{u(1)}',true,'{u(3)}');INSERT INTO public.geofences(id,org_id,name) VALUES('{u(50)}','{u(1)}','Synthetic'),('{u(51)}','{u(2)}','Foreign');INSERT INTO public.incident_categories(id,org_id,code,label_es,created_by) VALUES('{u(10)}','{u(1)}','synthetic','Synthetic','{u(3)}');INSERT INTO public.incident_subcategories(id,org_id,category_id,code,label_es,created_by) VALUES('{u(20)}','{u(1)}','{u(10)}','child','Synthetic child','{u(3)}');")
 definition='{"schema_version":2,"title":{"es":"Synthetic"},"fields":[{"id":"q1","type":"photo","label":{"es":"Photo"},"required":true,"max_photos":3}]}'
 q(f"INSERT INTO public.dynamic_forms(id,org_id,code,created_by) VALUES('{u(30)}','{u(1)}','synthetic','{u(3)}');INSERT INTO public.dynamic_form_versions(id,org_id,form_id,version_number,definition,schema_hash,created_by) VALUES('{u(40)}','{u(1)}','{u(30)}',1,'{definition}','{'0'*64}','{u(3)}');UPDATE public.dynamic_form_versions SET revision=2,status='published' WHERE id='{u(40)}';INSERT INTO public.incident_form_bindings(id,org_id,category_id,form_id,form_version_id,schema_hash,created_by) VALUES('{u(100)}','{u(1)}','{u(10)}','{u(30)}','{u(40)}',(SELECT schema_hash FROM public.dynamic_form_versions WHERE id='{u(40)}'),'{u(3)}');")
 schema_hash=q(f"SELECT schema_hash FROM public.dynamic_form_versions WHERE id='{u(40)}';")
 for n,actor,org,fence in [(60,4,1,50),(61,5,1,50),(62,4,1,50),(63,4,1,50),(64,7,2,51)]:
  q(f"INSERT INTO public.incidents(id,org_id,author_id,geofence_id,geofence_name_snapshot,title,category,severity,status,lat,lng,location_source,captured_at,observed_at) VALUES('{u(n)}','{u(org)}','{u(actor)}','{u(fence)}','Synthetic','Synthetic incident','other','unknown','{'closed' if n==63 else 'detected'}',0,0,'manual',now(),now());")
  if n not in [62,64]:q(f"INSERT INTO public.incident_catalog_selections(incident_id,org_id,category_id,category_version) VALUES('{u(n)}','{u(1)}','{u(10)}',1);")

 for role in ['anon','authenticated','service_role']:
  for privilege in ['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER']:
   ck(role+' denied '+privilege,f"SELECT NOT has_table_privilege('{role}','public.incident_form_photos','{privilege}');")
  ck(role+' actual insert denied',f"SET ROLE {role};"+photo(),fail='42501')
  ck(role+' actual read denied',f'SET ROLE {role};SELECT * FROM public.incident_form_photos;',fail='42501')
  ck(role+' actual write denied',f'SET ROLE {role};'+photo(),fail='42501')
  ck(role+' private trigger execution denied',f"SELECT NOT has_function_privilege('{role}','incident_forms_private.guard_photo()','EXECUTE');")
 ck('RLS zero policies',"SELECT relrowsecurity AND NOT EXISTS(SELECT FROM pg_policy WHERE polrelid=c.oid) FROM pg_class c WHERE oid='public.incident_form_photos'::regclass;")
 ck('RLS enabled with zero policies',"SELECT relrowsecurity AND NOT EXISTS(SELECT FROM pg_policy WHERE polrelid=c.oid) FROM pg_class c WHERE oid='public.incident_form_photos'::regclass;")
 ck('private bounded bucket',"SELECT NOT public AND file_size_limit=2097152 AND allowed_mime_types=ARRAY['image/jpeg','image/png'] FROM storage.buckets WHERE id='incident-form-evidence-preview';")
 ck('trigger invoker empty search path',"SELECT NOT prosecdef AND proconfig=ARRAY['search_path=\"\"'] FROM pg_proc WHERE oid='incident_forms_private.guard_photo()'::regprocedure;")
 q(response(200,{'q1':[u(500),u(501),u(502)]}));q(response(201,{'q1':[u(503),u(503)]}));q(response(202,{'q1':[u(504)],'other':[u(504)]}));q(response(203,{'q1':[u(505),u(506),u(507),u(508)]}));q(response(204,{'q1':'bad'}))
 frozen=q('SELECT md5(jsonb_agg(to_jsonb(r) ORDER BY id)::text) FROM public.incident_form_responses r;')
 for change,error in [({'org_id':"'"+u(2)+"'"},'invalid_photo_reference'),({'actor_id':"'"+u(3)+"'"},'invalid_photo_reference'),({'field_id':"'missing'"},'invalid_photo_manifest'),({'object_path':"'../elsewhere'"},'invalid_photo_path'),({'state':"'ready'"},'invalid_photo_state'),({'confirmed_at':"now()"},'invalid_photo_state'),({'mime_type':"'image/svg+xml'"},'23514'),({'byte_size':'0'},'23514'),({'byte_size':'2097153'},'23514'),({'sha256':"'bad'"},'23514')]:
  ck('invalid photo '+str(change),photo(**change),fail=error)
 ck('photo absent from manifest',photo(599),fail='invalid_photo_manifest')
 for n,r in [(503,201),(504,202),(505,203),(509,204)]:ck('malformed manifest '+str(r),photo(n,response=r),fail='invalid_photo_manifest')
 q(photo());checks.append('valid reserved metadata accepted')
 ck('reserved identity immutable',f"UPDATE public.incident_form_photos SET byte_size=129 WHERE id='{u(500)}';",fail='incident_form_photo_immutable')
 ck('created server time',f"SELECT state='reserved' AND confirmed_at IS NULL AND created_at>now()-interval '1 minute' FROM public.incident_form_photos WHERE id='{u(500)}';")
 ck('cannot confirm absent object',f"UPDATE public.incident_form_photos SET state='ready' WHERE id='{u(500)}';",fail='incident_form_photo_not_uploaded')
 path=u(1)+'/'+u(60)+'/'+u(200)+'/q1/'+u(500)
 q(f"INSERT INTO storage.objects(bucket_id,name,metadata) VALUES('incident-form-evidence-preview','{path}','{{\"size\":127,\"mimetype\":\"image/jpeg\"}}');")
 ck('cannot confirm wrong size',f"UPDATE public.incident_form_photos SET state='ready' WHERE id='{u(500)}';",fail='incident_form_photo_not_uploaded')
 q("UPDATE storage.objects SET metadata='{"+'"size":128,"mimetype":"image/png"'+"}';")
 ck('cannot confirm wrong mime',f"UPDATE public.incident_form_photos SET state='ready' WHERE id='{u(500)}';",fail='incident_form_photo_not_uploaded')
 q("UPDATE storage.objects SET metadata='{"+'"size":128,"mimetype":"image/jpeg"'+"}';")
 q(f"UPDATE public.incident_form_photos SET state='ready',confirmed_at='2000-01-01' WHERE id='{u(500)}';")
 ck('confirmed time server derived',f"SELECT state='ready' AND confirmed_at>now()-interval '1 minute' FROM public.incident_form_photos WHERE id='{u(500)}';")
 for assignment in ["state='reserved',confirmed_at=NULL","sha256='"+'b'*64+"'","object_path='elsewhere'","created_at='2000-01-01'","confirmed_at='2000-01-01'","actor_id='"+u(3)+"'"]:
  ck('ready immutable '+assignment,f"UPDATE public.incident_form_photos SET {assignment} WHERE id='{u(500)}';",fail='incident_form_photo_immutable')
 ck('photo deletion refused','DELETE FROM public.incident_form_photos;',fail='history_preserved')
 ck('nonempty rollback refused',(release/'ROLLBACK_REVIEW.sql').read_text(),fail='rollback_refused_nonempty')
 ck('responses unchanged','SELECT md5(jsonb_agg(to_jsonb(r) ORDER BY id)::text) FROM public.incident_form_responses r;',expected=frozen)
 ck('public functions unchanged',"SELECT md5(string_agg(pg_get_functiondef(oid),',' ORDER BY oid)) FROM pg_proc WHERE pronamespace='public'::regnamespace;",expected=public_hash)
 report={'stage':'5I-E-A','status':'passed','count':len(checks),'checks':checks,'sql_sha256':hashlib.sha256(source.read_bytes()).hexdigest(),'environment':'PostgreSQL17 Docker --network none; synthetic metadata; Storage bytes not exercised; no Supabase writes'}
 pathlib.Path(args.report).write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf8');print(json.dumps({'status':'passed','checks':len(checks)}))
finally:
 if started:cmd(['docker','stop',name])
