from pathlib import Path
import subprocess,uuid,re,json,concurrent.futures
repo=Path(__file__).resolve().parents[2];container='geofield-stage7lf-pilot-local'
assert subprocess.check_output(['docker','inspect','--format','{{.HostConfig.NetworkMode}}',container],text=True).strip()=='none'
database='shift4ga_test_'+uuid.uuid4().hex[:10]
def run(sql,db=None,user='postgres'):
 return subprocess.run(['docker','exec','-i',container,'psql','-X','-qAt','-U',user,'-d',db or database,'-v','ON_ERROR_STOP=1','-v','VERBOSITY=verbose'],input=sql,text=True,encoding='utf-8',capture_output=True,timeout=30)
def good(sql,**kw):
 r=run(sql,**kw)
 if r.returncode:raise RuntimeError(r.stderr)
 return r.stdout.strip()
checks=[]
def check(name,value):
 checks.append({'name':name,'passed':bool(value)})
 if not value:raise AssertionError(name)
def bad(name,sql,code):
 r=run(sql);check(name,r.returncode!=0 and code in r.stderr)
org='10000000-0000-4000-8000-000000000001';other='10000000-0000-4000-8000-000000000002';person='20000000-0000-4000-8000-000000000001';actor='30000000-0000-4000-8000-000000000001';tracker='30000000-0000-4000-8000-000000000002';plan='40000000-0000-4000-8000-000000000001'
sql=next((repo/'supabase/migrations').glob('*_shifts_review_stage4ga_preview.sql')).read_text(encoding='utf-8-sig');rollback=(repo/'supabase/verification/shifts_review_stage4ga_rollback.sql').read_text(encoding='utf-8-sig')
authorize=(repo.parents[1]/'outputs/GEOFIELD_SHIFTS_STAGE4B_REVIEW.sql').read_text(encoding='utf-8-sig').split('CREATE FUNCTION operation_shifts_private.authorize')[1].split('CREATE FUNCTION public.save_shift_plan')[0];authorize='CREATE FUNCTION operation_shifts_private.authorize'+authorize
# The prefix includes only the authorizer and revokes; it is the existing reviewed implementation.
def insert(**changes):
 values={'org_id':f"'{org}'",'shift_plan_id':f"'{plan}'",'personal_id':f"'{person}'",'actor_id':f"'{actor}'",'operation_id':'gen_random_uuid()','decision':"'needs_clarification'",'reason':"'Synthetic review'"}
 values.update(changes);return 'INSERT INTO public.operation_shift_reviews('+','.join(values)+') VALUES('+','.join(values.values())+');'
def capture(kind='check_in'):
 return f"INSERT INTO operation_shift_captures(org_id,shift_plan_id,personal_id,actor_id,operation_id,payload_sha256,capture_kind,declared_at,location_status) VALUES('{org}','{plan}','{person}','{tracker}',gen_random_uuid(),repeat('a',64),'{kind}','2026-12-10T15:00Z','unavailable');"
