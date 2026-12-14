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
db='csv7oc_native_'+uuid.uuid4().hex[:10];created=False
sql=next((repo/'supabase/migrations').glob('*operations_csv_reference_validation_stage7ob_preview.sql')).read_text(encoding='utf8');rollback=(repo/'supabase/verification/operations_csv_reference_stage7ob_rollback.sql').read_text(encoding='utf8')
try:
 assert Path(good('SHOW data_directory','postgres')).resolve()==(root/'data').resolve()
 assert good("SELECT host(inet_server_addr())='127.0.0.1' AND inet_server_port()=5432",'postgres')=='t'
 good('CREATE DATABASE '+db,'postgres');created=True
 good(f"""CREATE SCHEMA auth;CREATE TABLE auth.users(id uuid PRIMARY KEY);CREATE TABLE organizations(id uuid PRIMARY KEY,active boolean DEFAULT true,suspended boolean DEFAULT false);CREATE TABLE org_members(org_id uuid,user_id uuid,is_active boolean,role text,UNIQUE(org_id,user_id));CREATE TABLE memberships(org_id uuid,user_id uuid,revoked_at timestamptz,role text);CREATE TABLE work_orders(id uuid PRIMARY KEY,org_id uuid);CREATE SCHEMA storage;CREATE TABLE storage.buckets(id text PRIMARY KEY,public boolean);CREATE TABLE operation_automation_executions(org_id uuid,job_id uuid,state text,PRIMARY KEY(org_id,job_id));CREATE TABLE operation_automation_artifacts(id uuid PRIMARY KEY,org_id uuid,job_id uuid,format text,byte_size integer,sha256 text,source_sha256 text,verified_at timestamptz,UNIQUE(org_id,job_id));
 INSERT INTO organizations(id) VALUES('{o['org']}'),('{o['other']}');INSERT INTO auth.users VALUES('{o['actor']}'),('{o['recipient']}'),('{o['tracker']}'),('{o['foreign']}');INSERT INTO org_members VALUES('{o['org']}','{o['actor']}',true,'owner'),('{o['org']}','{o['recipient']}',true,'admin'),('{o['org']}','{o['tracker']}',true,'tracker'),('{o['other']}','{o['foreign']}',true,'admin');INSERT INTO memberships VALUES('{o['org']}','{o['actor']}',null,'owner'),('{o['org']}','{o['recipient']}',null,'admin'),('{o['org']}','{o['tracker']}',null,'tracker'),('{o['other']}','{o['foreign']}',null,'admin');INSERT INTO storage.buckets VALUES('automation-artifacts-preview',false);INSERT INTO operation_automation_executions VALUES('{o['org']}','{o['job']}','succeeded');INSERT INTO operation_automation_artifacts VALUES('{o['artifact']}','{o['org']}','{o['job']}','xlsx',1234,repeat('a',64),repeat('b',64),clock_timestamp());""",db)
 for file in ['20261213001000_productivity_shared_templates_stage6ia_preview.sql','20261213001059_productivity_shared_templates_api_stage6ib_preview.sql']:
  good((repo/'supabase/migrations'/file).read_text(encoding='utf8'),db)


 unit,order,foreign_order,foreign_unit=uid(),uid(),uid(),uid()
 good(f"CREATE TABLE operation_units(id uuid PRIMARY KEY,org_id uuid,decimal_places smallint,active boolean);CREATE TABLE org_operations_settings(org_id uuid PRIMARY KEY,enabled boolean);ALTER TABLE work_orders ADD COLUMN unit_id uuid,ADD COLUMN version bigint,ADD COLUMN status text;INSERT INTO org_operations_settings VALUES('{o['org']}',true);INSERT INTO operation_units VALUES('{unit}','{o['org']}',2,true),('{foreign_unit}','{o['other']}',0,true);INSERT INTO work_orders VALUES('{order}','{o['org']}','{unit}',1,'in_progress'),('{foreign_order}','{o['other']}','{foreign_unit}',1,'ready');",db)
 good(sql,db)
 good("CREATE SCHEMA extensions;CREATE EXTENSION pgcrypto WITH SCHEMA extensions;ALTER TABLE work_orders ADD UNIQUE(org_id,id);ALTER TABLE operation_units ADD UNIQUE(org_id,id);CREATE TABLE work_progress_entries(id uuid PRIMARY KEY,note text);",db)
 new_sql=next((repo/'supabase/migrations').glob('*operations_external_csv_import_stage7oc_preview.sql')).read_text(encoding='utf8');rb=(repo/'supabase/verification/operations_external_import_stage7oc_rollback.sql').read_text(encoding='utf8')
 good(new_sql,db);good(rb,db);good(new_sql,db)
 import copy,time
 operation=uid();plan={'schema_version':1,'destination':'external_declarations','source_code':'native_test','source_sha256':'d'*64,'rows':[{'record':1,'external_id':'NATIVE-1','order_id':order,'unit_id':unit,'quantity':'1.00','captured_at':'2026-12-13T12:00:00.000001Z','note':'Prueba\nlocal','expected_order_version':'1','expected_unit_decimals':2}]}
 def write(p=None,op=None,actor=None,org=None):return f"SELECT import_operation_external_csv('{org or o['org']}','{actor or o['actor']}','{op or operation}',{js(p or plan)});"
 def read(mode='operation',ident=None,actor=None,org=None,at=None,bid=None):return 'SELECT read_operation_csv_imports('+','.join([lit(org or o['org']),lit(actor or o['actor']),lit(mode),lit(ident or operation) if mode!='list' else 'NULL',lit(at) if at else 'NULL',lit(bid) if bid else 'NULL'])+');'
 def counts():return good("SELECT jsonb_build_array((SELECT count(*) FROM operation_csv_import_batches),(SELECT count(*) FROM operation_external_declarations))",db)
 fingerprint="SELECT md5((SELECT jsonb_agg(t ORDER BY id)::text FROM work_orders t)||(SELECT jsonb_agg(t ORDER BY id)::text FROM operation_units t)||coalesce((SELECT jsonb_agg(t ORDER BY id)::text FROM work_progress_entries t),'[]'))";before=good(fingerprint,db)
 first=result(write());check('one batch and declared record',json.loads(counts())==[1,1]);check('receipt destination and exact text',first['batch']['destination']=='external_declarations' and first['rows'][0]['quantity']=='1.00');check('stable exact replay',result(write())==first);check('own recovery',result(read())==first)
 good(f"UPDATE org_operations_settings SET enabled=false WHERE org_id='{o['org']}';UPDATE work_orders SET status='completed' WHERE id='{order}';",db)
 check('replay before live source/module checks',result(write())==first);check('recovery while disabled',result(read())==first)
 p=copy.deepcopy(plan);p['source_sha256']='e'*64;p['rows'][0]['external_id']='NEW';bad('disabled module new import',claims+write(p,uid()),'42501')
 good(f"UPDATE org_operations_settings SET enabled=true WHERE org_id='{o['org']}';UPDATE work_orders SET status='in_progress' WHERE id='{order}';",db)
 bad('new UUID same file refuses duplication',claims+write(op=uid()),'PT409');p=copy.deepcopy(plan);p['source_sha256']='e'*64;bad('external ID duplicate across files',claims+write(p,uid()),'PT409')
 p=copy.deepcopy(plan);p['rows'][0]['note']='changed';bad('changed replay conflict',claims+write(p),'PT409')
 check('other manager detail permitted',result(read('detail',first['batch']['id'],o['recipient']))['receipt']==first);bad('other manager cannot recover sender operation',claims+read(actor=o['recipient']),'P0002')
 good(f"UPDATE memberships SET revoked_at=clock_timestamp() WHERE org_id='{o['org']}' AND user_id='{o['actor']}';",db);bad('revoked replay denied',claims+write(),'42501');bad('revoked recovery denied',claims+read(),'42501');good(f"UPDATE memberships SET revoked_at=null WHERE org_id='{o['org']}' AND user_id='{o['actor']}';",db)
 for role in ['anon','authenticated']:
  bad(role+' cannot import',f'SET ROLE {role};'+write(),'42501');bad(role+' cannot read',f'SET ROLE {role};'+read(),'42501')
 for table in ['operation_csv_import_batches','operation_external_declarations']:
  bad('service direct table closed '+table,claims+'SELECT * FROM '+table,'42501')
  for action in ['UPDATE '+table+" SET org_id=org_id",'DELETE FROM '+table,('TRUNCATE operation_csv_import_batches,operation_external_declarations' if table=='operation_csv_import_batches' else 'TRUNCATE '+table)]:bad('immutable '+action[:30],action,'55000')
 bad('service helper closed',claims+'SELECT operation_csv_import_private.receipt(null)','42501');bad('tracker import denied',claims+write(actor=o['tracker']),'42501');bad('missing claim denied',write(),'42501');bad('foreign org denied',claims+read(org=o['other']),'42501')
 def fresh(tag):
  p=copy.deepcopy(plan);p['source_sha256']=__import__('hashlib').sha256(tag.encode()).hexdigest();p['rows'][0]['external_id']=tag;return p
 p=fresh('ATOMIC');p['rows'].append(dict(p['rows'][0],record=2,external_id='ATOMIC-2',quantity='1.001'));before_counts=counts();bad('invalid final row rolls back full batch',claims+write(p,uid()),'PT409');check('atomic no records',counts()==before_counts)
 p=fresh('VERSION');good(f"UPDATE work_orders SET version=2 WHERE id='{order}'",db);bad('stale reviewed order version',claims+write(p,uid()),'PT409');good(f"UPDATE work_orders SET version=1 WHERE id='{order}'",db)
 p=fresh('PRECISION');good(f"UPDATE operation_units SET decimal_places=3 WHERE id='{unit}'",db);bad('unit precision snapshot changed',claims+write(p,uid()),'PT409');good(f"UPDATE operation_units SET decimal_places=2 WHERE id='{unit}'",db)
 p=fresh('FOREIGN');p['rows'][0]['order_id']=foreign_order;bad('foreign order cannot save',claims+write(p,uid()),'PT409')
 for field,value in [('destination','work_progress'),('schema_version','1'),('extra',True)]:
  p=fresh('BAD');p[field]=value;bad('invalid plan '+field,claims+write(p,uid()),'22023')
 for field,value in [('quantity','0'),('quantity','1e3'),('captured_at','2026-02-30T00:00:00.000000Z'),('captured_at','2026-12-13T00:00:00Z'),('expected_order_version','0'),('expected_unit_decimals',7),('note','x'*1001)]:
  p=fresh('BADROW');p['rows'][0][field]=value;r=run(claims+write(p,uid()),db);check('invalid row '+field,r.returncode!=0 and ('22' in r.stderr))
 # Two sessions contend for same operation, file and external namespace. Busy locks retry exact original commands.
 def test_concurrency(name,a,b,successes):
  with concurrent.futures.ThreadPoolExecutor(2) as pool:rs=list(pool.map(lambda q:run(claims+q,db),[a,b]))
  for i,r in enumerate(rs):
   if r.returncode and '55P03' in r.stderr:rs[i]=run(claims+[a,b][i],db)
  check(name,sum(r.returncode==0 for r in rs)==successes and all(r.returncode==0 or 'PT409' in r.stderr for r in rs));return rs
 p=fresh('RACE-OP');op=uid();rs=test_concurrency('same operation two successful receipts',write(p,op),write(p,op),2);check('concurrent receipts identical',json.loads(rs[0].stdout)==json.loads(rs[1].stdout))
 p=fresh('RACE-FILE');test_concurrency('same file different UUID only one batch',write(p,uid()),write(p,uid()),1)
 p=fresh('RACE-EXTERNAL');q=copy.deepcopy(p);q['source_sha256']='f'*64;test_concurrency('same external ID different files only one',write(p,uid()),write(q,uid()),1)
 # Cooperative Operations lock held by a separate connection gives a bounded no-effect rejection.
 p=fresh('LOCKED');op=uid()
 with concurrent.futures.ThreadPoolExecutor() as pool:
  hold=pool.submit(run,f"BEGIN;SELECT pg_advisory_xact_lock(hashtextextended('operations:{o['org']}',0));SELECT pg_sleep(0.8);COMMIT;",db);time.sleep(0.2);bad('Operations lock busy creates nothing',claims+write(p,op),'55P03');hold.result()
 bad('busy operation has no receipt',claims+read(ident=op),'P0002');result(write(p,op));check('same command retry after busy lock',result(read(ident=op))['rows'][0]['external_id']=='LOCKED')

 # Non-cooperative source writer is still fenced by row locks and expected precision.
 p=fresh('SOURCE-RACE');op=uid()
 with concurrent.futures.ThreadPoolExecutor() as pool:
  hold=pool.submit(run,f"BEGIN;UPDATE operation_units SET decimal_places=3 WHERE id='{unit}';SELECT pg_sleep(2.8);COMMIT;",db);time.sleep(0.2);bad('source row wait times out without insert',claims+write(p,op),'55P03');hold.result()
 bad('updated source precision fenced after wait',claims+write(p,op),'PT409');bad('source conflict has no receipt',claims+read(ident=op),'P0002');good(f"UPDATE operation_units SET decimal_places=2 WHERE id='{unit}'",db);result(write(p,op));check('exact command can retry once compatible again',result(read(ident=op))['rows'][0]['external_id']=='SOURCE-RACE')
 p=fresh('LIMIT');p['rows']=[dict(p['rows'][0],record=i,external_id='LIMIT-'+str(i)) for i in range(1,501)];check('500 records one atomic batch',len(result(write(p,uid()))['rows'])==500);p['source_sha256']='0'*64;p['rows'].append(dict(p['rows'][0],record=501,external_id='LIMIT-501'));bad('501 rows rejected',claims+write(p,uid()),'22023')
 # History pagination with 26 additional immutable receipts.
 for i in range(26):result(write(fresh('PAGE-'+str(i)),uid()))
 page=result(read('list'));tail=result(read('list',at=page['next_before_at'],bid=page['next_before_id']));check('25 row history bound',len(page['items'])==25 and page['has_more']);check('no history page duplicates',not(set(x['id'] for x in page['items'])&set(x['id'] for x in tail['items'])))
 bad('rollback refuses imported history',rb,'P0001');check('source orders units and operational progress intact',good(fingerprint,db)==before)
 (repo/'../../outputs/GEOFIELD_INTEGRATIONS_STAGE7OC_NATIVE_FIXTURE.json').resolve().write_text(json.dumps({'org':o['org'],'user':o['actor'],'operation':operation,'plan':plan,'receipt':first,'page':page,'tail':tail},indent=2),encoding='utf8')
 print(json.dumps({'passed':len(checks),'checks':checks},indent=2))
finally:
 if created:good('DROP DATABASE '+db,'postgres')
