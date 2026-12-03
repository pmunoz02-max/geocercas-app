from pathlib import Path
import subprocess,json,sys,uuid,concurrent.futures
folder=Path(__file__).resolve().parent
out=Path(sys.argv[1]);out.mkdir(parents=True,exist_ok=True)
container='geofield-stage7la-local';db='geofield_stage7lfa_test'
assert subprocess.check_output(['docker','inspect','--format','{{.HostConfig.NetworkMode}}',container],text=True).strip()=='none'
def run(q,d=db):
 return subprocess.run(['docker','exec','-i',container,'psql','-X','-qAt','-U','postgres','-d',d,'-v','ON_ERROR_STOP=1','-v','VERBOSITY=verbose'],input=q,text=True,capture_output=True,timeout=40)
def good(q):
 p=run(q)
 if p.returncode:raise RuntimeError(p.stderr)
 return p.stdout.strip()
# Dedicated disposable local database only; never connects to Supabase.
p=run("SELECT 1 FROM pg_database WHERE datname='"+db+"'",'postgres')
if p.stdout.strip()!='1':
 p=run('CREATE DATABASE '+db,'postgres')
 if p.returncode:raise RuntimeError(p.stderr)
good('DROP SCHEMA IF EXISTS operation_automation_trigger_private CASCADE;DROP SCHEMA public CASCADE;CREATE SCHEMA public;CREATE TABLE public.organizations(id uuid PRIMARY KEY);CREATE TABLE public.org_members(org_id uuid,user_id uuid,PRIMARY KEY(org_id,user_id));CREATE TABLE public.operation_automation_cycles(org_id uuid,id uuid,PRIMARY KEY(org_id,id));CREATE FUNCTION public.sentinel_7lfa() RETURNS integer LANGUAGE sql AS $$ SELECT 42 $$;')
prior=good("select md5(pg_get_functiondef('public.sentinel_7lfa()'::regprocedure))")
migration=(folder/'proposed.sql').read_text(encoding='utf-8');rollback=(folder/'rollback-empty.sql').read_text(encoding='utf-8')
good(migration);good(rollback);good(migration)
checks=[]
def expect(n,b):
 checks.append({'name':n,'passed':bool(b)})
 if not b:raise AssertionError(n)
def check(n,q,code=None):
 p=run(q);ok=(p.returncode!=0 and code in p.stderr) if code else (p.returncode==0 and p.stdout.strip()=='t')
 if not ok:print(n,p.stdout,p.stderr,flush=True)
 expect(n,ok)
expect('compile empty rollback reapply',True)
check('prior function unchanged',"select md5(pg_get_functiondef('public.sentinel_7lfa()'::regprocedure))='"+prior+"'")
check('five tables empty by default',"select not exists(select 1 from operation_automation_trigger_private.control) and not exists(select 1 from operation_automation_trigger_private.organizations) and not exists(select 1 from operation_automation_trigger_private.events) and not exists(select 1 from operation_automation_trigger_private.ticks) and not exists(select 1 from operation_automation_trigger_private.position)")
check('RLS on five tables and no policies',"select count(*)=5 and bool_and(relrowsecurity) and not exists(select 1 from pg_policies where schemaname='operation_automation_trigger_private') from pg_class where relnamespace='operation_automation_trigger_private'::regnamespace and relkind='r'")
check('six invoker helpers no API execute',"select count(*)=6 and bool_and(not prosecdef and not has_function_privilege('anon',oid,'EXECUTE') and not has_function_privilege('authenticated',oid,'EXECUTE') and not has_function_privilege('service_role',oid,'EXECUTE')) from pg_proc where pronamespace='operation_automation_trigger_private'::regnamespace")
for role in ['anon','authenticated','service_role']:
 check(role+' no schema usage',"select not has_schema_privilege('"+role+"','operation_automation_trigger_private','USAGE')")
 for t in ['control','organizations','events','ticks','position']:
  for verb,q in [('select','select * from '+t),('insert','insert into '+t+' default values'),('update','update '+t+' set '+('revision=revision' if t=='position' else 'id=id' if t in ['events','ticks'] else 'version=version')),('delete','delete from '+t),('truncate','truncate '+t)]:
   # Temporarily expose schema inside rolled-back transaction: table grants still deny access.
   check(role+' table '+t+' '+verb,'begin;grant usage on schema operation_automation_trigger_private to '+role+';set local role '+role+';set local search_path=operation_automation_trigger_private;'+q,'42501')