good('CREATE DATABASE '+database+' OWNER postgres;',db='postgres',user='supabase_admin')
try:
 good(f"""CREATE SCHEMA auth;CREATE SCHEMA operation_shifts_private;REVOKE ALL ON SCHEMA operation_shifts_private FROM PUBLIC,anon,authenticated,service_role;
 CREATE TABLE auth.users(id uuid PRIMARY KEY);CREATE TABLE organizations(id uuid PRIMARY KEY,active boolean default true,suspended boolean default false);
 CREATE TABLE personal(org_id uuid,id uuid,PRIMARY KEY(org_id,id));
 CREATE TABLE org_members(org_id uuid,user_id uuid,is_active boolean,role text);CREATE TABLE memberships(org_id uuid,user_id uuid,revoked_at timestamptz,role text);CREATE TABLE org_operations_settings(org_id uuid,enabled boolean);
 CREATE TABLE operation_shift_plans(id uuid PRIMARY KEY,org_id uuid,personal_id uuid,status text,version bigint,time_zone text,planned_start timestamptz,planned_end timestamptz,title text,published_context jsonb,UNIQUE(org_id,id));
 GRANT USAGE ON SCHEMA public TO anon,authenticated,service_role;
 INSERT INTO auth.users VALUES('{actor}'),('{tracker}');INSERT INTO organizations(id) VALUES('{org}'),('{other}');INSERT INTO personal VALUES('{org}','{person}'),('{other}','{person}');
 INSERT INTO org_members VALUES('{org}','{actor}',true,'owner'),('{org}','{tracker}',true,'tracker');INSERT INTO memberships VALUES('{org}','{actor}',null,'owner');INSERT INTO org_operations_settings VALUES('{org}',true);
 INSERT INTO operation_shift_plans VALUES('{plan}','{org}','{person}','published',2,'America/Guayaquil','2026-12-10T15:00Z','2026-12-10T18:00Z','Synthetic plan',jsonb_build_object('capture_user_id','{tracker}'));""")
 good(authorize);good(next((repo/'supabase/migrations').glob('*_shifts_capture_stage4ea_preview.sql')).read_text(encoding='utf-8-sig'))
 good(sql);good(rollback);good(sql);check('empty rollback and reapply',True)
 bad('cannot accept missing declarations',insert(decision="'accepted_declaration'"),'22023')
 bad('cannot reopen without prior review',insert(decision="'reopened'"),'22023')
 bad('tracker cannot review',insert(actor_id=f"'{tracker}'"),'42501')
 bad('cross organization forbidden',insert(org_id=f"'{other}'"),'42501')
 bad('wrong person rejected',insert(personal_id=f"'{actor}'"),'22023')
 bad('blank reason rejected',insert(reason="'   '"),'23514')
 bad('invalid decision rejected',insert(decision="'worked_hours'"),'23514')
 good(insert(revision='99',previous_review_id='gen_random_uuid()',received_at="'2000-01-01Z'",source_snapshot="'{}'::jsonb",source_sha256="repeat('f',64)",payload_sha256="repeat('f',64)"))
 r=json.loads(good("select to_jsonb(r) from operation_shift_reviews r;"));check('revision chain assigned by server',r['revision']==1 and r['previous_review_id'] is None);check('receipt clock assigned by server',r['received_at']>'2026');check('empty source is frozen',r['source_snapshot']['captures']==[]);check('source hash assigned by server',r['source_sha256']!='f'*64)
 first=r['id'];firsthash=r['source_sha256'];good(capture());good(insert(decision="'accepted_declaration'"))
 r=json.loads(good("select to_jsonb(r) from operation_shift_reviews r order by revision desc limit 1;"));check('new declaration changes source hash',r['source_sha256']!=firsthash);check('new review links immutable predecessor',r['revision']==2 and r['previous_review_id']==first);check('snapshot omits coordinates',not any(k in r['source_snapshot']['captures'][0] for k in ['latitude','longitude','accuracy_m']));check('snapshot has receipt UUID and payload hash',all(k in r['source_snapshot']['captures'][0] for k in ['operation_id','payload_sha256','received_at','plan_version']))
 good("UPDATE operation_shift_plans SET status='cancelled',version=3;");good(insert(decision="'reopened'"));check('review after cancellation retains receipt',good("select source_snapshot->'captures'->0->>'plan_version' from operation_shift_reviews order by revision desc limit 1;")=='2');check('earlier source is unchanged',good(f"select source_sha256 from operation_shift_reviews where id='{first}';")==firsthash)
 for action in ["UPDATE operation_shift_reviews SET reason='changed';",'DELETE FROM operation_shift_reviews;','TRUNCATE operation_shift_reviews;']:bad('immutable '+action.split()[0],action,'55000')
 bad('rollback refuses history',rollback,'P0001')
 op=str(uuid.uuid4());good(insert(operation_id=f"'{op}'"));bad('duplicate operation rejected',insert(operation_id=f"'{op}'"),'23505')
 for role in ['anon','authenticated','service_role']:
  for stmt in ['SELECT * FROM operation_shift_reviews;',insert(),"UPDATE operation_shift_reviews SET reason='x';",'DELETE FROM operation_shift_reviews;','TRUNCATE operation_shift_reviews;']:
   bad(role+' denied '+stmt.split()[0],'SET ROLE '+role+';'+stmt,'42501')
 check('RLS enabled no policies',good("select relrowsecurity and not exists(select 1 from pg_policy where polrelid=c.oid) from pg_class c where oid='operation_shift_reviews'::regclass;")=='t')
 for flag,statement,reset in [('revoked membership',f"update memberships set revoked_at=now() where user_id='{actor}';",'update memberships set revoked_at=null;'),('inactive manager','update org_members set is_active=false;', 'update org_members set is_active=true;'),('disabled module','update org_operations_settings set enabled=false;','update org_operations_settings set enabled=true;')]:
  good(statement);bad(flag,insert(),'42501');good(reset)
 # Real parallel inserts share the plan lock and receive distinct chain revisions.
 with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
  results=list(pool.map(lambda _:run('BEGIN;'+insert()+"SELECT pg_sleep(0.2);COMMIT;"),range(2)))
 check('concurrent reviews serialized',all(r.returncode==0 for r in results));check('chain revisions contiguous',good('select count(*)=max(revision) from operation_shift_reviews;')=='t')
 check('capture unchanged',good('select count(*) from operation_shift_captures;')=='1')
 result={'passed':len(checks),'checks':checks,'fixtures':'minimal dependencies; actual authorize helper and capture foundation; PostgreSQL isolated with network none','remote_applied':False}
 (repo.parents[1]/'outputs/GEOFIELD_SHIFTS_STAGE4GA_LOCAL.json').write_text(json.dumps(result,indent=2),encoding='utf-8');print(json.dumps({'passed':len(checks)}))
finally:
 assert re.fullmatch(r'shift4ga_test_[0-9a-f]{10}',database);good('DROP DATABASE '+database+' WITH (FORCE);',db='postgres',user='supabase_admin')
