from pathlib import Path
import subprocess,json,time
repo=Path(__file__).resolve().parents[3];root=repo.parents[1];C='geofield-shifts4a-local';checks=[]
proposal=next(Path(__file__).parent.glob('*_operations_shifts_foundation_stage4a_preview.sql')).read_text(encoding='utf-8')
rollback=(Path(__file__).parent/'ROLLBACK_EMPTY_ONLY.sql').read_text(encoding='utf-8')
def run(args,**kw):return subprocess.run(args,text=True,encoding='utf-8',capture_output=True,timeout=45,**kw)
def sql(q,code=None):
 r=run(['docker','exec','-i',C,'psql','-X','-qAt','-U','postgres','-v','ON_ERROR_STOP=1','-v','VERBOSITY=verbose'],input=q)
 if code:
  assert r.returncode and code in r.stderr,(code,r.stderr);return
 assert not r.returncode,r.stderr
 return r.stdout.strip()
def check(name,condition=True):assert condition,name;checks.append(name)
O='10000000-0000-4000-8000-000000000001';B='10000000-0000-4000-8000-000000000002';P='20000000-0000-4000-8000-000000000001';Q='20000000-0000-4000-8000-000000000002';A='30000000-0000-4000-8000-000000000001';W='40000000-0000-4000-8000-000000000001';V='40000000-0000-4000-8000-000000000002';S='50000000-0000-4000-8000-000000000001'
fixture=f"""create role anon nologin;create role authenticated nologin;create role service_role nologin bypassrls;create schema auth;create table auth.users(id uuid primary key);create table public.organizations(id uuid primary key);create table public.personal(id uuid primary key,org_id uuid,unique(org_id,id));create table public.work_orders(id uuid primary key,org_id uuid,unique(org_id,id));grant usage on schema public to anon,authenticated,service_role;alter default privileges in schema public grant all on tables to anon,authenticated,service_role;insert into auth.users values('{A}');insert into organizations values('{O}'),('{B}');insert into personal values('{P}','{O}'),('{Q}','{B}');insert into work_orders values('{W}','{O}'),('{V}','{B}');"""
def insert(**changes):
 values={'id':S,'org_id':O,'personal_id':P,'work_order_id':W,'title':'Night shift','time_zone':'America/Guayaquil','planned_start':'2026-11-29T03:00:00Z','planned_end':'2026-11-29T11:00:00Z','planned_break_minutes':30,'late_grace_minutes':5,'created_by':A};values.update(changes)
 def literal(v):return 'null' if v is None else str(v) if isinstance(v,int) else "'"+str(v).replace("'","''")+"'"
 return 'insert into operation_shift_plans('+','.join(values)+') values('+','.join(map(literal,values.values()))+');'
started=False
try:
 r=run(['docker','run','-d','--name',C,'--pull=never','-e','POSTGRES_HOST_AUTH_METHOD=trust','postgres:17']);assert not r.returncode,r.stderr;started=True
 for _ in range(40):
  if run(['docker','exec',C,'pg_isready','-U','postgres']).returncode==0:break
  time.sleep(.25)
 sql(fixture);sql(proposal);check('proposal compiles atomically on isolated PostgreSQL17')
 check('RLS enabled and no policies',sql("select relrowsecurity and not exists(select from pg_policies where tablename='operation_shift_plans') from pg_class where oid='operation_shift_plans'::regclass")=='t')
 for role in ['anon','authenticated','service_role']:
  for action in ['select','insert','update','delete']:
   query={'select':'select * from operation_shift_plans','insert':insert(),'update':"update operation_shift_plans set title='forged'",'delete':'delete from operation_shift_plans'}[action]
   sql('set role '+role+';'+query,'42501');check(role+' denied '+action)
  check(role+' cannot execute private validator',sql("select has_function_privilege('"+role+"','operation_shifts_private.check_zone()','EXECUTE')")=='f')
 check('validator is invoker with empty search_path',sql("select not prosecdef and proconfig=array['search_path='||chr(34)||chr(34)] from pg_proc where oid='operation_shifts_private.check_zone()'::regprocedure")=='t')
 sql(insert());check('night shift with explicit timezone accepted')
 check('planned elapsed is eight hours',sql('select extract(epoch from planned_end-planned_start)/3600=8 from operation_shift_plans')=='t')
 sql(rollback,'P0001');check('rollback refuses populated foundation')
 check('refused rollback preserves record',sql('select count(*) from operation_shift_plans')=='1')
 for name,changes,code in [('cross-org person',{'personal_id':Q},'23503'),('cross-org order',{'work_order_id':V},'23503'),('missing actor',{'created_by':V},'23503'),('invalid zone',{'time_zone':'America/NoSuch'},'22023'),('ambiguous zone',{'time_zone':'PST'},'22023'),('reversed time',{'planned_end':'2026-11-29T02:00:00Z'},'23514'),('infinity',{'planned_end':'infinity'},'23514'),('excessive shift',{'planned_end':'2026-12-01T11:00:00Z'},'23514'),('full break',{'planned_break_minutes':480},'23514'),('negative break',{'planned_break_minutes':-1},'23514'),('invalid tolerance',{'late_grace_minutes':181},'23514'),('invalid state',{'status':'approved'},'23514'),('empty title',{'title':'   '},'23514'),('bad version',{'version':0},'23514')]:
  sql('begin;delete from operation_shift_plans;'+insert(**changes)+'rollback;',code);check('rejects '+name)
 sql("update operation_shift_plans set time_zone='No/Zone'",'22023');check('timezone checked on updates')
 sql("delete from personal where id='"+P+"'",'23503');check('person deletion restricted while history references it')
 sql("delete from work_orders where id='"+W+"'",'23503');check('order deletion restricted while referenced')
 sql('delete from operation_shift_plans;'+rollback);check('empty rollback removes only new objects',sql("select to_regclass('public.operation_shift_plans') is null and not exists(select from pg_namespace where nspname='operation_shifts_private')")=='t')
 check('existing reference rows preserved',sql('select (select count(*) from organizations)=2 and (select count(*) from personal)=2 and (select count(*) from work_orders)=2')=='t')
 sql(proposal);check('proposal reapplies after empty rollback')
 report={'environment':'isolated local PostgreSQL17; minimal existing-schema fixture; no remote writes','passed':len(checks),'checks':checks}
 (root/'outputs/GEOFIELD_SHIFTS_STAGE4A_SQL_TEST_RESULT.json').write_text(json.dumps(report,indent=2),encoding='utf-8');print(json.dumps({'passed':len(checks)}))
finally:
 if started:
  r=run(['docker','rm','-f',C]);assert not r.returncode,r.stderr
