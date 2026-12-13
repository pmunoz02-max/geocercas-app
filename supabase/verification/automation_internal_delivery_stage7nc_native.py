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
db='delivery7nc_native_'+uuid.uuid4().hex[:10];created=False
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

 readsql=(repo/'supabase/migrations/20261213203505_automation_internal_delivery_read_stage7nc_preview.sql').read_text(encoding='utf8');rb=(repo/'supabase/verification/automation_internal_delivery_stage7nc_rollback.sql').read_text(encoding='utf8');good(readsql,db)
 def listing(mode='inbox',actor=None,before=None,ident=None):
  at,bid=before or (None,None)
  return 'SELECT read_internal_report_deliveries('+','.join([lit(o['org']),lit(actor or o['recipient']),lit(mode),lit(ident) if ident else 'NULL',lit(at) if at else 'NULL',lit(bid) if bid else 'NULL'])+');'
 def recipients(actor=None,after=None):return f"SELECT read_internal_report_recipients('{o['org']}','{actor or o['actor']}',{lit(after) if after else 'NULL'});"
 check('empty inbox',result(listing())['items']==[])
 first=result(assign());delivery=first['delivery']['id'];acknowledged=result(ack(delivery))
 check('inbox includes declared ack',result(listing())['items'][0]['acknowledgement']==acknowledged['acknowledgement'])
 check('sent participant',result(listing('sent',o['actor']))['items'][0]['delivery']==first['delivery'])
 check('sender inbox empty',result(listing('inbox',o['actor']))['items']==[])
 check('recipient detail',result(listing('detail',ident=delivery))['items'][0]['delivery']==first['delivery'])
 check('sender detail',len(result(listing('detail',o['actor'],ident=delivery))['items'])==1)
 check('eligible recipients only',set(x['user_id'] for x in result(recipients())['items'])=={o['actor'],o['recipient']})
 for role in ['anon','authenticated']:
  for sqlread in [listing(),recipients()]:bad(role+' read denied',f'SET ROLE {role};'+sqlread,'42501')
 for sqlread in [listing(actor=o['tracker']),recipients(o['tracker'])]:bad('tracker denied',claims+sqlread,'42501')
 for sqlread in [listing('detail',o['foreign'],ident=delivery),recipients(o['foreign'])]:bad('foreign org denied',claims+sqlread,'42501')
 # Add unrelated current manager, never a delivery participant.
 third=uid();good(f"INSERT INTO org_members VALUES('{o['org']}','{third}',true,'admin');INSERT INTO memberships VALUES('{o['org']}','{third}',null,'admin');",db)
 check('unrelated manager empty',result(listing(actor=third))['items']==[]);bad('unrelated manager detail hidden',claims+listing('detail',third,ident=delivery),'P0002')
 bad('cursor pair required',claims+listing(before=('2026-12-13T12:00:00.000000Z',None)),'22023')
 bad('detail cursor refused',claims+listing('detail',ident=delivery,before=('2026-12-13T12:00:00.000000Z',delivery)),'22023')
 # Distinct completed jobs test real keyset pagination without mutating immutable assignments.
 for i in range(27):
  job,artifact=uid(),uid();good(f"INSERT INTO operation_automation_executions VALUES('{o['org']}','{job}','succeeded');INSERT INTO operation_automation_artifacts VALUES('{artifact}','{o['org']}','{job}','csv',42,repeat('a',64),repeat('b',64),clock_timestamp());",db)
  p=plan();p.update(job_id=job,artifact_id=artifact);result(assign(p,uid()))
 page=result(listing());check('25 row bound',len(page['items'])==25 and page['has_more']);tail=result(listing(before=(page['next_before_at'],page['next_before_id'])));check('remaining page',len(tail['items'])==3 and not tail['has_more']);check('no page overlap',not(set(x['delivery']['id'] for x in page['items'])&set(x['delivery']['id'] for x in tail['items'])))
 check('descending order',[(x['delivery']['assigned_at'],x['delivery']['id']) for x in page['items']]==sorted([(x['delivery']['assigned_at'],x['delivery']['id']) for x in page['items']],reverse=True))
 good(f"UPDATE memberships SET revoked_at=clock_timestamp() WHERE org_id='{o['org']}' AND user_id='{o['recipient']}';",db);bad('revoked reader denied',claims+listing(),'42501');check('revoked recipient omitted',o['recipient'] not in [x['user_id'] for x in result(recipients())['items']])
 check('sender still sees immutable assignment',len(result(listing('sent',o['actor']))['items'])==25)
 before=rows();good(rb,db);check('rollback keeps rows',rows()==before);good(readsql,db);check('reapply keeps rows',rows()==before)
 fixture={'org':o['org'],'sender':o['actor'],'recipient':o['recipient'],'operation':o['operation'],'ack_operation':o['ackop'],'plan':plan(),'ack_plan':ack_plan(delivery),'receipt':first,'ack_receipt':acknowledged,'page':page,'tail':tail}
 (repo/'../../outputs/GEOFIELD_AUTOMATION_STAGE7NC_NATIVE_FIXTURE.json').resolve().write_text(json.dumps(fixture,indent=2),encoding='utf8')
 print(json.dumps({'passed':len(checks),'checks':checks},indent=2))
finally:
 if created:good('DROP DATABASE '+db,'postgres')
