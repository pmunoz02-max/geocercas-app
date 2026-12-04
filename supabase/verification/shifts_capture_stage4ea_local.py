from pathlib import Path
import subprocess,uuid,re,json
repo=Path(__file__).resolve().parents[2];container='geofield-stage7lf-pilot-local'
assert subprocess.check_output(['docker','inspect','--format','{{.HostConfig.NetworkMode}}',container],text=True).strip()=='none'
database='shift4ea_test_'+uuid.uuid4().hex[:10]
def run(sql,db=database,user='postgres'):
 return subprocess.run(['docker','exec','-i',container,'psql','-X','-qAt','-U',user,'-d',db,'-v','ON_ERROR_STOP=1','-v','VERBOSITY=verbose'],input=sql,text=True,encoding='utf-8',capture_output=True,timeout=30)
def good(sql,**kw):
 r=run(sql,**kw)
 if r.returncode:raise RuntimeError(r.stderr)
 return r.stdout.strip()
checks=[]
def check(name,ok):
 checks.append({'name':name,'passed':bool(ok)})
 if not ok:raise AssertionError(name)
def bad(name,sql,code,**kw):
 r=run(sql,**kw);check(name,r.returncode!=0 and code in r.stderr)
org='10000000-0000-4000-8000-000000000001';other='10000000-0000-4000-8000-000000000002'
person='20000000-0000-4000-8000-000000000001';actor='30000000-0000-4000-8000-000000000001';plan='40000000-0000-4000-8000-000000000001';op='50000000-0000-4000-8000-000000000001'
sql=next((repo/'supabase/migrations').glob('*_shifts_capture_stage4ea_preview.sql')).read_text(encoding='utf-8-sig')
rollback=(repo/'supabase/verification/shifts_capture_stage4ea_rollback.sql').read_text(encoding='utf-8-sig')
def insert(**changes):
 values={'org_id':f"'{org}'",'shift_plan_id':f"'{plan}'",'personal_id':f"'{person}'",'actor_id':f"'{actor}'",'operation_id':f"'{op}'",'payload_sha256':"repeat('a',64)",'capture_kind':"'check_in'",'declared_at':"'2026-12-04T10:00:00Z'",'location_status':"'unavailable'"}
 values.update(changes)
 return 'INSERT INTO public.operation_shift_captures('+','.join(values)+') VALUES('+','.join(values.values())+');'
good('CREATE DATABASE '+database+' OWNER postgres;',db='postgres',user='supabase_admin')
try:
 good(f"""CREATE SCHEMA auth;CREATE SCHEMA operation_shifts_private;
 REVOKE ALL ON SCHEMA operation_shifts_private FROM PUBLIC,anon,authenticated,service_role;
 CREATE TABLE auth.users(id uuid PRIMARY KEY);CREATE TABLE organizations(id uuid PRIMARY KEY);
 CREATE TABLE personal(org_id uuid,id uuid,PRIMARY KEY(org_id,id));
 CREATE TABLE operation_shift_plans(id uuid PRIMARY KEY,org_id uuid,personal_id uuid,status text,version bigint,time_zone text,planned_start timestamptz,planned_end timestamptz,UNIQUE(org_id,id));
 GRANT USAGE ON SCHEMA public TO anon,authenticated,service_role;
 INSERT INTO auth.users VALUES('{actor}');INSERT INTO organizations VALUES('{org}'),('{other}');
 INSERT INTO personal VALUES('{org}','{person}'),('{other}','{person}');
 INSERT INTO operation_shift_plans VALUES('{plan}','{org}','{person}','published',2,'America/Guayaquil','2026-12-04T10:00Z','2026-12-04T18:00Z');""")
 good(sql);good(rollback);good(sql);check('empty rollback and reapply',True)
 good(insert(received_at="'2000-01-01Z'",plan_version='99',plan_time_zone="'forged'"))
 row=json.loads(good("select json_build_object('version',plan_version,'zone',plan_time_zone,'receipt',received_at>'2026-01-01Z'::timestamptz,'location',location_status) from operation_shift_captures;"))
 check('server snapshot and receipt override forged values',row==dict(version=2,zone='America/Guayaquil',receipt=True,location='unavailable'))
 bad('same operation cannot duplicate',insert(),'23505')
 for action in ['UPDATE operation_shift_captures SET capture_kind=\'check_out\';','DELETE FROM operation_shift_captures;','TRUNCATE operation_shift_captures;']:
  bad('immutable '+action.split()[0],action,'55000')
 bad('rollback refuses history',rollback,'P0001')
 for name,changes,code in [
  ('cross org',dict(org_id=f"'{other}'"),'22023'),
  ('different person',dict(personal_id="'20000000-0000-4000-8000-000000000002'"),'22023'),
  ('unknown actor',dict(actor_id="'30000000-0000-4000-8000-000000000002'"),'23503'),
  ('invalid kind',dict(capture_kind="'pause'"),'23514'),
  ('infinite time',dict(declared_at="'infinity'"),'23514'),
  ('bad hash',dict(payload_sha256="'bad'"),'23514'),
  ('unavailable with coordinates',dict(latitude='0'),'23514'),
  ('reported missing coordinates',dict(location_status="'reported'"),'23514'),
  ('reported latitude range',dict(location_status="'reported'",latitude='91',longitude='0',accuracy_m='1'),'23514'),
  ('NaN accuracy',dict(location_status="'reported'",latitude='0',longitude='0',accuracy_m="'NaN'"),'23514')]:
  bad(name,insert(operation_id='gen_random_uuid()',**changes),code)
 good(insert(operation_id='gen_random_uuid()',capture_kind="'check_out'",location_status="'reported'",latitude='0',longitude='0',accuracy_m='0'))
 check('zero coordinates accepted',good('select count(*) from operation_shift_captures where latitude=0;')=='1')
 good("UPDATE operation_shift_plans SET status='cancelled',version=3;")
 bad('cancelled plan rejected',insert(operation_id='gen_random_uuid()'),'22023')
 check('prior snapshot preserved',good('select bool_and(plan_version=2) from operation_shift_captures;')=='t')
 for role in ['anon','authenticated','service_role']:
  for stmt in ['SELECT * FROM operation_shift_captures;',insert(),'UPDATE operation_shift_captures SET capture_kind=\'check_out\';','DELETE FROM operation_shift_captures;','TRUNCATE operation_shift_captures;']:
   bad(role+' denied '+stmt.split()[0],'SET ROLE '+role+';'+stmt,'42501',user='supabase_admin')
 check('RLS enabled and no policies',good("select relrowsecurity and not exists(select 1 from pg_policy where polrelid=c.oid) from pg_class c where oid='operation_shift_captures'::regclass;")=='t')
 result={'checks':checks,'passed':len(checks),'fixtures':'minimal schemas; synthetic records; network none','remote_applied':False}
 (repo.parents[1]/'outputs/GEOFIELD_SHIFTS_STAGE4EA_LOCAL.json').write_text(json.dumps(result,indent=2),encoding='utf-8')
 print(json.dumps({'passed':len(checks)}))
finally:
 assert re.fullmatch(r'shift4ea_test_[0-9a-f]{10}',database)
 good('DROP DATABASE '+database+' WITH (FORCE);',db='postgres',user='supabase_admin')
