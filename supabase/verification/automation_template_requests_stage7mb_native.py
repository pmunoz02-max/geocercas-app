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
db='template7mb_native_'+uuid.uuid4().hex[:10];created=False
sql=(repo/'supabase/migrations/20261213152140_automation_template_requests_stage7mb_preview.sql').read_text(encoding='utf8');rollback=(repo/'supabase/verification/automation_template_requests_stage7mb_rollback.sql').read_text(encoding='utf8')
try:
 assert Path(good('SHOW data_directory','postgres')).resolve()==(root/'data').resolve()
 assert good("SELECT host(inet_server_addr())='127.0.0.1' AND inet_server_port()=5432",'postgres')=='t'
 good('CREATE DATABASE '+db,'postgres');created=True
 good(f"""CREATE SCHEMA auth;CREATE TABLE auth.users(id uuid PRIMARY KEY);CREATE TABLE organizations(id uuid PRIMARY KEY,active boolean DEFAULT true,suspended boolean DEFAULT false);CREATE TABLE org_members(org_id uuid,user_id uuid,is_active boolean,role text,UNIQUE(org_id,user_id));CREATE TABLE memberships(org_id uuid,user_id uuid,revoked_at timestamptz,role text);CREATE TABLE work_orders(id uuid PRIMARY KEY,org_id uuid,version bigint,UNIQUE(org_id,id));GRANT USAGE ON SCHEMA public TO service_role,anon,authenticated;
 INSERT INTO organizations(id) VALUES('{o['org']}'),('{o['other']}');INSERT INTO auth.users VALUES('{o['actor']}'),('{o['admin']}'),('{o['tracker']}');INSERT INTO org_members VALUES('{o['org']}','{o['actor']}',true,'owner'),('{o['org']}','{o['admin']}',true,'admin'),('{o['org']}','{o['tracker']}',true,'tracker');INSERT INTO memberships VALUES('{o['org']}','{o['actor']}',null,'owner'),('{o['org']}','{o['admin']}',null,'admin'),('{o['org']}','{o['tracker']}',null,'tracker');INSERT INTO work_orders VALUES('{o['order']}','{o['org']}',9007199254740993),('{o['foreign']}','{o['other']}',1);""",db)
 for file in ['20261213001000_productivity_shared_templates_stage6ia_preview.sql','20261213001059_productivity_shared_templates_api_stage6ib_preview.sql','20261201043056_automation_stage7a_preview.sql','20261201110013_automation_stage7b_preview.sql','20261213151010_automation_template_origins_stage7ma_preview.sql']:
  good((repo/'supabase/migrations'/file).read_text(encoding='utf8'),db)
 fingerprint_sql="SELECT md5(string_agg(pg_get_functiondef(p.oid),E'\\n' ORDER BY p.oid)) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname IN ('operation_automation_private','operation_report_templates_private') OR p.proname IN ('request_operation_automation','read_operation_automation','save_productivity_shared_template','read_productivity_shared_templates')"
 before=good(fingerprint_sql,db);source_hash=good("SELECT md5(jsonb_agg(t ORDER BY id)::text) FROM work_orders t",db);good(sql,db);check('installation creates no requests or origins',json.loads(counts())==[0,0,0,0]);good(rollback,db);good(sql,db)
 v=result(save())['version'];plan=make_plan(v);first=result(write());check('atomic creation one job/order/event/origin',json.loads(counts())==[1,1,1,1]);check('exact replay stable',result(write())==first);check('recovery stable',result(recover())==first)
 check('source version retains integer precision',first['request_receipt']['orders'][0]['expected_version']=='9007199254740993')
 check('origin and request operation match',first['origin']['operation_id']==o['operation'] and first['request_receipt']['job']['operation_id']==o['operation'])
 check('immutable template snapshot exact',first['template_version']==v and first['origin']['definition_sha256']==v['definition_sha256'])
 before_counts=counts()
 for field,value in [('format','csv'),('language','en'),('time_zone','UTC'),('group_by','order')]:
  p=copy.deepcopy(plan);p['request'][field]=value
  bad('changed replay '+field,claims+write(p),'PT409');bad('new mismatched request '+field,claims+write(p,uid()),'PT409')
 check('all failed origin attempts roll back job/order/audit',counts()==before_counts)
 p=copy.deepcopy(plan);p['template']['definition_sha256']='0'*64;bad('forged definition hash',claims+write(p,uid()),'PT409')
 p=copy.deepcopy(plan);p['template']['version']='2';bad('forged revision number',claims+write(p,uid()),'PT409')
 p=copy.deepcopy(plan);p['template']['version_id']=uid();bad('unknown revision',claims+write(p,uid()),'P0002')
 p=copy.deepcopy(plan);p['extra']='injected';bad('unknown plan key',claims+write(p,uid()),'22023')
 p=copy.deepcopy(plan);p['request']['orders'][0]['version']=1;bad('numeric unsafe source version',claims+write(p,uid()),'22023')
 p=copy.deepcopy(plan);p['request']['orders'][0]={'id':o['foreign'],'version':'1'};bad('foreign source denied',claims+write(p,uid()),'42501')
 p=copy.deepcopy(plan);p['actor_id']=o['admin'];bad('other actor cannot replay',claims+write(p,actor=o['admin']),'PT409');bad('other actor cannot recover',claims+recover(actor=o['admin']),'P0002')
 bad('missing service claim',write(op=uid()),'42501');bad('tracker denied',claims+write(actor=o['tracker']),'42501');bad('other organization denied',claims+recover(org=o['other']),'42501')
 for role in ['anon','authenticated']:
  bad(role+' write denied',f'SET ROLE {role};'+write(),'42501');bad(role+' recovery denied',f'SET ROLE {role};'+recover(),'42501')
 bad('service table remains closed',claims+'SELECT * FROM operation_automation_template_origins','42501')
 bad('service helper remains closed',claims+'SELECT operation_automation_templates_private.receipt(null)','42501')
 bad('unknown operation recovery',claims+recover(uid()),'P0002');bad('repeatable read rejected',claims+'BEGIN ISOLATION LEVEL REPEATABLE READ;'+write(op=uid()),'40001')
 legacy=uid();result(f"SELECT request_operation_automation('{o['org']}','{o['actor']}','{legacy}',{js(request)});");bad('legacy job cannot be adopted',claims+write(op=legacy),'PT409');bad('legacy recovery absent',claims+recover(legacy),'P0002')
 op=uid();rs=race('simultaneous same operation returns two receipts one job',write(op=op),write(op=op),2);check('concurrent replay identical receipts',json.loads(rs[0].stdout)==json.loads(rs[1].stdout))
 p=copy.deepcopy(plan);p['request']['language']='en';op=uid();race('same operation altered content never silently adopted',write(op=op),write(p,op),1)
 check('no unbound jobs except explicit legacy request',good(f"SELECT count(*)=1 FROM operation_automation_jobs j WHERE NOT EXISTS(SELECT 1 FROM operation_automation_template_origins t WHERE t.job_id=j.id)",db)=='t')
 vv=result(save(template=uid()))['version'];p=make_plan(vv);op=uid();race('two valid template plans same operation exactly one commits',write(op=op),write(p,op),1)
 # A committed template update wins before a waiting request; old revision cannot be used anew.
 blocked('template edit serializes with request',claims+save('update','1'),write(op=uid()),'PT409')
 check('replay after edit stable',result(write())==first);v2=result(f"SELECT read_productivity_shared_templates('{o['org']}','{o['actor']}','detail','{o['template']}');")['items'][0]['version'];plan2=make_plan(v2)
 blocked('source change while request waits rejects stale version',f"UPDATE work_orders SET version=version+1 WHERE id='{o['order']}'",write(plan2,uid()),'40001')
 check('recovery after source drift stable',result(recover())==first)
 good(f"UPDATE work_orders SET version=9007199254740993 WHERE id='{o['order']}'",db)
 blocked('revocation while waiting prevents new request',f"UPDATE memberships SET revoked_at=clock_timestamp() WHERE user_id='{o['actor']}'",write(plan2,uid()),'42501')
 bad('revoked actor cannot recover',claims+recover(),'42501');good('UPDATE memberships SET revoked_at=null',db)
 result(save('retire','2'));bad('retired revision new request refused',claims+write(plan2,uid()),'PT409');check('retirement does not change replay',result(write())==first);check('retirement does not change recovery',result(recover())==first)
 # Explicit format/kind limitations fail atomically after nested job insertion.
 for kind,fmt in [('summary','pdf'),('comparison','xlsx')]:
  d=copy.deepcopy(definition);d['kind']=kind;d['output']['format']=fmt
  if kind=='comparison':d['query']={'order_ids':[o['order']],'group_by':'crew','a':{'from':'2026-11-28T00:00:00.000000Z','to':'2026-11-29T00:00:00.000000Z'},'b':{'from':'2026-11-29T00:00:00.000000Z','to':'2026-11-30T00:00:00.000000Z'}}
  vv=result(save(template=uid(),d=d))['version'];p=make_plan(vv);c=counts();bad(kind+' '+fmt+' unsupported without coercion',claims+write(p,uid()),'22023');check(kind+' failure atomic',counts()==c)
 # Microsecond precision is retained in the compatible request and receipt.
 d=copy.deepcopy(definition);d['query']['period']={'from':'2026-11-28T00:00:00.000001Z','to':'2026-11-29T00:00:00.999999Z'};vv=result(save(template=uid(),d=d))['version'];rr=copy.deepcopy(request);rr.update(d['query']['period']);mp=make_plan(vv,rr);mo=uid();micro=result(write(mp,mo));check('microseconds preserved',micro['request_receipt']['job']['request']['from']==rr['from'])
 c=counts();good(claims+'BEGIN;'+write(mp,uid())+'ROLLBACK;',db);check('outer rollback removes job and origin',counts()==c)
 good(rollback,db);check('rollback preserves immutable records',counts()==c);good(sql,db);check('reapply recovers original receipt',result(recover())==first);check('existing functions unchanged',good(fingerprint_sql,db)==before)
 check('RLS no policies remains',good("SELECT relrowsecurity AND NOT EXISTS(SELECT 1 FROM pg_policy WHERE polrelid=c.oid) FROM pg_class c WHERE oid='operation_automation_template_origins'::regclass",db)=='t')
 check('business source rows unchanged after fixture restoration',good("SELECT md5(jsonb_agg(t ORDER BY id)::text) FROM work_orders t",db)==source_hash)
 check('only service can execute both RPCs',good("SELECT bool_and(has_function_privilege('service_role',p.oid,'EXECUTE') AND NOT has_function_privilege('anon',p.oid,'EXECUTE') AND NOT has_function_privilege('authenticated',p.oid,'EXECUTE') AND p.prosecdef AND 'search_path=\"\"'=ANY(p.proconfig)) FROM pg_proc p WHERE p.proname IN ('request_template_operation_automation','recover_template_operation_automation')",db)=='t')
 fixture={'org':o['org'],'actor':o['actor'],'operation':o['operation'],'plan':plan,'receipt':first,'micro_operation':mo,'micro_plan':mp,'micro_receipt':micro}
 (repo/'../../outputs/GEOFIELD_AUTOMATION_STAGE7MB_NATIVE_FIXTURE.json').resolve().write_text(json.dumps(fixture,indent=2),encoding='utf8')
 print(json.dumps({'engine':'native Windows PostgreSQL 17.12','scope':'synthetic minimal schema, real prior migrations and independent concurrent sessions; no remote mutations','checks':checks},indent=2))
finally:
 assert re.fullmatch(r'template7mb_native_[a-f0-9]{10}',db)
 if created:good('DROP DATABASE '+db+' WITH (FORCE)','postgres')
