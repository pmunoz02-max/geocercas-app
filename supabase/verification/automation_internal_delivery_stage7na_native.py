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
claims="SET request.jwt.claims='{\"role\":\"service_role\"}';"
o={k:uid() for k in ['org','other','actor','recipient','tracker','foreign','job','artifact','operation','delivery']}
def delivery(p=None):
 data={'org_id':lit(o['org']),'operation_id':lit(uid()),'job_id':lit(o['job']),'artifact_id':lit(o['artifact']),'sender_id':lit(o['actor']),'recipient_id':lit(o['recipient']),**(p or {})}
 return 'INSERT INTO operation_report_deliveries('+','.join(data)+') VALUES('+','.join(data.values())+') RETURNING id;'
def ack(p=None):
 data={'org_id':lit(o['org']),'operation_id':lit(uid()),'delivery_id':lit(o['delivery']),'recipient_id':lit(o['recipient']),**(p or {})}
 return 'INSERT INTO operation_report_delivery_acknowledgements('+','.join(data)+') VALUES('+','.join(data.values())+') RETURNING id;'
def race(name,a,b):
 with concurrent.futures.ThreadPoolExecutor(2) as pool:rs=list(pool.map(lambda s:run(claims+s,db),[a,b]))
 check(name,sum(r.returncode==0 for r in rs)==1 and all(r.returncode==0 or '23505' in r.stderr for r in rs))
