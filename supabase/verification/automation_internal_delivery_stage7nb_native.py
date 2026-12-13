from pathlib import Path
import subprocess,os,uuid,json,re,concurrent.futures,sys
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
def uid():return str(uuid.uuid4())
claims="SET ROLE service_role;SET request.jwt.claims='{\"role\":\"service_role\"}';"
o={k:uid() for k in ['org','other','actor','recipient','tracker','foreign','job','artifact','operation','ackop']}
def js(v):return lit(json.dumps(v))+'::jsonb'
def plan(recipient=None):return {'schema_version':1,'kind':'internal_report_delivery','org_id':o['org'],'sender_id':o['actor'],'channel':'in_app','job_id':o['job'],'artifact_id':o['artifact'],'recipient_id':recipient or o['recipient'],'artifact_sha256':'a'*64}
def assign(p=None,operation=None,actor=None,org=None):return f"SELECT assign_internal_report_delivery('{org or o['org']}','{actor or o['actor']}','{operation or o['operation']}',{js(p if p is not None else plan())});"
def ack_plan(delivery,actor=None):return {'schema_version':1,'kind':'internal_report_acknowledgement','org_id':o['org'],'recipient_id':actor or o['recipient'],'delivery_id':delivery}
def ack(delivery,operation=None,actor=None,p=None):return f"SELECT acknowledge_internal_report_delivery('{o['org']}','{actor or o['recipient']}','{operation or o['ackop']}',{js(p if p is not None else ack_plan(delivery,actor))});"
def recover(kind,operation,actor=None,org=None):return f"SELECT recover_internal_report_delivery('{org or o['org']}','{actor or o['actor']}',{lit(kind)},'{operation}');"
def result(sql):return json.loads(good(claims+sql,db))
def race(name,a,b,successes=1,error='PT409'):
 with concurrent.futures.ThreadPoolExecutor(2) as pool:rs=list(pool.map(lambda s:run(claims+s,db),[a,b]))
 for i,r in enumerate(rs):
  if r.returncode and '55P03' in r.stderr:check(name+' bounded lock retry',True);rs[i]=run(claims+[a,b][i],db)
 check(name,sum(r.returncode==0 for r in rs)==successes and all(r.returncode==0 or error in r.stderr for r in rs));return rs
