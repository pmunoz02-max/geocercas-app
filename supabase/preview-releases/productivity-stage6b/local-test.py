from pathlib import Path
import subprocess,json,time,sys,tempfile
repo=Path(__file__).resolve().parents[3]; out=Path(sys.argv[1]) if len(sys.argv)>1 else Path(tempfile.mkdtemp(prefix='geofield6b-')); out.mkdir(parents=True,exist_ok=True); C='geofield-stage6b-local'
def sql(q,ok=True):
 p=subprocess.run(['docker','exec','-i',C,'psql','-X','-qAt','-U','postgres','-v','ON_ERROR_STOP=1'],input=q,text=True,capture_output=True,timeout=40)
 if ok and p.returncode:raise RuntimeError(p.stderr)
 return p
for _ in range(25):
 if sql('select 1',False).returncode==0:break
 time.sleep(1)
assert subprocess.check_output(['docker','inspect','--format','{{.HostConfig.NetworkMode}}',C],text=True).strip()=='none'
sql('DROP SCHEMA public CASCADE;CREATE SCHEMA public;DROP ROLE IF EXISTS anon;DROP ROLE IF EXISTS authenticated;DROP ROLE IF EXISTS service_role;')
org='10000000-0000-4000-8000-000000000001'; other='10000000-0000-4000-8000-000000000002';owner='20000000-0000-4000-8000-000000000001';tracker='20000000-0000-4000-8000-000000000002';order='30000000-0000-4000-8000-000000000001';empty='30000000-0000-4000-8000-000000000002';foreign='30000000-0000-4000-8000-000000000003';unit='40000000-0000-4000-8000-000000000001';session='50000000-0000-4000-8000-000000000001';participant='60000000-0000-4000-8000-000000000001';crew='70000000-0000-4000-8000-000000000001';membership='80000000-0000-4000-8000-000000000001';entry='90000000-0000-4000-8000-000000000001'
sql(f"""create role anon;create role authenticated;create role service_role;
grant usage on schema public to anon,authenticated,service_role;
create table organizations(id uuid primary key,active boolean,suspended boolean);
create table org_members(org_id uuid,user_id uuid,role text,is_active boolean,primary key(org_id,user_id));
create table memberships(org_id uuid,user_id uuid,role text,revoked_at timestamptz,primary key(org_id,user_id));
create table operation_units(id uuid,org_id uuid,symbol text,dimension text,decimal_places smallint,primary key(org_id,id));
create table work_orders(id uuid primary key,org_id uuid,unit_id uuid,activity_id uuid,geofence_id uuid,target_quantity numeric(20,6),version bigint,title text);
create table work_execution_sessions(id uuid primary key,org_id uuid,work_order_id uuid,actor_id uuid,participant_id uuid);
create table work_progress_entries(id uuid primary key,org_id uuid,session_id uuid,declared_quantity numeric(20,6),approved_quantity numeric(20,6),review_status text,recorded_at timestamptz);
create table work_crew_memberships(id uuid primary key,org_id uuid,crew_id uuid,left_at timestamptz);
create table work_participant_crews(org_id uuid,participant_id uuid,membership_id uuid,crew_name_snapshot text,primary key(org_id,participant_id));
insert into organizations values('{org}',true,false),('{other}',true,false);
insert into org_members values('{org}','{owner}','owner',true),('{org}','{tracker}','tracker',true);
insert into memberships values('{org}','{owner}','owner',null),('{org}','{tracker}','tracker',null);
insert into operation_units values('{unit}','{org}','u','count',6);
insert into work_orders values('{order}','{org}','{unit}',null,null,99999999999999,9007199254740993,'Synthetic'),('{empty}','{org}','{unit}',null,null,10,1,'Empty'),('{foreign}','{other}','{unit}',null,null,10,1,'Foreign');
insert into work_execution_sessions values('{session}','{org}','{order}','{tracker}','{participant}');
insert into work_progress_entries values('{entry}','{org}','{session}',90000000000000.000001,89999999999999.999999,'approved','2026-11-30T12:00:00.000001Z');
insert into work_crew_memberships values('{membership}','{org}','{crew}','2026-11-29Z');
insert into work_participant_crews values('{org}','{participant}','{membership}','Original crew');""")
sql((repo/'supabase/migrations/20261201033427_productivity_stage6b_preview.sql').read_text(encoding='utf-8'))
before_hash=sql('select md5(jsonb_agg(to_jsonb(t) order by id)::text) from work_progress_entries t;').stdout.strip()
prefix="set request.jwt.claims='{\"role\":\"service_role\"}';set role service_role;"
call=lambda ids=[order],actor=owner:f"select public.read_operations_productivity_source('{org}','{actor}',ARRAY[{','.join(repr(i) for i in ids)}]::uuid[]);"
results=[]
def check(name,query,expected=None,condition=None):
 p=sql(query,False)
 passed=(p.returncode!=0 and expected in p.stderr) if expected else p.returncode==0 and (condition(p.stdout.strip()) if condition else True)
 results.append({'name':name,'passed':bool(passed)});assert passed,(name,p.stderr,p.stdout[:120])