db='delivery7na_native_'+uuid.uuid4().hex[:10];created=False
sql=(repo/'supabase/migrations/20261213161513_automation_internal_delivery_stage7na_preview.sql').read_text(encoding='utf8');rollback=(repo/'supabase/verification/automation_internal_delivery_stage7na_rollback.sql').read_text(encoding='utf8')
try:
 assert Path(good('SHOW data_directory','postgres')).resolve()==(root/'data').resolve()
 assert good("SELECT host(inet_server_addr())='127.0.0.1' AND inet_server_port()=5432",'postgres')=='t'
 good('CREATE DATABASE '+db,'postgres');created=True
 good(f"""CREATE SCHEMA auth;CREATE TABLE auth.users(id uuid PRIMARY KEY);CREATE TABLE organizations(id uuid PRIMARY KEY,active boolean DEFAULT true,suspended boolean DEFAULT false);CREATE TABLE org_members(org_id uuid,user_id uuid,is_active boolean,role text,UNIQUE(org_id,user_id));CREATE TABLE memberships(org_id uuid,user_id uuid,revoked_at timestamptz,role text);CREATE TABLE work_orders(id uuid PRIMARY KEY,org_id uuid);CREATE SCHEMA storage;CREATE TABLE storage.buckets(id text PRIMARY KEY,public boolean);CREATE TABLE operation_automation_executions(org_id uuid,job_id uuid,state text,PRIMARY KEY(org_id,job_id));CREATE TABLE operation_automation_artifacts(id uuid PRIMARY KEY,org_id uuid,job_id uuid,format text,byte_size integer,sha256 text,source_sha256 text,verified_at timestamptz,UNIQUE(org_id,job_id));
 INSERT INTO organizations(id) VALUES('{o['org']}'),('{o['other']}');INSERT INTO auth.users VALUES('{o['actor']}'),('{o['recipient']}'),('{o['tracker']}'),('{o['foreign']}');INSERT INTO org_members VALUES('{o['org']}','{o['actor']}',true,'owner'),('{o['org']}','{o['recipient']}',true,'admin'),('{o['org']}','{o['tracker']}',true,'tracker'),('{o['other']}','{o['foreign']}',true,'admin');INSERT INTO memberships VALUES('{o['org']}','{o['actor']}',null,'owner'),('{o['org']}','{o['recipient']}',null,'admin'),('{o['org']}','{o['tracker']}',null,'tracker'),('{o['other']}','{o['foreign']}',null,'admin');INSERT INTO storage.buckets VALUES('automation-artifacts-preview',false);INSERT INTO operation_automation_executions VALUES('{o['org']}','{o['job']}','succeeded');INSERT INTO operation_automation_artifacts VALUES('{o['artifact']}','{o['org']}','{o['job']}','xlsx',1234,repeat('a',64),repeat('b',64),clock_timestamp());""",db)
 for file in ['20261213001000_productivity_shared_templates_stage6ia_preview.sql','20261213001059_productivity_shared_templates_api_stage6ib_preview.sql']:
  good((repo/'supabase/migrations'/file).read_text(encoding='utf8'),db)
 fingerprint="SELECT md5((SELECT jsonb_agg(t ORDER BY id)::text FROM operation_automation_artifacts t)||(SELECT jsonb_agg(t ORDER BY org_id,job_id)::text FROM operation_automation_executions t))"
 before=good(fingerprint,db);good(sql,db)
 check('closed foundation starts empty',good('SELECT (SELECT count(*) FROM operation_report_deliveries)+(SELECT count(*) FROM operation_report_delivery_acknowledgements)',db)=='0')
 good(rollback,db);good(sql,db);check('empty rollback and reapply preserve artifacts',good(fingerprint,db)==before)
 bad('claim required',delivery(),'42501');bad('tracker cannot send',claims+delivery({'sender_id':lit(o['tracker'])}),'42501');bad('tracker cannot receive',claims+delivery({'recipient_id':lit(o['tracker'])}),'42501');bad('foreign recipient rejected',claims+delivery({'recipient_id':lit(o['foreign'])}),'42501')
 bad('wrong artifact identity rejected',claims+delivery({'artifact_id':lit(uid())}),'PT409');bad('other organization cannot take artifact',claims+delivery({'org_id':lit(o['other']),'sender_id':lit(o['foreign']),'recipient_id':lit(o['foreign'])}),'PT409')
 bad('external channel rejected',claims+delivery({'channel':lit('email')}),'22023')
 good("UPDATE storage.buckets SET public=true",db);bad('private bucket required',claims+delivery(),'42501');good('UPDATE storage.buckets SET public=false',db)
 good("UPDATE operation_automation_executions SET state='reserved'",db);bad('unfinished execution not distributable',claims+delivery(),'PT409');good("UPDATE operation_automation_executions SET state='succeeded'",db)
 good(f"UPDATE memberships SET revoked_at=clock_timestamp() WHERE user_id='{o['recipient']}'",db);bad('revoked recipient rejected',claims+delivery(),'42501');good('UPDATE memberships SET revoked_at=null',db)
 good(f"UPDATE org_members SET is_active=false WHERE user_id='{o['actor']}'",db);bad('inactive sender rejected',claims+delivery(),'42501');good('UPDATE org_members SET is_active=true',db)
 bad('repeatable read refused',claims+'BEGIN ISOLATION LEVEL REPEATABLE READ;'+delivery(),'40001')
 good(claims+delivery({'id':lit(o['delivery']),'operation_id':lit(o['operation']),'format':lit('csv'),'sha256':lit('forged'),'byte_size':'1','assigned_at':lit('2000-01-01T00:00:00Z')}),db)
 check('artifact metadata and receipt time derived by server',good("SELECT format='xlsx' AND byte_size=1234 AND sha256=repeat('a',64) AND source_sha256=repeat('b',64) AND assigned_at>=artifact_verified_at AND assigned_at>'2026-01-01' FROM operation_report_deliveries",db)=='t')
 bad('same job recipient cannot receive duplicate assignment',claims+delivery(),'23505');bad('operation ID cannot be silently reused',claims+delivery({'operation_id':lit(o['operation']),'recipient_id':lit(o['actor'])}),'23505')
 bad('sender cannot acknowledge for recipient',claims+ack({'recipient_id':lit(o['actor'])}),'42501');bad('unknown delivery acknowledgement rejected',claims+ack({'delivery_id':lit(uid())}),'P0002');bad('foreign delivery acknowledgement rejected',claims+ack({'org_id':lit(o['other']),'recipient_id':lit(o['foreign'])}),'P0002')
 good(claims+ack({'acknowledged_at':lit('2000-01-01T00:00:00Z')}),db);check('acknowledgement server time follows assignment',good('SELECT a.acknowledged_at>=d.assigned_at FROM operation_report_delivery_acknowledgements a JOIN operation_report_deliveries d ON d.id=a.delivery_id',db)=='t');bad('duplicate acknowledgement rejected',claims+ack(),'23505')
 for table in ['operation_report_deliveries','operation_report_delivery_acknowledgements']:
  for verb in ['UPDATE','DELETE','TRUNCATE']:
   statement= {'UPDATE':f"UPDATE {table} SET operation_id=gen_random_uuid()",'DELETE':f'DELETE FROM {table}','TRUNCATE':('TRUNCATE operation_report_deliveries,operation_report_delivery_acknowledgements' if table=='operation_report_deliveries' else f'TRUNCATE {table}')}[verb]
   bad(table+' immutable '+verb,claims+statement,'55000')
  for role in ['anon','authenticated','service_role']:
   bad(role+' cannot read '+table,f'SET ROLE {role};SELECT * FROM '+table,'42501')
   check(role+' has no direct table privilege '+table,good(f"SELECT NOT (has_table_privilege('{role}','{table}','SELECT') OR has_table_privilege('{role}','{table}','INSERT') OR has_table_privilege('{role}','{table}','UPDATE') OR has_table_privilege('{role}','{table}','DELETE') OR has_table_privilege('{role}','{table}','TRUNCATE'))",db)=='t')
 bad('service helper closed',"SET ROLE service_role;SELECT operation_report_delivery_private.prepare_delivery()",'42501')
 check('RLS no policies both tables',good("SELECT bool_and(relrowsecurity AND NOT EXISTS(SELECT 1 FROM pg_policy WHERE polrelid=c.oid)) FROM pg_class c WHERE oid IN ('operation_report_deliveries'::regclass,'operation_report_delivery_acknowledgements'::regclass)",db)=='t')
 check('helpers invoker fixed search path',good("SELECT bool_and(NOT p.prosecdef AND 'search_path=\"\"'=ANY(p.proconfig)) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='operation_report_delivery_private'",db)=='t')
 bad('nonempty rollback refuses history removal',rollback,'P0001')
 # Organization lock and unique constraint jointly serialize duplicate assignments/acks.
 race('concurrent assignment exactly one row',delivery({'recipient_id':lit(o['actor'])}),delivery({'recipient_id':lit(o['actor'])}))
 second=good(f"SELECT id FROM operation_report_deliveries WHERE recipient_id='{o['actor']}'",db)
 race('concurrent acknowledgement exactly one row',ack({'delivery_id':lit(second),'recipient_id':lit(o['actor'])}),ack({'delivery_id':lit(second),'recipient_id':lit(o['actor'])}))
 check('artifact and execution fixtures unchanged',good(fingerprint,db)==before)
 check('both commands retain two immutable rows only',good('SELECT (SELECT count(*) FROM operation_report_deliveries)=2 AND (SELECT count(*) FROM operation_report_delivery_acknowledgements)=2',db)=='t')
 print(json.dumps({'engine':'native PostgreSQL17.12 Windows','scope':'New foundation and actual 6I authorization migrations; artifact/execution/storage interfaces are minimal synthetic fixtures, not a real 7D file lifecycle or remote transmission','checks':checks},indent=2))
finally:
 assert re.fullmatch(r'delivery7na_native_[a-f0-9]{10}',db)
 if created:good('DROP DATABASE '+db+' WITH (FORCE)','postgres')
