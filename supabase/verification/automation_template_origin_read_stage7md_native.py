from pathlib import Path
import subprocess,os,uuid,json,re,concurrent.futures,time,sys,copy
repo=Path(__file__).resolve().parents[2];root=Path(sys.argv[1]).resolve();checks=[]
env=os.environ.copy();env['PGPASSWORD']=(root/'local-test.password').read_text().strip();env['PGCONNECT_TIMEOUT']='3';env['PGCLIENTENCODING']='UTF8'
def run(sql,db):return subprocess.run([str(root/'pgsql/bin/psql.exe'),'-X','-qAt','-h','127.0.0.1','-p','5432','-U','postgres','-d',db,'-v','ON_ERROR_STOP=1','-v','VERBOSITY=verbose'],input="SET timezone='UTC';"+sql,env=env,text=True,encoding='utf8',capture_output=True,timeout=15,creationflags=subprocess.CREATE_NO_WINDOW)
def good(sql,db):
 r=run(sql,db)
 if r.returncode:raise RuntimeError(r.stderr)
 return r.stdout.strip()
def check(name,v):
 checks.append({'name':name,'passed':bool(v)})
 if not v:raise AssertionError(name)
def bad(name,sql,code):
 r=run(sql,db);check(name,r.returncode!=0 and code in r.stderr)
def lit(v):return "'"+str(v).replace("'","''")+"'"
def js(v):return lit(json.dumps(v))+'::jsonb'
def uid():return str(uuid.uuid4())
claims="SET ROLE service_role;SET request.jwt.claims='{\"role\":\"service_role\"}';"
o={k:uid() for k in ['org','other','actor','admin','tracker','order','foreign','template','operation']}
definition={'schema_version':1,'kind':'summary','query':{'order_ids':[o['order']],'group_by':'crew','period':None},'output':{'format':'xlsx','language':'es','time_zone':'America/Guayaquil'}}
request={'schema_version':1,'format':'xlsx','group_by':'crew','language':'es','time_zone':'America/Guayaquil','from':None,'to':None,'orders':[{'id':o['order'],'version':'9007199254740993'}]}
def save(action='create',expected='0',template=None,d=None):
 c={'action':action,'template_id':template or o['template'],'expected_version':expected,'reason':'Synthetic 7M-B'}
 if action!='retire':c.update(name='Native '+(template or o['template'])+(' revised '+expected if action=='update' else ''),definition=d or definition)
 return f"SELECT save_productivity_shared_template('{o['org']}','{o['actor']}','{uid()}',{js(c)});"
def result(sql):return json.loads(good(claims+sql,db))
def make_plan(v,req=None):return {'schema_version':1,'kind':'shared_template_export_plan','org_id':o['org'],'actor_id':o['actor'],'template':{'id':v['template_id'],'version_id':v['id'],'version':v['version'],'definition_sha256':v['definition_sha256']},'request':copy.deepcopy(req or request)}
def write(p=None,op=None,actor=None,org=None):return f"SELECT request_template_operation_automation('{org or o['org']}','{actor or o['actor']}','{op or o['operation']}',{js(p if p is not None else plan)});"
def recover(op=None,actor=None,org=None):return f"SELECT recover_template_operation_automation('{org or o['org']}','{actor or o['actor']}','{op or o['operation']}');"
def counts():return good("SELECT jsonb_build_array((SELECT count(*) FROM operation_automation_jobs),(SELECT count(*) FROM operation_automation_job_orders),(SELECT count(*) FROM operation_automation_events),(SELECT count(*) FROM operation_automation_template_origins))",db)
def race(name,a,b,successes=1,error='PT409'):
 with concurrent.futures.ThreadPoolExecutor(2) as pool:rs=list(pool.map(lambda s:run(claims+s,db),[a,b]))
 for i,r in enumerate(rs):
  if r.returncode!=0 and '55P03' in r.stderr:
   check(name+' bounded lock timeout safely retryable',True);rs[i]=run(claims+[a,b][i],db)
 check(name,sum(r.returncode==0 for r in rs)==successes and all(r.returncode==0 or error in r.stderr for r in rs));return rs
