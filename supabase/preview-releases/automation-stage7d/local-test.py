from pathlib import Path
import subprocess,json,time,sys,uuid,concurrent.futures
repo=Path(__file__).resolve().parents[3];out=Path(sys.argv[1]);out.mkdir(parents=True,exist_ok=True);container='geofield-stage7d-local'
assert subprocess.check_output(['docker','inspect','--format','{{.HostConfig.NetworkMode}}',container],text=True).strip()=='none'
def sql(q):return subprocess.run(['docker','exec','-i',container,'psql','-X','-qAt','-U','postgres','-v','ON_ERROR_STOP=1','-v','VERBOSITY=verbose'],input=q,text=True,capture_output=True,timeout=45)
def good(q):
 p=sql(q)
 if p.returncode:raise RuntimeError(p.stderr)
 return p.stdout.strip()
for _ in range(20):
 if sql('select 1').returncode==0:break
 time.sleep(.5)
good("DROP SCHEMA public CASCADE;CREATE SCHEMA public;DROP SCHEMA IF EXISTS operation_automation_private CASCADE;DROP SCHEMA IF EXISTS storage CASCADE;DROP ROLE IF EXISTS anon;DROP ROLE IF EXISTS authenticated;DROP ROLE IF EXISTS service_role;create role anon;create role authenticated;create role service_role bypassrls;grant usage on schema public to anon,authenticated,service_role;create table organizations(id uuid primary key,active boolean,suspended boolean);create table org_members(org_id uuid,user_id uuid,role text,is_active boolean,primary key(org_id,user_id));create table memberships(org_id uuid,user_id uuid,role text,revoked_at timestamptz,primary key(org_id,user_id));create table work_orders(id uuid primary key,org_id uuid,version bigint,title text,unit_id uuid,activity_id uuid,geofence_id uuid,target_quantity numeric,unique(org_id,id));create table operation_units(id uuid,org_id uuid,symbol text,dimension text,decimal_places integer);create table work_execution_sessions(id uuid,org_id uuid,work_order_id uuid,actor_id uuid,participant_id uuid);create table work_progress_entries(id uuid,org_id uuid,session_id uuid,declared_quantity numeric,approved_quantity numeric,review_status text,recorded_at timestamptz);create table work_participant_crews(org_id uuid,participant_id uuid,membership_id uuid,crew_name_snapshot text);create table work_crew_memberships(id uuid,org_id uuid,crew_id uuid);create schema storage;create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);create table storage.objects(id uuid default gen_random_uuid(),bucket_id text,name text,metadata jsonb,unique(bucket_id,name));alter table storage.objects enable row level security;grant usage on schema storage to anon,authenticated,service_role;grant select,insert,update,delete on storage.objects to anon,authenticated,service_role;create policy synthetic_broad_policy on storage.objects for all to public using(true) with check(true);")
for name in ('20261201033427_productivity_stage6b_preview.sql','20261201043056_automation_stage7a_preview.sql','20261201110013_automation_stage7b_preview.sql','20261201112049_automation_stage7c_preview.sql'):good((repo/'supabase/migrations'/name).read_text())
migration=repo/'supabase/migrations/20261201114019_automation_stage7d_preview.sql';rollback=repo/'supabase/preview-releases/automation-stage7d/rollback-empty.sql'
good(migration.read_text());good(rollback.read_text());good(migration.read_text())
org='10000000-0000-4000-8000-000000000001';other='10000000-0000-4000-8000-000000000002';owner='20000000-0000-4000-8000-000000000001';admin='20000000-0000-4000-8000-000000000003';tracker='20000000-0000-4000-8000-000000000002';order='30000000-0000-4000-8000-000000000001';unit='40000000-0000-4000-8000-000000000001';worker=str(uuid.uuid4())
good(f"insert into organizations values('{org}',true,false),('{other}',true,false);insert into org_members values('{org}','{owner}','owner',true),('{org}','{admin}','admin',true),('{org}','{tracker}','tracker',true);insert into memberships select org_id,user_id,role,null::timestamptz from org_members;insert into operation_units values('{unit}','{org}','u','count',6);insert into work_orders values('{order}','{org}',9007199254740993,'=Synthetic title','{unit}',null,null,100);insert into work_execution_sessions values('{order}','{org}','{order}','{owner}','{owner}');insert into work_progress_entries values('{order}','{org}','{order}',2.000001,1.000001,'approved','2026-12-01T01:00:00.000001Z');insert into storage.buckets values('other','other',false,100,null);insert into storage.objects(bucket_id,name,metadata) values('other','allowed','{{}}');")
prefix="begin;set local role service_role;set local request.jwt.claims='{\"role\":\"service_role\"}';"
def lit(v):return "'"+json.dumps(v).replace("'","''")+"'::jsonb"
request={'schema_version':1,'format':'csv','group_by':'order','language':'es','time_zone':'America/Guayaquil','from':None,'to':None,'orders':[{'id':order,'version':'9007199254740993'}]}
def job(fmt='csv'):
 d=json.loads(good(prefix+f"select public.request_operation_automation('{org}','{owner}','{uuid.uuid4()}',{lit({**request,'format':fmt})});commit;"));return d['job']['id']
