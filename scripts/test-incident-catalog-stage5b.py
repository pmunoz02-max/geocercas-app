import subprocess,json,time,pathlib,hashlib,concurrent.futures,argparse
parser=argparse.ArgumentParser();parser.add_argument('--report',required=True);args=parser.parse_args();report=pathlib.Path(args.report);report.parent.mkdir(parents=True,exist_ok=True)
root=pathlib.Path(__file__).resolve().parents[1];name='geofield-incidents5b-pg17';checks=[]
sql=(root/'supabase/preview-releases/incidents-stage5b/20261130100339_incidents_catalog_api_stage5b_preview.sql').read_text(encoding='utf-8')
foundation=(root/'supabase/preview-releases/incidents-stage5a/20261130094958_incidents_catalog_foundation_stage5a_preview.sql').read_text(encoding='utf-8')
def cmd(args,**kw):return subprocess.run(args,text=True,encoding='utf-8',capture_output=True,**kw)
def raw(text):return cmd(['docker','exec','-i',name,'psql','-U','postgres','-X','-qAt','-v','ON_ERROR_STOP=1','-v','VERBOSITY=verbose'],input=text)
def q(text,fail=None):
 r=raw(text)
 if fail:assert r.returncode!=0 and fail in r.stderr,(text,r.stderr,fail)
 else:assert r.returncode==0,(text,r.stderr)
 return r.stdout.strip()
def ck(label,text,expected='t',fail=None):
 value=q(text,fail)
 if not fail:assert value==expected,(label,value,expected)
 checks.append(label);return value
def uid(n):return f'00000000-0000-4000-8000-{n:012d}'
org,other,owner,admin,tracker,stranger,cat,sub=[uid(n) for n in range(1,9)]
operation=100
def write(entity,action,data,actor=owner,organization=org,op=None,role='service_role'):
 global operation
 if op is None:operation+=1;op=uid(operation)
 value=json.dumps(data,ensure_ascii=False).replace("'","''")
 return f"SET ROLE {role};SELECT public.save_incident_catalog('{organization}','{actor}','{op}','{entity}','{action}','{value}'::jsonb);"
def read(entity='category',mode='list',id=None,parent=None,after=None,before=None,limit=100,actor=owner,organization=org,role='service_role'):
 lit=lambda x:'NULL' if x is None else "'"+str(x)+"'"
 return f"SET ROLE {role};SELECT public.read_incident_catalog('{organization}','{actor}','{entity}','{mode}',{lit(id)},{lit(parent)},{lit(after)},{lit(before)},{limit});"