def blocked(name,holder_sql,writer_sql,error):
 label='template7mb_'+uuid.uuid4().hex[:8]
 with concurrent.futures.ThreadPoolExecutor(2) as pool:
  h=pool.submit(run,f"SET application_name='{label}';BEGIN;{holder_sql};SELECT pg_sleep(0.7);COMMIT;",db)
  until=time.monotonic()+4
  while time.monotonic()<until:
   if good(f"SELECT count(*) FROM pg_stat_activity WHERE application_name='{label}' AND wait_event='PgSleep'",db)=='1':break
   time.sleep(.03)
  else:raise AssertionError('lock holder not observed')
  r=run(claims+writer_sql,db);holder=h.result()
 check(name,holder.returncode==0 and r.returncode!=0 and error in r.stderr)
db='template7md_native_'+uuid.uuid4().hex[:10];created=False
sql=(repo/'supabase/migrations/20261213155624_automation_template_origin_read_stage7md_preview.sql').read_text(encoding='utf8');rollback=(repo/'supabase/verification/automation_template_origin_read_stage7md_rollback.sql').read_text(encoding='utf8')
def read(job,actor=None,org=None):return f"SELECT read_template_operation_origin('{org or o['org']}','{actor or o['actor']}','{job}');"
try:
 assert Path(good('SHOW data_directory','postgres')).resolve()==(root/'data').resolve()
 assert good("SELECT host(inet_server_addr())='127.0.0.1' AND inet_server_port()=5432",'postgres')=='t'
 good('CREATE DATABASE '+db,'postgres');created=True
 good(f"""CREATE SCHEMA auth;CREATE TABLE auth.users(id uuid PRIMARY KEY);CREATE TABLE organizations(id uuid PRIMARY KEY,active boolean DEFAULT true,suspended boolean DEFAULT false);CREATE TABLE org_members(org_id uuid,user_id uuid,is_active boolean,role text,UNIQUE(org_id,user_id));CREATE TABLE memberships(org_id uuid,user_id uuid,revoked_at timestamptz,role text);CREATE TABLE work_orders(id uuid PRIMARY KEY,org_id uuid,version bigint,UNIQUE(org_id,id));GRANT USAGE ON SCHEMA public TO service_role,anon,authenticated;
 INSERT INTO organizations(id) VALUES('{o['org']}'),('{o['other']}');INSERT INTO auth.users VALUES('{o['actor']}'),('{o['admin']}'),('{o['tracker']}');INSERT INTO org_members VALUES('{o['org']}','{o['actor']}',true,'owner'),('{o['org']}','{o['admin']}',true,'admin'),('{o['other']}','{o['admin']}',true,'admin'),('{o['org']}','{o['tracker']}',true,'tracker');INSERT INTO memberships VALUES('{o['org']}','{o['actor']}',null,'owner'),('{o['org']}','{o['admin']}',null,'admin'),('{o['other']}','{o['admin']}',null,'admin'),('{o['org']}','{o['tracker']}',null,'tracker');INSERT INTO work_orders VALUES('{o['order']}','{o['org']}',9007199254740993);""",db)
 for file in ['20261213001000_productivity_shared_templates_stage6ia_preview.sql','20261213001059_productivity_shared_templates_api_stage6ib_preview.sql','20261201043056_automation_stage7a_preview.sql','20261201110013_automation_stage7b_preview.sql','20261213151010_automation_template_origins_stage7ma_preview.sql','20261213152140_automation_template_requests_stage7mb_preview.sql']:
  good((repo/'supabase/migrations'/file).read_text(encoding='utf8'),db)
 v=result(save())['version'];plan=make_plan(v);first=result(write());job=first['origin']['job_id']
 legacy=result(f"SELECT request_operation_automation('{o['org']}','{o['actor']}','{uid()}',{js(request)});")['job']['id']
 fingerprint="SELECT md5(concat_ws('|',(SELECT jsonb_agg(t ORDER BY id)::text FROM operation_automation_jobs t),(SELECT jsonb_agg(t ORDER BY id)::text FROM operation_automation_template_origins t),(SELECT jsonb_agg(t ORDER BY id)::text FROM operation_automation_events t),(SELECT jsonb_agg(t ORDER BY id)::text FROM operation_report_template_versions t),(SELECT jsonb_agg(t ORDER BY id)::text FROM work_orders t)))"
 before=good(fingerprint,db);good(sql,db);check('installation preserves data',good(fingerprint,db)==before)
 own=result(read(job));shared=result(read(job,o['admin']));old=result(read(legacy,o['admin']))
 check('requester reads original immutable receipt',own['receipt']==first)
 check('another current manager reads same receipt',shared['receipt']==first and shared['user_id']==o['admin'])
 check('reading actor distinct from original requester',shared['receipt']['actor_id']==o['actor'] and shared['user_id']!=shared['receipt']['actor_id'])
 check('legacy request returns explicit null not inferred template',old['receipt'] is None)
 check('all reads preserve data',good(fingerprint,db)==before)
 bad('unknown job absent',claims+read(uid()),'P0002');bad('cross organization job absent even for its manager',claims+read(job,o['admin'],o['other']),'P0002')
 bad('null job invalid',claims+f"SELECT read_template_operation_origin('{o['org']}','{o['actor']}',null)",'22023')
 bad('tracker cannot read metadata',claims+read(job,o['tracker']),'42501');bad('missing service claim',read(job),'42501')
 for role in ['anon','authenticated']:
  bad(role+' RPC denied',f'SET ROLE {role};'+read(job),'42501')
 for table in ['operation_automation_template_origins','operation_automation_jobs','operation_report_template_versions']:
  bad('service direct table remains closed '+table,claims+'SELECT * FROM '+table,'42501')
 bad('private helper remains closed',claims+'SELECT operation_automation_templates_private.receipt(null)','42501')
 bad('repeatable read refused',claims+'BEGIN ISOLATION LEVEL REPEATABLE READ;'+read(job),'40001')
 result(save('update','1'));result(save('retire','2'));check('rename and retirement do not change stored source receipt',result(read(job,o['admin']))['receipt']==first)
 # Original requester may lose access; the current administrative reader still has legitimate history access.
 good(f"UPDATE memberships SET revoked_at=clock_timestamp() WHERE user_id='{o['actor']}'",db)
 check('requester revocation does not erase manager history',result(read(job,o['admin']))['receipt']==first)
 bad('revoked requester cannot read',claims+read(job),'42501');good('UPDATE memberships SET revoked_at=null',db)
 blocked('reader revocation while waiting blocks disclosure',f"UPDATE memberships SET revoked_at=clock_timestamp() WHERE user_id='{o['admin']}'",read(job,o['admin']),'42501');good('UPDATE memberships SET revoked_at=null',db)
 good(f"UPDATE org_members SET is_active=false WHERE user_id='{o['admin']}'",db);bad('inactive current manager denied',claims+read(job,o['admin']),'42501');good('UPDATE org_members SET is_active=true',db)
 good(f"UPDATE organizations SET suspended=true WHERE id='{o['org']}'",db);bad('suspended organization denied',claims+read(job),'42501');good('UPDATE organizations SET suspended=false',db)
 before=good(fingerprint,db);good(rollback,db);check('rollback preserves all history',good(fingerprint,db)==before);good(sql,db);check('reapply reads original receipt',result(read(job,o['admin']))==shared)
 check('RLS and direct privileges unchanged',good("SELECT relrowsecurity AND NOT EXISTS(SELECT 1 FROM pg_policy WHERE polrelid=c.oid) AND NOT has_table_privilege('service_role',c.oid,'SELECT') FROM pg_class c WHERE oid='operation_automation_template_origins'::regclass",db)=='t')
 check('RPC service only and fixed definer search path',good("SELECT prosecdef AND 'search_path=\"\"'=ANY(proconfig) AND has_function_privilege('service_role',oid,'EXECUTE') AND NOT has_function_privilege('anon',oid,'EXECUTE') AND NOT has_function_privilege('authenticated',oid,'EXECUTE') FROM pg_proc WHERE proname='read_template_operation_origin'",db)=='t')
 check('reader and reapply cause no new jobs or origins',good(fingerprint,db)==before)
 fixture={'org':o['org'],'reader':o['admin'],'requester':o['actor'],'job':job,'shared':shared,'own':own,'legacy':old,'legacy_job':legacy}
 (repo/'../../outputs/GEOFIELD_AUTOMATION_STAGE7MD_NATIVE_FIXTURE.json').resolve().write_text(json.dumps(fixture,indent=2),encoding='utf8')
 print(json.dumps({'engine':'native PostgreSQL17.12 Windows','scope':'Synthetic standalone schema, actual prior migrations, independent revocation sessions; no remote change','checks':checks},indent=2))
finally:
 assert re.fullmatch(r'template7md_native_[a-f0-9]{10}',db)
 if created:good('DROP DATABASE '+db+' WITH (FORCE)','postgres')