def control(j,action='claim',lease=None,op=None,actor=owner):
 c={'action':action,'worker_id':worker if action!='cancel' else None,'lease_id':lease['lease_id'] if lease and action!='cancel' else None,'fence':lease['fence'] if lease and action!='cancel' else None,'failure_code':None}
 return f"select public.control_operation_automation('{org}','{actor}','{j}','{op or uuid.uuid4()}',{lit(c)});"
def claim(j):return json.loads(good(prefix+control(j)+'commit;'))['execution']
def prep(j,e,actor=owner):return f"select public.prepare_operation_automation_artifact('{org}','{actor}','{j}','{worker}','{e['lease_id']}','{e['fence']}');"
def prepare(j,e):return json.loads(good(prefix+prep(j,e)+'commit;'))
def upload(s,size=20,mime='text/csv'):good(f"insert into storage.objects(bucket_id,name,metadata) values('automation-artifacts-preview','{s['object_path']}',{lit({'size':size,'mimetype':mime})})")
def finish(j,e,s,data=None,op=None,actor=owner):return f"select public.finish_operation_automation_artifact('{org}','{actor}','{j}','{op or uuid.uuid4()}','{worker}','{e['lease_id']}','{e['fence']}',{lit(data or {'sha256':'a'*64,'source_sha256':s['source_sha256'],'byte_size':20})});"
def read(j,actor=owner,o=org):return f"select public.read_operation_automation_artifact('{o}','{actor}','{j}');"
checks=[]
def check(name,q,code=None,condition=None):
 p=sql(q);ok=p.returncode!=0 and code in p.stderr if code else p.returncode==0 and (condition(p.stdout.strip()) if condition else True);checks.append({'name':name,'passed':ok})
 if not ok:raise AssertionError(name+' '+p.stderr+' '+p.stdout)
