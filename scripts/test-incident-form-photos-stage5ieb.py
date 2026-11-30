"""5I-D-B service-only RPC integration on isolated PostgreSQL17, synthetic data."""
import argparse,ast,concurrent.futures,hashlib,json,pathlib,subprocess,time
p=argparse.ArgumentParser();p.add_argument('--report',required=True);args=p.parse_args()
root=pathlib.Path(__file__).resolve().parents[1];release=root/'supabase/preview-releases/incidents-stage5ieb';source=next(release.glob('*_preview.sql'));name='geofield-photos5ieb-pg17';checks=[];started=False;schema_hash=None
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

def data(n=500,r=200):return dict(id=u(n),incident_id=u(60),response_id=u(r),field_id='q1',mime_type='image/jpeg',byte_size=128,sha256='a'*64)
def rpc(name,d=None,op=700,actor=4,org=1):return f"SET ROLE service_role;SELECT public.{name}('{u(org)}','{u(actor)}','{u(op)}','{json.dumps(data() if d is None else d)}');"
def readphotos(actor=4,org=1):return f"SET ROLE service_role;SELECT public.read_incident_form_photos('{u(org)}','{u(actor)}','{u(60)}','{u(200)}');"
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
 q(next((root/'supabase/preview-releases/incidents-stage5iea').glob('*_preview.sql')).read_text(encoding='utf8'))

 q('ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO PUBLIC,anon,authenticated,service_role;ALTER DEFAULT PRIVILEGES GRANT EXECUTE ON FUNCTIONS TO PUBLIC,anon,authenticated,service_role;')
 q("UPDATE storage.buckets SET public=true WHERE id='incident-form-evidence-preview';")
 ck('bucket configuration drift refuses migration',source.read_text(),fail='photo_api_bucket_not_ready')
 ck('prerequisite failure rolls back journal',"SELECT to_regclass('public.incident_form_photo_operations') IS NULL;")
 q("UPDATE storage.buckets SET public=false WHERE id='incident-form-evidence-preview';")
 q(source.read_text());checks.append('compiles with actual prerequisites and broad defaults')
 q((release/'ROLLBACK_REVIEW.sql').read_text());q(source.read_text());checks.append('empty rollback and reapply')
 q(f"INSERT INTO public.organizations(id) VALUES('{u(1)}'),('{u(2)}');INSERT INTO auth.users SELECT ('00000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid FROM generate_series(3,7)n;INSERT INTO public.org_members VALUES('{u(1)}','{u(3)}','owner',true),('{u(1)}','{u(4)}','tracker',true),('{u(1)}','{u(5)}','tracker',true),('{u(1)}','{u(6)}','admin',true),('{u(2)}','{u(7)}','owner',true);INSERT INTO public.memberships SELECT org_id,user_id,role,NULL FROM public.org_members;INSERT INTO public.org_incident_settings(org_id,enabled,updated_by) VALUES('{u(1)}',true,'{u(3)}');INSERT INTO public.geofences(id,org_id,name) VALUES('{u(50)}','{u(1)}','Synthetic'),('{u(51)}','{u(2)}','Foreign');INSERT INTO public.incident_categories(id,org_id,code,label_es,created_by) VALUES('{u(10)}','{u(1)}','synthetic','Synthetic','{u(3)}');INSERT INTO public.incident_subcategories(id,org_id,category_id,code,label_es,created_by) VALUES('{u(20)}','{u(1)}','{u(10)}','child','Synthetic child','{u(3)}');")
 definition='{"schema_version":2,"title":{"es":"Synthetic"},"fields":[{"id":"q1","type":"photo","label":{"es":"Photo"},"required":true,"max_photos":3}]}'
 q(f"INSERT INTO public.dynamic_forms(id,org_id,code,created_by) VALUES('{u(30)}','{u(1)}','synthetic','{u(3)}');INSERT INTO public.dynamic_form_versions(id,org_id,form_id,version_number,definition,schema_hash,created_by) VALUES('{u(40)}','{u(1)}','{u(30)}',1,'{definition}','{'0'*64}','{u(3)}');UPDATE public.dynamic_form_versions SET revision=2,status='published' WHERE id='{u(40)}';INSERT INTO public.incident_form_bindings(id,org_id,category_id,form_id,form_version_id,schema_hash,created_by) VALUES('{u(100)}','{u(1)}','{u(10)}','{u(30)}','{u(40)}',(SELECT schema_hash FROM public.dynamic_form_versions WHERE id='{u(40)}'),'{u(3)}');")
 schema_hash=q(f"SELECT schema_hash FROM public.dynamic_form_versions WHERE id='{u(40)}';")
 for n,actor,org,fence in [(60,4,1,50),(61,5,1,50),(62,4,1,50),(63,4,1,50),(64,7,2,51)]:
  q(f"INSERT INTO public.incidents(id,org_id,author_id,geofence_id,geofence_name_snapshot,title,category,severity,status,lat,lng,location_source,captured_at,observed_at) VALUES('{u(n)}','{u(org)}','{u(actor)}','{u(fence)}','Synthetic','Synthetic incident','other','unknown','{'closed' if n==63 else 'detected'}',0,0,'manual',now(),now());")
  if n not in [62,64]:q(f"INSERT INTO public.incident_catalog_selections(incident_id,org_id,category_id,category_version) VALUES('{u(n)}','{u(1)}','{u(10)}',1);")


 for role in ['anon','authenticated','service_role']:
  ck(role+' no direct journal grants',f"SELECT NOT has_table_privilege('{role}','public.incident_form_photo_operations','SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER');")
  ck(role+' journal read denied',f"SET ROLE {role};SELECT * FROM public.incident_form_photo_operations;",fail='42501')
  ck(role+' private digest denied',f"SET ROLE {role};SELECT incident_forms_private.photo_digest(NULL,NULL);",fail='42501')
 ck('journal RLS no policies',"SELECT relrowsecurity AND NOT EXISTS(SELECT FROM pg_policy WHERE polrelid=c.oid) FROM pg_class c WHERE oid='public.incident_form_photo_operations'::regclass;")
 for sig in ['reserve_incident_form_photo(uuid,uuid,uuid,jsonb)','confirm_incident_form_photo(uuid,uuid,uuid,jsonb)','read_incident_form_photos(uuid,uuid,uuid,uuid)']:
  ck('service only bounded RPC '+sig,f"SELECT prosecdef AND proconfig @> ARRAY['search_path=\"\"','TimeZone=UTC','lock_timeout=2s','statement_timeout=15s'] AND has_function_privilege('service_role',oid,'EXECUTE') AND NOT has_function_privilege('anon',oid,'EXECUTE') AND NOT has_function_privilege('authenticated',oid,'EXECUTE') FROM pg_proc WHERE oid='public.{sig}'::regprocedure;")
 q(response(200,{'q1':[u(500),u(501),u(502)]}));q(response(201,{'q1':[u(503)]}));
 frozen=q('SELECT md5(jsonb_agg(to_jsonb(r) ORDER BY id)::text) FROM public.incident_form_responses r;')
 for actor in [3,5,6,7,99]:
  ck('non-author reserve denied '+str(actor),rpc('reserve_incident_form_photo',actor=actor),fail='42501')
 ck('foreign org refused',rpc('reserve_incident_form_photo',org=2),fail='42501')
 ck('bad incident refused',rpc('reserve_incident_form_photo',dict(data(),incident_id=u(61))),fail='42501')
 for change in [{'byte_size':0},{'byte_size':2097153},{'byte_size':'128'},{'mime_type':'text/html'},{'sha256':'bad'},{'field_id':'../bad'},{'extra':True},{'id':None}]:ck('invalid metadata '+str(change),rpc('reserve_incident_form_photo',dict(data(),**change)),fail='22023')
 ck('requires original manifest',rpc('reserve_incident_form_photo',dict(data(),id=u(599))),fail='invalid_photo_manifest')
 ck('confirm before reserve refused',rpc('confirm_incident_form_photo'),fail='photo_reservation_required')
 first=obj(rpc('reserve_incident_form_photo'));assert first['photo']['state']=='reserved';checks.append('reserve atomically records metadata and operation')
 assert obj(rpc('reserve_incident_form_photo'))==first;checks.append('reserve replay stable')
 ck('operation changed metadata conflict',rpc('reserve_incident_form_photo',dict(data(),byte_size=129)),fail='operation_conflict')
 ck('operation changed photo conflict',rpc('reserve_incident_form_photo',data(501)),fail='operation_conflict')
 ck('same photo different operation refused',rpc('reserve_incident_form_photo',op=701),fail='23505')
 ck('one photo one operation',"SELECT (SELECT count(*) FROM public.incident_form_photos)=1 AND (SELECT count(*) FROM public.incident_form_photo_operations)=1;")
 ck('missing object confirm refused',rpc('confirm_incident_form_photo'),fail='incident_form_photo_not_uploaded')
 path=first['photo']['object_path'];q(f"INSERT INTO storage.objects(bucket_id,name,metadata) VALUES('incident-form-evidence-preview','{path}','{{\"size\":128,\"mimetype\":\"image/jpeg\"}}');")
 ready=obj(rpc('confirm_incident_form_photo'));assert ready['photo']['state']=='ready';checks.append('confirm ready once')
 assert obj(rpc('confirm_incident_form_photo'))==ready;checks.append('confirmation replay stable')
 ck('confirm payload conflict',rpc('confirm_incident_form_photo',dict(data(),sha256='b'*64)),fail='operation_conflict')
 assert len(obj(readphotos(actor=3))['items'])==1;checks.append('manager reads original author photo')
 ck('other tracker read denied',readphotos(actor=5),fail='42501')
 ck('journal immutable',"UPDATE public.incident_form_photo_operations SET request_hash=repeat('b',64);",fail='incident_form_history_preserved')
 # Concurrent identical reservation requests must share one metadata/journal row.
 from concurrent.futures import ThreadPoolExecutor
 with ThreadPoolExecutor(max_workers=2) as pool: results=list(pool.map(lambda _:obj(rpc('reserve_incident_form_photo',data(501),op=701)),range(2)))
 assert results[0]==results[1];checks.append('concurrent identical reservations converge')
 q("CREATE FUNCTION public.fail_photo_journal_test() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW.operation_id='"+u(702)+"' THEN RAISE EXCEPTION 'forced_journal_failure';END IF;RETURN NEW;END $$;CREATE TRIGGER fail_photo_journal_test BEFORE INSERT ON public.incident_form_photo_operations FOR EACH ROW EXECUTE FUNCTION public.fail_photo_journal_test();")
 ck('journal failure rolls back photo reservation',rpc('reserve_incident_form_photo',data(502),op=702),fail='forced_journal_failure')
 ck('no partial reservation after journal failure',f"SELECT NOT EXISTS(SELECT FROM public.incident_form_photos WHERE id='{u(502)}');")
 q('DROP TRIGGER fail_photo_journal_test ON public.incident_form_photo_operations;DROP FUNCTION public.fail_photo_journal_test();')
 ck('atomic metadata and operation counts',"SELECT (SELECT count(*) FROM public.incident_form_photos)=2 AND (SELECT count(*) FROM public.incident_form_photo_operations)=2;")
 q(f"UPDATE public.incidents SET status='closed',version=2 WHERE id='{u(60)}';UPDATE public.org_incident_settings SET enabled=false WHERE org_id='{u(1)}';")
 assert obj(rpc('reserve_incident_form_photo'))==ready and obj(rpc('confirm_incident_form_photo'))==ready;checks.append('existing reserve and confirmation recover after closure and module disable')
 assert obj(rpc('reserve_incident_form_photo',data(501),op=701))['photo']['state']=='reserved';checks.append('pending reservation recovers after closure and disable')
 path=u(1)+'/'+u(60)+'/'+u(200)+'/q1/'+u(501)
 q(f"INSERT INTO storage.objects(bucket_id,name,metadata) VALUES('incident-form-evidence-preview','{path}','{{\"size\":128,\"mimetype\":\"image/jpeg\"}}');")
 assert obj(rpc('confirm_incident_form_photo',data(501),op=701))['photo']['state']=='ready';checks.append('pending upload confirms after closure and disable')
 ck('new reservation disabled',rpc('reserve_incident_form_photo',data(502),op=702),fail='module_disabled')
 assert len(obj(readphotos(actor=3))['items'])==2;checks.append('historical reads after closure and disable')
 q(f"UPDATE public.org_members SET is_active=false WHERE org_id='{u(1)}' AND user_id='{u(4)}';")
 ck('revocation blocks replay',rpc('reserve_incident_form_photo'),fail='42501')
 ck('revocation blocks confirmation',rpc('confirm_incident_form_photo'),fail='42501')
 ck('revocation blocks read',readphotos(),fail='42501')
 ck('nonempty rollback refused',(release/'ROLLBACK_REVIEW.sql').read_text(),fail='rollback_refused_nonempty')
 ck('answers and original snapshots unchanged','SELECT md5(jsonb_agg(to_jsonb(r) ORDER BY id)::text) FROM public.incident_form_responses r;',expected=frozen)
 report={'stage':'5I-E-B','status':'passed','count':len(checks),'checks':checks,'sql_sha256':hashlib.sha256(source.read_bytes()).hexdigest(),'environment':'PostgreSQL17 Docker --network none; synthetic metadata, Storage stub, no Supabase writes'}
 pathlib.Path(args.report).write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf8');print(json.dumps({'status':'passed','checks':len(checks)}))
finally:
 if started:cmd(['docker','stop',name])
