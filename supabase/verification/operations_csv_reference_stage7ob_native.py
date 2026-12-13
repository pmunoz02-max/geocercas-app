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
db='csv7ob_native_'+uuid.uuid4().hex[:10];created=False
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
 body={'org_id':o['org'],'source_sha256':'c'*64,'rows':[{'record':1,'order_id':order,'unit_id':unit,'quantity':'1.230000'}]}
 def validate(b=None,actor=None):
  b=b or body
  return f"SELECT validate_operation_csv_references('{b['org_id']}','{actor or o['actor']}','{b['source_sha256']}',{js(b['rows'])});"
 source_hash="SELECT md5((SELECT jsonb_agg(t ORDER BY id)::text FROM work_orders t)||(SELECT jsonb_agg(t ORDER BY id)::text FROM operation_units t))";before=good(source_hash,db)
 v=result(validate());check('positive with insignificant trailing decimals',v['valid']==1 and v['imported'] is False)
 body['rows'][0]['quantity']='1.234';check('precision rejects meaningful decimals',result(validate())['rows'][0]['errors']==['unit_precision']);body['rows'][0]['quantity']='1'
 good(f"UPDATE work_orders SET status='completed' WHERE id='{order}';UPDATE operation_units SET active=false WHERE id='{unit}';",db);check('closed order and inactive unit',result(validate())['rows'][0]['errors']==['order_not_open','unit_inactive'])
 good(f"UPDATE work_orders SET status='in_progress' WHERE id='{order}';UPDATE operation_units SET active=true WHERE id='{unit}';",db)
 import copy
 b=copy.deepcopy(body);b['rows'][0].update(order_id=foreign_order,unit_id=foreign_unit);check('foreign references hidden exactly like absent',result(validate(b))['rows'][0]['errors']==['order_unavailable','unit_unavailable'])
 otherunit=uid();good(f"INSERT INTO operation_units VALUES('{otherunit}','{o['org']}',0,true)",db);b=copy.deepcopy(body);b['rows'][0]['unit_id']=otherunit;check('unit mismatch',result(validate(b))['rows'][0]['errors']==['unit_mismatch'])
 b=copy.deepcopy(body);b['rows']=[dict(body['rows'][0],record=i) for i in range(1,501)];check('500 complete rows',len(result(validate(b))['rows'])==500);b['rows'].append(dict(body['rows'][0],record=501));bad('501 rejected',claims+validate(b),'22023')
 for role in ['anon','authenticated']:bad(role+' execute denied',f'SET ROLE {role};'+validate(),'42501')
 bad('service claim missing',validate(),'42501');bad('tracker denied',claims+validate(actor=o['tracker']),'42501')
 for key,value in [('record','1'),('quantity',1),('quantity','0'),('quantity','1e3'),('quantity','01'),('quantity','1.0000001'),('unit_id',uid().upper()),('extra',True)]:
  b=copy.deepcopy(body);b['rows'][0][key]=value;bad('malformed '+key+str(value),claims+validate(b),'22023')
 good(f"UPDATE org_operations_settings SET enabled=false WHERE org_id='{o['org']}'",db);bad('module disabled',claims+validate(),'42501');good(f"UPDATE org_operations_settings SET enabled=true WHERE org_id='{o['org']}'",db)
 good(f"UPDATE memberships SET revoked_at=clock_timestamp() WHERE org_id='{o['org']}' AND user_id='{o['actor']}'",db);bad('revoked actor',claims+validate(),'42501');good(f"UPDATE memberships SET revoked_at=null WHERE org_id='{o['org']}' AND user_id='{o['actor']}'",db)
 # Source changes in this harness were intentional fixtures; validation never writes.
 stable=good(source_hash,db);result(validate());check('source fingerprints stable across validation',good(source_hash,db)==stable);good(rollback,db);check('rollback retains sources',good(source_hash,db)==stable);good(sql,db);check('reapply retains sources',good(source_hash,db)==stable)
 response=result(validate());(repo/'../../outputs/GEOFIELD_INTEGRATIONS_STAGE7OB_NATIVE_FIXTURE.json').resolve().write_text(json.dumps({'body':body,'actor':o['actor'],'result':response},indent=2),encoding='utf8')
 print(json.dumps({'passed':len(checks),'checks':checks},indent=2))
finally:
 if created:good('DROP DATABASE '+db,'postgres')