s='operation_automation_trigger_private.'
org='10000000-0000-4000-8000-000000000001';other='10000000-0000-4000-8000-000000000002'
good("insert into organizations values('"+org+"'),('"+other+"')")
check('activation denied in foundation',"insert into "+s+"control(enabled,reason) values(true,'Test')",'23514')
check('project guard',"insert into "+s+"control(project_ref,reason) values('production','Test')",'23514')
check('initial version enforced',"insert into "+s+"control(version,reason) values(2,'Test')",'22023')
check('expiry bounded',"insert into "+s+"control(pilot_expires_at,reason) values(clock_timestamp()+interval '31 minutes','Test')",'22023')
check('past expiry rejected',"insert into "+s+"control(pilot_expires_at,reason) values(clock_timestamp()-interval '1 second','Test')",'22023')
good("insert into "+s+"control(reason) values('Local fixture')")
check('initial disabled exact audit',"select not c.enabled and e.snapshot=to_jsonb(c) and e.version=1 and e.database_role=current_user from "+s+"control c join "+s+"events e on e.entity='control'")
check('singleton control',"insert into "+s+"control(reason) values('Duplicate')",'23505')
check('stale config version',"update "+s+"control set version=1,pilot_expires_at=clock_timestamp()+interval '10 minutes'",'PT409')
check('no-op increment rejected',"update "+s+"control set version=2,reason='Changed note'",'PT409')
check('config timestamp immutable',"update "+s+"control set version=2,created_at=created_at-interval '1 day'",'55000')
good("update "+s+"control set version=2,pilot_expires_at=clock_timestamp()+interval '10 minutes',reason='Set pilot window'")
check('version2 audit exact',"select count(*)=2 and max(version)=2 from "+s+"events where entity='control'")
check('org membership activation denied',"insert into "+s+"organizations(org_id,admitted,reason) values('"+org+"',true,'Test')",'23514')
check('cross organization FK',"insert into "+s+"organizations(org_id,reason) values(gen_random_uuid(),'Test')",'23503')
check('pilot cap cycles',"insert into "+s+"organizations(org_id,max_pilot_cycles,reason) values('"+org+"',3,'Test')",'23514')
check('pilot cap effects',"insert into "+s+"organizations(org_id,max_pilot_materializations,reason) values('"+org+"',2,'Test')",'23514')
good("insert into "+s+"organizations(org_id,reason) values('"+org+"','Local fixture'),('"+other+"','Local fixture')")
good("update "+s+"organizations set version=2,blocked=true,consecutive_failures=3,reason='Needs attention' where org_id='"+org+"'")
check('blocked state audited',"select e.snapshot=to_jsonb(o) from "+s+"organizations o join "+s+"events e on e.org_id=o.org_id and e.version=o.version where o.org_id='"+org+"'")
check('forged event rejected',"insert into "+s+"events(entity,version,snapshot) values('control',99,'{}')",'22023')
for t in ['control','organizations','events','ticks','position']:
 check(t+' truncate protected','truncate '+s+t,'0A000' if t in ['organizations','ticks'] else '55000')
check('joint truncate cannot bypass guards','truncate '+','.join(s+t for t in ['control','organizations','events','ticks','position']),'55000')
for t in ['control','organizations','events']:
 check(t+' delete protected','delete from '+s+t,'55000')
check('audit immutable','update '+s+'events set snapshot=snapshot','55000')
def tick(o=None,minute=-2,status='skipped',code='policy_disabled',**kw):
 v=dict(id="'"+str(uuid.uuid4())+"'",slot_at="date_trunc('minute',clock_timestamp())+interval '"+str(minute)+" minutes'",org_id="'"+o+"'" if o else 'null',status="'"+status+"'",result_code="'"+code+"'",started_at="date_trunc('minute',clock_timestamp())+interval '"+str(minute)+" minutes 1 second'",finished_at="date_trunc('minute',clock_timestamp())+interval '"+str(minute)+" minutes 2 seconds'")
 v.update(kw)
 return 'insert into '+s+'ticks('+','.join(v)+') values('+','.join(v.values())+') returning id'
tid=good(tick(org))
check('duplicate minute slot',tick(other),'23505')
check('future tick rejected',tick(org,5),'22023')
check('freeform error text rejected',tick(org,-3,code='Contains private message'),'23514')
check('effects without completed rejected',tick(org,-3,materializations='1'),'23514')
check('actor generation paired',tick(org,-3,settings_version='1'),'23514')
check('fake completed denied',tick(org,-3,status='completed',actor_id="'"+str(uuid.uuid4())+"'",settings_version='1',cycle_id="'"+str(uuid.uuid4())+"'",accepted_cycles='1'),'55000')
check('idle cannot select org',tick(org,-3,status='idle'),'23514')
check('tick immutable','update '+s+'ticks set result_code=result_code','55000')
check('tick delete protected','delete from '+s+'ticks','55000')
good("insert into "+s+"position(revision,after_org_id,last_tick_id) values(1,'"+org+"','"+tid+"')")
check('cursor cannot rewind','update '+s+'position set revision=0','PT409')
check('cursor cannot reuse tick','update '+s+'position set revision=2','PT409')
tid2=good(tick(other,-1))
good("update "+s+"position set revision=2,after_org_id='"+other+"',last_tick_id='"+tid2+"'")
check('cursor cross org rejected',"update "+s+"position set revision=3,after_org_id='"+org+"'",'PT409')
check('cursor delete protected','delete from '+s+'position','55000')
# Concurrent duplicate slot: actual independent PostgreSQL sessions.
q=tick(None,-4,status='idle',code='no_organizations')
with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
 results=list(pool.map(run,[q,q]))
expect('concurrent slot one commit one unique violation',sum(p.returncode==0 for p in results)==1 and any('23505' in p.stderr for p in results))
check('rollback with history refused',rollback,'55000')
check('no old table changes',"select (select count(*) from public.organizations)=2 and not exists(select 1 from public.operation_automation_cycles) and md5(pg_get_functiondef('public.sentinel_7lfa()'::regprocedure))='"+prior+"'")
report={'stage':'7L-F-A','postgres':good('show server_version'),'network':'none','dedicated_database':db,'passed':len(checks),'failed':0,'checks':checks,'synthetic_dependency_tables':True,'real_concurrent_sessions':True,'remote_applied':False,'cron_installed':False,'executor_installed':False}
(out/'GEOFIELD_AUTOMATION_STAGE7LFA_SQL_TESTS.json').write_text(json.dumps(report,indent=2),encoding='utf-8')
print(json.dumps({'passed':len(checks),'failed':0}))
