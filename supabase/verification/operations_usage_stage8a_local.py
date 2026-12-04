from pathlib import Path
import subprocess,json,uuid,sys,re
repo=Path(__file__).resolve().parents[2];container='geofield-stage7lf-pilot-local'
assert subprocess.check_output(['docker','inspect','--format','{{.HostConfig.NetworkMode}}',container],text=True).strip()=='none'
database='usage_stage8a_test_'+uuid.uuid4().hex[:10]
def execute(q,db=database,user='postgres'):
 return subprocess.run(['docker','exec','-i',container,'psql','-X','-qAt','-U',user,'-d',db,'-v','ON_ERROR_STOP=1','-v','VERBOSITY=verbose'],input=q,text=True,encoding='utf-8',capture_output=True,timeout=30)
def good(q,**kw):
 r=execute(q,**kw)
 if r.returncode:raise RuntimeError(r.stderr)
 return r.stdout.strip()
org='10000000-0000-4000-8000-000000000001';other='10000000-0000-4000-8000-000000000002'
owner='20000000-0000-4000-8000-000000000001';admin='20000000-0000-4000-8000-000000000002';tracker='20000000-0000-4000-8000-000000000003';author='20000000-0000-4000-8000-000000000004'
claims="SET request.jwt.claims='{\"role\":\"service_role\"}';"
call=lambda actor=owner,o=org,days=30:f"select public.read_operations_usage('{o}','{actor}',{days});"
checks=[]
def check(name,ok):
 checks.append(dict(name=name,passed=bool(ok)))
 if not ok:raise AssertionError(name)
def denied(name,q,code='42501',as_admin=False):
 r=execute(q,user='supabase_admin' if as_admin else 'postgres');check(name,r.returncode!=0 and code in r.stderr)
good('CREATE DATABASE '+database+' OWNER postgres;',db='postgres',user='supabase_admin')
try:
 good(f"""CREATE SCHEMA operation_automation_private;
 CREATE TABLE organizations(id uuid,active boolean,suspended boolean);
 CREATE TABLE org_members(org_id uuid,user_id uuid,role text,is_active boolean);
 CREATE TABLE memberships(org_id uuid,user_id uuid,role text,revoked_at timestamptz);
 CREATE TABLE work_orders(org_id uuid,created_at timestamptz);
 CREATE TABLE work_execution_sessions(id uuid,org_id uuid,actor_id uuid);
 CREATE TABLE work_progress_entries(org_id uuid,session_id uuid,recorded_at timestamptz,review_status text);
 CREATE TABLE dynamic_form_responses(org_id uuid,received_at timestamptz,actor_id uuid);
 CREATE TABLE incidents(org_id uuid,received_at timestamptz,author_id uuid);
 CREATE TABLE work_progress_photos(org_id uuid,received_at timestamptz,byte_size integer);
 GRANT USAGE ON SCHEMA public TO service_role,anon,authenticated;
 INSERT INTO organizations VALUES('{org}',true,false),('{other}',true,false);
 INSERT INTO org_members VALUES('{org}','{owner}','owner',true),('{org}','{admin}','admin',true),('{org}','{tracker}','tracker',true);
 INSERT INTO memberships SELECT org_id,user_id,role,NULL FROM org_members;
 INSERT INTO work_orders VALUES('{org}',now()-interval '1 day'),('{org}',now()-interval '100 days'),('{other}',now());
 INSERT INTO work_execution_sessions VALUES('{org}','{org}','{tracker}'),('{other}','{other}','{author}');
 INSERT INTO work_progress_entries SELECT '{org}','{org}',now()-interval '1 day',s FROM unnest(ARRAY['pending','approved','rejected'])s;
 INSERT INTO work_progress_entries VALUES('{org}','{org}',now()-interval '100 days','pending'),('{other}','{other}',now()-interval '1 day','approved'),('{org}','{org}',now()+interval '1 day','pending');
 INSERT INTO dynamic_form_responses VALUES('{org}',now()-interval '1 day','{tracker}'),('{org}',now()-interval '1 day','{author}'),('{other}',now()-interval '1 day','{author}');
 INSERT INTO incidents VALUES('{org}',now()-interval '1 day','{tracker}');
 INSERT INTO work_progress_photos VALUES('{org}',now()-interval '1 day',100),('{org}',now()-interval '1 day',200),('{other}',now()-interval '1 day',999);
 """)
 helper=(repo/'supabase/migrations/20261201164139_automation_stage7jb_preview.sql').read_text()
 helper=helper[helper.index('CREATE FUNCTION operation_automation_private.require_recurrence_reader'):helper.index('CREATE FUNCTION operation_automation_private.recurrence_document')]
 good(helper)
 migration=(repo/'supabase/migrations/20261204150356_operations_usage_stage8a_preview.sql').read_text();good(migration)
 fixture=json.loads(good(claims+call()))
 expected={'orders_created':'1','progress_recorded':'3','progress_pending':'1','progress_approved':'1','progress_rejected':'1','forms_received':'2','incidents_received':'1','photo_references_received':'2','photo_declared_bytes':'300','active_contributors':'2'}
 check('complete counts, deduplication and foreign old future exclusions',fixture['counts']==expected)
 check('cost remains unknown not zero',fixture['cost_amount'] is None and fixture['currency'] is None and not fixture['billing_changed'])
 for days in [7,30,90]:check('supported rolling days '+str(days),json.loads(good(claims+call(days=days)))['counts']==expected)
 check('admin current allowed',json.loads(good(claims+call(actor=admin)))['org_id']==org)
 denied('missing claims denied',call());denied('tracker denied',claims+call(actor=tracker));denied('foreign org denied',claims+call(o=other))
 denied('revoked membership denied',f"BEGIN;UPDATE memberships SET revoked_at=now() WHERE user_id='{owner}';"+claims+call())
 denied('suspended org denied',f"BEGIN;UPDATE organizations SET suspended=true WHERE id='{org}';"+claims+call())
 for days in [0,8,91]:denied('invalid period '+str(days),claims+call(days=days),'22023')
 for role in ['anon','authenticated']:denied(role+' cannot execute','SET ROLE '+role+';'+claims+call(),as_admin=True)
 check('service RPC allowed without direct table grant',json.loads(good('SET ROLE service_role;'+claims+call(),user='supabase_admin'))['counts']==expected)
 check('READ ONLY transaction succeeds',json.loads(good('BEGIN READ ONLY;'+claims+call()+'ROLLBACK;'))['counts']==expected)
 good('DROP FUNCTION public.read_operations_usage(uuid,uuid,integer);');good(migration)
 check('rollback and reapply compiled',True)
 out=Path(sys.argv[1]);out.write_text(json.dumps({'checks':checks,'fixture_scope':'minimal source schemas, no full production trigger reproduction','remote_applied':False},indent=2))
 (repo/'src/test/fixtures/operations-usage.json').write_text(json.dumps(fixture,indent=2)+'\n')
 print(json.dumps({'passed':len(checks)}))
finally:
 assert re.fullmatch(r'usage_stage8a_test_[0-9a-f]{10}',database)
 good('DROP DATABASE '+database+';',db='postgres',user='supabase_admin')