check('manager exact snapshot',prefix+call(),condition=lambda s:len(json.loads(s)['reports'])==1)
value=json.loads(sql(prefix+call()).stdout);r=value['reports'][0];(out/'GEOFIELD_PRODUCTIVITY_STAGE6B_SQL_SAMPLE.json').write_text(json.dumps(value,indent=2),encoding='utf-8')
for name,condition in [('numeric text',r['entries'][0]['declared_quantity']=='90000000000000.000001'),('approval precision',r['entries'][0]['approved_quantity']=='89999999999999.999999'),('bigint version text',r['order']['version']=='9007199254740993'),('microsecond receipt',r['entries'][0]['recorded_at']=='2026-11-30T12:00:00.000001Z'),('historical crew',r['entries'][0]['crew_id']==crew),('no note or private link','note' not in r['entries'][0] and 'http' not in json.dumps(value))]:
 results.append({'name':name,'passed':condition});assert condition,name
check('empty order included',prefix+call([order,empty]),condition=lambda s:len(json.loads(s)['reports'])==2 and json.loads(s)['reports'][1]['entries']==[])
for role in ['anon','authenticated']:check(role+' cannot execute',f'set role {role};'+call(),expected='permission denied')
check('claims guard','set role service_role;'+call(),expected='forbidden')
check('tracker denied',prefix+call(actor=tracker),expected='forbidden')
for name,change in [('inactive member',f"update org_members set is_active=false where user_id='{owner}';"),('viewer',f"update org_members set role='viewer' where user_id='{owner}';"),('revoked compatibility',f"update memberships set revoked_at=now() where user_id='{owner}';"),('suspended org',f"update organizations set suspended=true where id='{org}';")]:check(name,'begin;'+change+prefix+call(),expected='forbidden')
check('foreign order denied',prefix+call([foreign]),expected='forbidden');check('mixed scope denied',prefix+call([order,foreign]),expected='forbidden')
check('duplicate order denied',prefix+call([order,order]),expected='invalid_request');check('empty selection denied',prefix+call([]),expected='invalid_request')
check('over 50 denied',prefix+call([order]*51),expected='invalid_request')
check('no null order',prefix+f"select public.read_operations_productivity_source('{org}','{owner}',array[null]::uuid[]);",expected='invalid_request')
check('entry limit fails without truncation',f"begin;insert into work_progress_entries select md5(n::text)::uuid,'{org}','{session}',1,0,'rejected',now() from generate_series(1,10001) n;"+prefix+call(),expected='report_limit')
check('payload limit fails without partial output',f"begin;insert into work_progress_entries select md5(n::text)::uuid,'{org}','{session}',1,0,'rejected',now() from generate_series(1,9000) n;"+prefix+call(),expected='report_limit')
check('stable volatility and safe configuration',"select provolatile='s' and prosecdef and proconfig @> ARRAY['search_path=\"\"','TimeZone=UTC'] from pg_proc where proname='read_operations_productivity_source';",condition=lambda s:s=='t')
check('source remains unchanged by read',"select md5(jsonb_agg(to_jsonb(t) order by id)::text) from work_progress_entries t;",condition=lambda s:s==before_hash)
sql((repo/'supabase/preview-releases/productivity-stage6b/rollback.sql').read_text(encoding='utf-8'))
check('rollback removes only new RPC',"select to_regprocedure('public.read_operations_productivity_source(uuid,uuid,uuid[])') is null;",condition=lambda s:s=='t')
sql((repo/'supabase/migrations/20261201033427_productivity_stage6b_preview.sql').read_text(encoding='utf-8'))
check('reapply after rollback preserves sources',prefix+call(),condition=lambda s:json.loads(s)['reports'][0]['entries'][0]['declared_quantity']=='90000000000000.000001')
out={'stage':'6B','postgres':'17 local isolated network none','sql_applied_remotely':False,'checks':results,'passed':len(results),'failed':0};(out/'GEOFIELD_PRODUCTIVITY_STAGE6B_SQL_TESTS.json').write_text(json.dumps(out,indent=2),encoding='utf-8');print(json.dumps(out))