def rows():return good('SELECT jsonb_build_array((SELECT count(*) FROM operation_report_deliveries),(SELECT count(*) FROM operation_report_delivery_acknowledgements))',db)
db='delivery7nb_native_'+uuid.uuid4().hex[:10];created=False
sql=(repo/'supabase/migrations/20261213163726_automation_internal_delivery_api_stage7nb_preview.sql').read_text(encoding='utf8');rollback=(repo/'supabase/verification/automation_internal_delivery_stage7nb_rollback.sql').read_text(encoding='utf8')
try:
 assert Path(good('SHOW data_directory','postgres')).resolve()==(root/'data').resolve()
 assert good("SELECT host(inet_server_addr())='127.0.0.1' AND inet_server_port()=5432",'postgres')=='t'
 good('CREATE DATABASE '+db,'postgres');created=True
 good(f"""CREATE SCHEMA auth;CREATE TABLE auth.users(id uuid PRIMARY KEY);CREATE TABLE organizations(id uuid PRIMARY KEY,active boolean DEFAULT true,suspended boolean DEFAULT false);CREATE TABLE org_members(org_id uuid,user_id uuid,is_active boolean,role text,UNIQUE(org_id,user_id));CREATE TABLE memberships(org_id uuid,user_id uuid,revoked_at timestamptz,role text);CREATE TABLE work_orders(id uuid PRIMARY KEY,org_id uuid);CREATE SCHEMA storage;CREATE TABLE storage.buckets(id text PRIMARY KEY,public boolean);CREATE TABLE operation_automation_executions(org_id uuid,job_id uuid,state text,PRIMARY KEY(org_id,job_id));CREATE TABLE operation_automation_artifacts(id uuid PRIMARY KEY,org_id uuid,job_id uuid,format text,byte_size integer,sha256 text,source_sha256 text,verified_at timestamptz,UNIQUE(org_id,job_id));
 INSERT INTO organizations(id) VALUES('{o['org']}'),('{o['other']}');INSERT INTO auth.users VALUES('{o['actor']}'),('{o['recipient']}'),('{o['tracker']}'),('{o['foreign']}');INSERT INTO org_members VALUES('{o['org']}','{o['actor']}',true,'owner'),('{o['org']}','{o['recipient']}',true,'admin'),('{o['org']}','{o['tracker']}',true,'tracker'),('{o['other']}','{o['foreign']}',true,'admin');INSERT INTO memberships VALUES('{o['org']}','{o['actor']}',null,'owner'),('{o['org']}','{o['recipient']}',null,'admin'),('{o['org']}','{o['tracker']}',null,'tracker'),('{o['other']}','{o['foreign']}',null,'admin');INSERT INTO storage.buckets VALUES('automation-artifacts-preview',false);INSERT INTO operation_automation_executions VALUES('{o['org']}','{o['job']}','succeeded');INSERT INTO operation_automation_artifacts VALUES('{o['artifact']}','{o['org']}','{o['job']}','xlsx',1234,repeat('a',64),repeat('b',64),clock_timestamp());""",db)
 for file in ['20261213001000_productivity_shared_templates_stage6ia_preview.sql','20261213001059_productivity_shared_templates_api_stage6ib_preview.sql']:
  good((repo/'supabase/migrations'/file).read_text(encoding='utf8'),db)

 good((repo/'supabase/migrations/20261213161513_automation_internal_delivery_stage7na_preview.sql').read_text(encoding='utf8'),db)
 source_hash_sql="SELECT md5((SELECT jsonb_agg(t ORDER BY id)::text FROM operation_automation_artifacts t)||(SELECT jsonb_agg(t ORDER BY org_id,job_id)::text FROM operation_automation_executions t))"
 source_before=good(source_hash_sql,db);good(sql,db);check('installation creates no assignments or acknowledgements',json.loads(rows())==[0,0]);good(rollback,db);good(sql,db)
 first=result(assign());delivery=first['delivery']['id'];acknowledged=result(ack(delivery));check('one assignment and one acknowledgement',json.loads(rows())==[1,1])
 check('exact assignment replay stable after acknowledgement',result(assign())==first);check('exact acknowledgement replay stable',result(ack(delivery))==acknowledged)
 check('assignment recovery stable',result(recover('delivery',o['operation']))==first);check('ack recovery stable',result(recover('acknowledgement',o['ackop'],o['recipient']))==acknowledged)
 for key,value in [('recipient_id',o['actor']),('artifact_sha256','0'*64),('artifact_id',uid()),('job_id',uid())]:
  p=plan();p[key]=value;bad('changed assignment replay '+key,claims+assign(p),'PT409')
 bad('different UUID does not duplicate assignment',claims+assign(operation=uid()),'PT409');bad('different UUID does not duplicate acknowledgement',claims+ack(delivery,uid()),'PT409')
 p=plan();p['sender_id']=o['recipient'];bad('other actor cannot adopt assignment operation',claims+assign(p,actor=o['recipient']),'PT409');bad('other actor cannot recover sender operation',claims+recover('delivery',o['operation'],o['recipient']),'P0002')
 bad('sender cannot acknowledge on recipient behalf',claims+ack(delivery,uid(),o['actor']),'42501');bad('sender cannot recover recipient acknowledgement',claims+recover('acknowledgement',o['ackop']),'P0002')
 bad('cross-kind assignment UUID cannot acknowledge',claims+ack(delivery,o['operation']),'PT409');bad('cross-kind acknowledgement UUID cannot assign',claims+assign(operation=o['ackop']),'PT409')
 bad('wrong recovery kind never adopts other receipt',claims+recover('acknowledgement',o['operation']),'P0002');bad('unknown operation missing',claims+recover('delivery',uid()),'P0002')
 bad('invalid recovery type refused',claims+recover('download',o['operation']),'22023')
 for action in [assign(),ack(delivery),recover('delivery',o['operation'])]:
  bad('missing service claim denied '+action[:40],action,'42501')
  for role in ['anon','authenticated']:bad(role+' cannot call '+action[:40],f'SET ROLE {role};'+action,'42501')
 bad('tracker denied',claims+recover('delivery',o['operation'],o['tracker']),'42501')
 for table in ['operation_report_deliveries','operation_report_delivery_acknowledgements']:bad('service direct read closed '+table,claims+'SELECT * FROM '+table,'42501')
 bad('service helper closed',claims+'SELECT operation_report_delivery_private.delivery_receipt(null)','42501')
 bad('repeatable read recovery refused',claims+'BEGIN ISOLATION LEVEL REPEATABLE READ;'+recover('delivery',o['operation']),'40001')
 p=plan(o['actor']);p['artifact_sha256']='0'*64;bad('reviewed digest mismatch rolls back',claims+assign(p,uid()),'PT409')
 p=plan(o['actor']);p['artifact_id']=uid();bad('unknown artifact rolls back',claims+assign(p,uid()),'P0002')
 p=plan(o['foreign']);bad('foreign recipient refused',claims+assign(p,uid()),'42501')
 p=plan(o['actor']);p['email']='someone@example.test';bad('external destination field refused',claims+assign(p,uid()),'22023')
 p=plan(o['actor']);p['channel']='email';bad('external channel refused',claims+assign(p,uid()),'22023')
 good(f"UPDATE memberships SET revoked_at=clock_timestamp() WHERE user_id='{o['recipient']}'",db)
 check('sender replay survives recipient revocation without new assignment',result(assign())==first)
 bad('revoked recipient cannot recover own ack',claims+recover('acknowledgement',o['ackop'],o['recipient']),'42501');good('UPDATE memberships SET revoked_at=null',db)
 good('UPDATE storage.buckets SET public=true',db);check('old receipt survives bucket eligibility change',result(assign())==first);bad('new assignment still requires private bucket',claims+assign(plan(o['actor']),uid()),'42501');good('UPDATE storage.buckets SET public=false',db)
 good("UPDATE operation_automation_executions SET state='reserved'",db);check('old recovery does not infer current artifact availability',result(recover('delivery',o['operation']))==first);bad('new assignment rejects unfinished execution',claims+assign(plan(o['actor']),uid()),'PT409');good("UPDATE operation_automation_executions SET state='succeeded'",db)
 good(f"UPDATE memberships SET revoked_at=clock_timestamp() WHERE user_id='{o['actor']}'",db);bad('revoked sender cannot recover',claims+recover('delivery',o['operation']),'42501');good('UPDATE memberships SET revoked_at=null',db)
 good(f"UPDATE organizations SET suspended=true WHERE id='{o['org']}'",db);bad('suspended org cannot replay',claims+assign(),'42501');good('UPDATE organizations SET suspended=false',db)
 check('all failed commands left exactly original rows',json.loads(rows())==[1,1])
 op=uid();p=plan(o['actor']);rs=race('concurrent same assignment operation returns same receipt',assign(p,op),assign(p,op),2);check('parallel assignment receipts identical',json.loads(rs[0].stdout)==json.loads(rs[1].stdout));own=json.loads(rs[0].stdout);own_delivery=own['delivery']['id']
 ao=uid();rs=race('concurrent same acknowledgement operation returns same receipt',ack(own_delivery,ao,o['actor']),ack(own_delivery,ao,o['actor']),2);check('parallel acknowledgement receipts identical',json.loads(rs[0].stdout)==json.loads(rs[1].stdout))
 bad('concurrent-created assignment cannot be resent under new UUID',claims+assign(p,uid()),'PT409')
 third=uid();good(f"INSERT INTO auth.users VALUES('{third}');INSERT INTO org_members VALUES('{o['org']}','{third}',true,'admin');INSERT INTO memberships VALUES('{o['org']}','{third}',null,'admin');",db)
 p=plan(third);rs=race('two UUIDs same recipient create one assignment only',assign(p,uid()),assign(p,uid()),1)
 third_receipt=json.loads(next(r.stdout for r in rs if r.returncode==0));third_delivery=third_receipt['delivery']['id'];third_ackop=uid()
 good(f"UPDATE memberships SET revoked_at=clock_timestamp() WHERE user_id='{o['actor']}'",db)
 third_ack=result(ack(third_delivery,third_ackop,third));check('current recipient can acknowledge historical assignment after sender revocation',third_ack['delivery']['sender_id']==o['actor'] and third_ack['actor_id']==third)
 good('UPDATE memberships SET revoked_at=null',db)
 check('all successful RPCs create exactly three assignments and three acknowledgements',json.loads(rows())==[3,3])
 bad('empty plan rejected without fallback',claims+assign({},uid()),'22023')
 check('artifact and execution fixtures unchanged',good(source_hash_sql,db)==source_before)
 before=rows();good(rollback,db);check('rollback preserves both histories',rows()==before);good(sql,db);check('reapply recovers original assignment',result(recover('delivery',o['operation']))==first);check('reapply recovers original acknowledgement',result(recover('acknowledgement',o['ackop'],o['recipient']))==acknowledged)
 check('all helpers remain private invoker',good("SELECT bool_and(NOT p.prosecdef AND 'search_path=\"\"'=ANY(p.proconfig) AND NOT has_function_privilege('service_role',p.oid,'EXECUTE')) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='operation_report_delivery_private'",db)=='t')
 check('three RPC service-only fixed search path',good("SELECT count(*)=3 AND bool_and(p.prosecdef AND 'search_path=\"\"'=ANY(p.proconfig) AND has_function_privilege('service_role',p.oid,'EXECUTE') AND NOT has_function_privilege('anon',p.oid,'EXECUTE') AND NOT has_function_privilege('authenticated',p.oid,'EXECUTE')) FROM pg_proc p WHERE p.proname IN ('assign_internal_report_delivery','acknowledge_internal_report_delivery','recover_internal_report_delivery')",db)=='t')
 fixture={'org':o['org'],'sender':o['actor'],'recipient':o['recipient'],'operation':o['operation'],'ack_operation':o['ackop'],'plan':plan(),'ack_plan':ack_plan(delivery),'receipt':first,'ack_receipt':acknowledged}
 (repo/'../../outputs/GEOFIELD_AUTOMATION_STAGE7NB_NATIVE_FIXTURE.json').resolve().write_text(json.dumps(fixture,indent=2),encoding='utf8')
 print(json.dumps({'engine':'native PostgreSQL17.12 Windows','scope':'Actual authorization/7N-A/7N-B migrations; synthetic minimal artifact/execution/storage interfaces, no real file lifecycle, HTTP or remote sends','checks':checks},indent=2))
finally:
 assert re.fullmatch(r'delivery7nb_native_[a-f0-9]{10}',db)
 if created:good('DROP DATABASE '+db+' WITH (FORCE)','postgres')