def obj(text):return json.loads(q(text))
started=False
try:
 r=cmd(['docker','run','--rm','-d','--network','none','--name',name,'-e','POSTGRES_HOST_AUTH_METHOD=trust','postgres:17']);assert r.returncode==0,r.stderr;started=True
 for _ in range(40):
  if cmd(['docker','exec',name,'pg_isready','-U','postgres']).returncode==0:break
  time.sleep(.5)
 else:raise AssertionError('local postgres not ready')
 q(f"CREATE ROLE anon;CREATE ROLE authenticated;CREATE ROLE service_role BYPASSRLS;CREATE SCHEMA auth;CREATE TABLE auth.users(id uuid PRIMARY KEY);CREATE TABLE public.organizations(id uuid PRIMARY KEY,active boolean,suspended boolean NOT NULL DEFAULT false);CREATE TABLE public.org_members(org_id uuid,user_id uuid,role text,is_active boolean,PRIMARY KEY(org_id,user_id));CREATE TABLE public.memberships(org_id uuid,user_id uuid,role text,revoked_at timestamptz,PRIMARY KEY(org_id,user_id));CREATE TABLE public.org_incident_settings(org_id uuid PRIMARY KEY,enabled boolean);CREATE TABLE public.incidents(id uuid PRIMARY KEY,category text);INSERT INTO public.incidents VALUES('{cat}','pest');INSERT INTO public.organizations(id,active) VALUES('{org}',true),('{other}',true);INSERT INTO public.org_incident_settings VALUES('{org}',true),('{other}',true);INSERT INTO auth.users VALUES('{owner}'),('{admin}'),('{tracker}'),('{stranger}');INSERT INTO public.org_members VALUES('{org}','{owner}','owner',true),('{org}','{admin}','admin',true),('{org}','{tracker}','tracker',true),('{other}','{stranger}','owner',true);INSERT INTO public.memberships SELECT org_id,user_id,role,NULL FROM public.org_members;ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO PUBLIC,anon,authenticated,service_role;")
 q(foundation);q(sql);checks.append('compiles on isolated PostgreSQL17 with broad default grants')
 create={'id':cat,'code':'fleet','label_es':'Flota','label_en':'Fleet','label_fr':'Flotte'};op=uid(900)
 first=obj(write('category','create',create,op=op));assert first['item']['version']==1;checks.append('owner creates multilingual category with version1')
 assert obj(write('category','create',create,op=op))==first;checks.append('identical operation replay returns stored response')
 ck('changed payload cannot reuse operation',write('category','create',{**create,'label_es':'Changed'},op=op),fail='operation_conflict')
 ck('different manager cannot reuse operation',write('category','create',create,actor=admin,op=op),fail='operation_conflict')
 ck('tracker cannot write',write('category','create',{**create,'id':uid(50),'code':'other'},actor=tracker),fail='42501')
 ck('cross-org actor denied',read(organization=other),fail='42501')
 ck('unregistered actor denied',read(actor=stranger),fail='42501')
 ck('unknown fields rejected',write('category','create',{**create,'created_by':stranger}),fail='22023')
 ck('non-string labels rejected',write('category','create',{**create,'label_es':True}),fail='22023')
 ck('blank labels rejected',write('category','create',{**create,'label_es':' '}),fail='22023')
 ck('invalid code rejected',write('category','create',{**create,'code':'Bad Code'}),fail='22023')
 ck('duplicate code is business409',write('category','create',{**create,'id':uid(55)}),fail='catalog_conflict')
 changed=obj(write('category','update',{'id':cat,'label_es':'Flota renombrada','expected_version':1,'reason':'Correction'},actor=admin));assert changed['item']['version']==2;checks.append('admin updates labels with audit version2')
 assert obj(write('category','create',create,op=op))==first;checks.append('replay preserves original response after later edits')
 ck('stale version rejected',write('category','update',{'id':cat,'label_es':'stale','expected_version':1,'reason':'Correction'}),fail='version_conflict')
 ck('reason required',write('category','set_active',{'id':cat,'active':False,'expected_version':2,'reason':''}),fail='reason_required')
 ck('code immutable',write('category','update',{'id':cat,'code':'changed','label_es':'x','expected_version':2,'reason':'x'}),fail='22023')
 child={'id':sub,'category_id':cat,'code':'tires','label_es':'Neumáticos'};obj(write('subcategory','create',child));checks.append('active child created under active same-org parent')
 ck('active children prevent parent deactivation',write('category','set_active',{'id':cat,'active':False,'expected_version':2,'reason':'Retire'}),fail='active_children')
 obj(write('subcategory','set_active',{'id':sub,'active':False,'expected_version':1,'reason':'Retire'}));obj(write('category','set_active',{'id':cat,'active':False,'expected_version':2,'reason':'Retire'}));checks.append('explicit child then parent deactivation works')
 ck('inactive parent prevents child reactivation',write('subcategory','set_active',{'id':sub,'active':True,'expected_version':2,'reason':'Restore'}),fail='parent_unavailable')
 ck('inactive parent prevents new child',write('subcategory','create',{**child,'id':uid(56),'code':'new'}),fail='parent_unavailable')
 ck('parent cannot move',write('subcategory','update',{'id':sub,'category_id':uid(88),'label_es':'x','expected_version':2,'reason':'x'}),fail='22023')
 assert obj(read(actor=tracker))['items']==[];assert obj(read('subcategory',parent=cat,actor=tracker))['items']==[];checks.append('trackers see neither inactive roots nor their children')
 assert len(obj(read())['items'])==1;checks.append('managers retain inactive catalog history')
 ck('tracker audit access denied',read(mode='events',id=cat,actor=tracker),fail='42501')
 ck('tracker inactive detail hidden',read(mode='detail',id=cat,actor=tracker),fail='P0002')
 ev=obj(read(mode='events',id=cat,limit=1));assert ev['has_more'] and ev['items'][0]['version']==3;assert ev['next_cursor']=={'before_version':3};checks.append('audit pages descend by exclusive version cursor')
 ev2=obj(read(mode='events',id=cat,before=3));assert [x['version'] for x in ev2['items']]==[2,1];assert ev2['items'][-1]['after_state']['label_es']=='Flota';checks.append('before-after historical labels remain frozen')
 # Revocation and module checks happen before replay, not only on fresh writes.
 q(f"UPDATE public.memberships SET revoked_at=now() WHERE org_id='{org}' AND user_id='{owner}';")
 ck('revocation blocks replay',write('category','create',create,op=op),fail='42501');q(f"UPDATE public.memberships SET revoked_at=NULL WHERE user_id='{owner}';")
 q(f"UPDATE public.org_incident_settings SET enabled=false WHERE org_id='{org}';")
 ck('disabled module blocks tracker read',read(actor=tracker),fail='module_disabled');ck('disabled module blocks replay',write('category','create',create,op=op),fail='module_disabled');assert obj(read())['manager'];checks.append('disabled module preserves manager read history');q(f"UPDATE public.org_incident_settings SET enabled=true WHERE org_id='{org}';")
 q(f"UPDATE public.organizations SET suspended=true WHERE id='{org}';");ck('suspended org denied',read(),fail='42501');q(f"UPDATE public.organizations SET suspended=false WHERE id='{org}';")
 foreign=uid(60);obj(write('category','create',{'id':foreign,'code':'fleet','label_es':'Otro'},actor=stranger,organization=other));ck('cross-org parent rejected',write('subcategory','create',{**child,'id':uid(61),'category_id':foreign}),fail='parent_unavailable')
 # Parallel replay must create exactly one operation/event and return identical responses.
 densecat=uid(70);payload={'id':densecat,'code':'parallel','label_es':'Concurrente'};statement=write('category','create',payload,op=uid(950))
 with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:values=list(pool.map(raw,[statement,statement]))
 assert all(v.returncode==0 for v in values),[v.stderr for v in values];assert json.loads(values[0].stdout)==json.loads(values[1].stdout);checks.append('parallel identical replay returns one stable result')
 commands=[write('category','update',{'id':densecat,'label_es':label,'expected_version':1,'reason':'Concurrent correction'}) for label in ['A','B']]
 with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:values=list(pool.map(raw,commands))
 assert sum(v.returncode==0 for v in values)==1 and any('version_conflict' in v.stderr for v in values);checks.append('concurrent versioned updates have one winner')
 racecat=uid(71);obj(write('category','create',{'id':racecat,'code':'race','label_es':'Race'}));commands=[write('subcategory','create',{'id':uid(72),'category_id':racecat,'code':'child','label_es':'Child'}),write('category','set_active',{'id':racecat,'active':False,'expected_version':1,'reason':'Retire'})]
 with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:values=list(pool.map(raw,commands))
 assert sum(v.returncode==0 for v in values)==1;checks.append('parent deactivation races safely with child creation')
 ck('no active child of inactive parent',"SELECT NOT EXISTS(SELECT FROM public.incident_subcategories s JOIN public.incident_categories c ON c.org_id=s.org_id AND c.id=s.category_id WHERE s.active AND NOT c.active);")
 page=obj(read(limit=1));assert page['has_more'] and len(page['items'])==1;page2=obj(read(after=page['next_cursor']['after']));assert all(i['id']>page['items'][0]['id'] for i in page2['items']);checks.append('catalog UUID pages use exclusive cursors')
 ck('one operation and event per successful mutation',"SELECT (SELECT count(*) FROM public.incident_catalog_operations)=(SELECT count(*) FROM public.incident_catalog_events);")
 ck('audit last after-state equals current category',"SELECT bool_and(e.after_state=to_jsonb(c)) FROM public.incident_categories c JOIN LATERAL(SELECT after_state FROM public.incident_catalog_events e WHERE e.org_id=c.org_id AND e.category_id=c.id ORDER BY version DESC LIMIT 1)e ON true;")
 ck('legacy incident remains unchanged',"SELECT count(*)=1 AND bool_and(category='pest') FROM public.incidents;")
 for role in ['anon','authenticated','service_role']:
  for table in ['incident_categories','incident_subcategories','incident_catalog_operations','incident_catalog_events']:
   ck(f'{role} cannot read {table}',f'SET ROLE {role};SELECT count(*) FROM public.{table};',fail='42501')
   ck(f'{role} cannot change {table}',f'SET ROLE {role};DELETE FROM public.{table};',fail='42501')
 for role in ['anon','authenticated']:
  ck(f'{role} cannot execute read RPC',read(role=role),fail='42501');ck(f'{role} cannot execute writer',write('category','create',create,role=role),fail='42501')
 ck('RLS on all four catalog tables',"SELECT count(*)=4 AND bool_and(relrowsecurity) FROM pg_class WHERE relnamespace='public'::regnamespace AND relname IN ('incident_categories','incident_subcategories','incident_catalog_events','incident_catalog_operations');")
 ck('two public RPCs are definer with fixed search path',"SELECT count(*)=2 AND bool_and(prosecdef AND 'search_path=\"\"'=ANY(proconfig)) FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname IN ('save_incident_catalog','read_incident_catalog');")
 rollback=(root/'supabase/preview-releases/incidents-stage5b/GEOFIELD_INCIDENTS_STAGE5B_ROLLBACK_REVIEW.sql').read_text(encoding='utf-8')
 ck('rollback refuses populated audit',rollback,fail='55000')
 q('DELETE FROM public.incident_catalog_events;DELETE FROM public.incident_catalog_operations;');q(rollback)
 ck('empty rollback preserves5A and legacy incidents',"SELECT to_regclass('public.incident_categories') IS NOT NULL AND to_regclass('public.incident_subcategories') IS NOT NULL AND to_regclass('public.incident_catalog_events') IS NULL AND (SELECT count(*) FROM public.incidents)=1;")
 q(sql);ck('reapply starts with empty journal',"SELECT (SELECT count(*) FROM public.incident_catalog_events)=0 AND (SELECT count(*) FROM public.incident_catalog_operations)=0;")
 result={'scope':'PostgreSQL17 isolated local synthetic fixture; no remote mutation','passed':len(checks),'checks':checks,'sql_sha256':hashlib.sha256(sql.encode()).hexdigest().upper()};report.write_text(json.dumps(result,indent=2),encoding='utf-8');print(json.dumps({'passed':len(checks),'sql_sha256':result['sql_sha256']}))
finally:
 if started:
  r=cmd(['docker','rm','-f',name]);assert r.returncode==0,r.stderr