j=job();e=claim(j);s=prepare(j,e)
check('source capture replay identical',prefix+prep(j,e)+'commit;',condition=lambda v:json.loads(v)==s)
check('snapshot hash computed by DB',f"select source_sha256=encode(sha256(convert_to((source->'reports')::text,'UTF8')),'hex') from operation_automation_sources where job_id='{j}'",condition=lambda v:v=='t')
assert s['source']['reports'][0]['order']['version']=='9007199254740993'
check('no completion without object',prefix+finish(j,e,s),'22023')
upload(s);op=str(uuid.uuid4());f=json.loads(good(prefix+finish(j,e,s,op=op)+'commit;'))
assert f['state']=='succeeded' and f['artifact']['sha256']=='a'*64
check('completion replay identical',prefix+finish(j,e,s,op=op)+'commit;',condition=lambda v:json.loads(v)==f)
check('manifest mutation under same operation conflicts',prefix+finish(j,e,s,{'sha256':'b'*64,'source_sha256':s['source_sha256'],'byte_size':20},op),'PT409')
check('one artifact one completion journal',f"select (select count(*) from operation_automation_artifacts where job_id='{j}')=1 and (select count(*) from operation_automation_execution_operations where job_id='{j}' and command->>'action'='complete')=1",condition=lambda v:v=='t')
check('succeeded is terminal for cancellation',prefix+control(j,'cancel'),'PT409')
check('succeeded is terminal for new claim',prefix+control(j),'PT409')
check('artifact retrieval matches manifest',prefix+read(j)+'commit;',condition=lambda v:json.loads(v)['artifact']==f['artifact'])
check('cross org cannot retrieve artifact',prefix+read(j,o=other),'42501')
check('tracker cannot retrieve artifact',prefix+read(j,actor=tracker),'42501')
jchanged=job();ec=claim(jchanged);sc=prepare(jchanged,ec);upload(sc);good(f"update work_progress_entries set approved_quantity=approved_quantity+0.000001 where id='{order}'")
conf=json.loads(good(prefix+finish(jchanged,ec,sc)+'commit;'));assert conf['state']=='conflict' and conf['artifact'] is None
check('changed entry without order version bump cannot publish',f"select (select count(*) from operation_automation_artifacts where job_id='{jchanged}')=0 and (select version from work_orders where id='{order}')=9007199254740993",condition=lambda v:v=='t')
good(f"update work_progress_entries set approved_quantity=approved_quantity-0.000001 where id='{order}'")
jexpiry=job();ee=claim(jexpiry);se=prepare(jexpiry,ee);upload(se);good(f"update operation_automation_executions set attempt_started_at=clock_timestamp()-interval '400 seconds',lease_until=clock_timestamp()-interval '200 seconds' where job_id='{jexpiry}'")
check('expired lease cannot complete',prefix+finish(jexpiry,ee,se),'PT409')
jcancel=job();en=claim(jcancel);sn=prepare(jcancel,en);upload(sn);good(prefix+control(jcancel,'cancel')+'commit;')
check('cancelled lease cannot complete',prefix+finish(jcancel,en,sn),'PT409')
jbad=job();eb=claim(jbad);sb=prepare(jbad,eb);upload(sb,size=19)
check('wrong object size cannot complete',prefix+finish(jbad,eb,sb),'22023')
good(f"update storage.objects set metadata={lit({'size':20,'mimetype':'text/plain'})} where name='{sb['object_path']}'")
check('wrong MIME cannot complete',prefix+finish(jbad,eb,sb),'22023')
check('wrong source fingerprint cannot complete',prefix+finish(jbad,eb,sb,{'sha256':'a'*64,'source_sha256':'0'*64,'byte_size':20}),'PT409')
for d in ({'sha256':'x','source_sha256':sb['source_sha256'],'byte_size':20},{'sha256':'a'*64,'source_sha256':sb['source_sha256'],'byte_size':'20'},{'sha256':'a'*64,'source_sha256':sb['source_sha256'],'byte_size':2097153},{'sha256':'a'*64,'source_sha256':sb['source_sha256'],'byte_size':20,'object_path':'foreign'}):check('invalid manifest '+str(d),prefix+finish(jbad,eb,sb,d),'54000' if d['byte_size']==2097153 else '22023')
for name,change in [('org suspended',f"update organizations set suspended=true where id='{org}';"),('original requester disabled',f"update org_members set is_active=false where user_id='{owner}';"),('original legacy revoked',f"update memberships set revoked_at=now() where user_id='{owner}';")]:check(name,'begin;'+change+prefix.replace('begin;','')+finish(jbad,eb,sb,actor=admin),'42501')
check('private bucket invariant on download',"begin;update storage.buckets set public=true where id='automation-artifacts-preview';"+prefix.replace('begin;','')+read(j),'42501')
for role in ('anon','authenticated','service_role'):
 for t in ('operation_automation_sources','operation_automation_artifacts'):
  for query in (f'select * from {t}',f'insert into {t} default values',f'update {t} set org_id=org_id',f'delete from {t}',f'truncate {t}'):check(role+' table denied '+query,'begin;set local role '+role+';'+query,'42501')
 check(role+' helper denied','begin;set local role '+role+';select operation_automation_private.live_lease(null,null,null,null,null,null)','42501')
 if role!='service_role':
  for query in (prep(jbad,eb),finish(jbad,eb,sb),read(j)):check(role+' RPC denied','begin;set local role '+role+';'+query,'42501')
  check(role+' storage select restricted even with broad allow',f"begin;set local role {role};select count(*)=0 from storage.objects where bucket_id='automation-artifacts-preview';commit;",condition=lambda v:v=='t')
  check(role+' storage insert restricted',f"begin;set local role {role};insert into storage.objects(bucket_id,name,metadata) values('automation-artifacts-preview','forbidden','{{}}');",'42501')
  check(role+' other buckets unaffected',f"begin;set local role {role};select count(*)=1 from storage.objects where bucket_id='other';commit;",condition=lambda v:v=='t')
for t in ('operation_automation_sources','operation_automation_artifacts'):
 for query in (f'update {t} set org_id=org_id',f'delete from {t}',f'truncate {t} cascade'):check('immutable '+query,query,'42501')
atomic=job();ea=claim(atomic);sa=prepare(atomic,ea);upload(sa);good('alter table operation_automation_artifacts add constraint synthetic_failure check(false) not valid')
check('artifact insertion failure reverts success and journal',prefix+finish(atomic,ea,sa),'23514')
check('failed completion remains reserved',f"select state='reserved' and version=1 and (select count(*) from operation_automation_execution_operations where job_id='{atomic}')=1 from operation_automation_executions where job_id='{atomic}'",condition=lambda v:v=='t')
good('alter table operation_automation_artifacts drop constraint synthetic_failure')
race=job();er=claim(race);sr=prepare(race,er);upload(sr);rop=str(uuid.uuid4())
with concurrent.futures.ThreadPoolExecutor() as pool:
 a=pool.submit(sql,prefix+finish(race,er,sr,op=rop)+'select pg_sleep(1);commit;');time.sleep(.2);b=pool.submit(sql,prefix+finish(race,er,sr,op=rop)+'commit;');pa,pb=a.result(),b.result();ok=pa.returncode==pb.returncode==0 and json.loads(pa.stdout.strip())==json.loads(pb.stdout.strip());assert ok,pa.stderr+pb.stderr;checks.append({'name':'concurrent completion exact replay one artifact','passed':ok})
check('rollback refuses any source or artifact',rollback.read_text(),'55000')
assert all(c['passed'] for c in checks)
(out/'GEOFIELD_AUTOMATION_STAGE7D_SQL_TESTS.json').write_text(json.dumps({'synthetic_local_only':True,'network':'none','storage_metadata_simulated':True,'passed':len(checks),'failed':0,'checks':checks},indent=2),encoding='utf-8')
for name,data in [('SOURCE_SAMPLE',s),('FINISH_SAMPLE',f),('CLAIM_SAMPLE',e)]: (out/('GEOFIELD_AUTOMATION_STAGE7D_'+name+'.json')).write_text(json.dumps(data,indent=2),encoding='utf-8')
execution=json.loads(good(prefix+f"select public.read_operation_automation_execution('{org}','{owner}','{j}');commit;"))
(out/'GEOFIELD_AUTOMATION_STAGE7D_EXECUTION_SAMPLE.json').write_text(json.dumps(execution,indent=2),encoding='utf-8')
print(json.dumps({'passed':len(checks),'failed':0}))
