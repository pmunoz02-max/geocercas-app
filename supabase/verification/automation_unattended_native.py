"""Isolated localhost PostgreSQL test; no remote connection or Storage upload."""
from pathlib import Path
import subprocess,os,sys,uuid,json,concurrent.futures
repo=Path(__file__).resolve().parents[2];root=Path(sys.argv[1]).resolve()
env=os.environ.copy();env['PGPASSWORD']=(root/'local-test.password').read_text().strip();env['PGCONNECT_TIMEOUT']='3'
db='unattended_'+uuid.uuid4().hex[:10];checks=[]
def run(sql,database=db):
 return subprocess.run([str(root/'pgsql/bin/psql.exe'),'-X','-qAt','-h','127.0.0.1','-p','5432','-U','postgres','-d',database,'-v','ON_ERROR_STOP=1','-v','VERBOSITY=verbose'],input="SET timezone='UTC';"+sql,text=True,encoding='utf8',capture_output=True,env=env,timeout=25,creationflags=subprocess.CREATE_NO_WINDOW)
def good(sql,database=db):
 r=run(sql,database)
 if r.returncode:raise RuntimeError(r.stderr)
 return r.stdout.strip()
def check(label,value):
 checks.append({'name':label,'passed':bool(value)})
 if not value:raise AssertionError(label)
def bad(label,sql,code):
 r=run(sql);check(label,r.returncode!=0 and code in r.stderr)
def uid():return str(uuid.uuid4())
def js(v):return "'"+json.dumps(v).replace("'","''")+"'::jsonb"
o,a,w=uid(),uid(),uid()
claims="SET ROLE service_role;SET request.jwt.claims='{\"role\":\"service_role\"}';"
def result(sql):return json.loads(good(claims+sql))
created=False
try:
 check('local cluster only',Path(good('SHOW data_directory','postgres')).resolve()==(root/'data').resolve())
 good('CREATE DATABASE '+db,'postgres');created=True
 good(f"""CREATE SCHEMA auth;CREATE TABLE auth.users(id uuid PRIMARY KEY);
 CREATE TABLE organizations(id uuid PRIMARY KEY,active boolean DEFAULT true,suspended boolean DEFAULT false);
 CREATE TABLE org_members(org_id uuid,user_id uuid,is_active boolean,role text,UNIQUE(org_id,user_id));
 CREATE TABLE memberships(org_id uuid,user_id uuid,revoked_at timestamptz,role text);
 CREATE TABLE work_orders(id uuid PRIMARY KEY,org_id uuid,version bigint,UNIQUE(org_id,id));
 CREATE SCHEMA storage;CREATE TABLE storage.buckets(id text PRIMARY KEY,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
 CREATE TABLE storage.objects(id uuid DEFAULT gen_random_uuid(),bucket_id text,name text);ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
 GRANT USAGE ON SCHEMA public TO service_role,anon,authenticated;
 INSERT INTO organizations(id) VALUES('{o}');INSERT INTO auth.users VALUES('{a}');
 INSERT INTO org_members VALUES('{o}','{a}',true,'owner');INSERT INTO memberships VALUES('{o}','{a}',NULL,'owner');
 INSERT INTO work_orders VALUES('{w}','{o}',1);""")
 for name in ['20261201043056_automation_stage7a_preview.sql','20261201110013_automation_stage7b_preview.sql','20261201112049_automation_stage7c_preview.sql','20261201114019_automation_stage7d_preview.sql','20261201141315_automation_stage7ia_preview.sql','20261201144105_automation_stage7ib_preview.sql','20261219010000_automation_unattended_preview.sql']:
  good((repo/'supabase/migrations'/name).read_text(encoding='utf8'))
 check('installation enables nothing',good('SELECT count(*) FROM operation_automation_unattended.policies')=='0')
 rollback=(repo/'supabase/verification/automation_unattended_rollback.sql').read_text(encoding='utf8');good(rollback);good((repo/'supabase/migrations/20261219010000_automation_unattended_preview.sql').read_text(encoding='utf8'))
 check('empty rollback and reinstall',good("SELECT count(*) FROM operation_automation_unattended.policies")=='0')
 request={'schema_version':1,'format':'csv','group_by':'order','language':'es','time_zone':'America/Guayaquil','from':None,'to':None,'orders':[{'id':w,'version':'1'}]}
 template=result(f"SELECT request_operation_automation('{o}','{a}','{uid()}',{js(request)});")['job']['id']
 # Existing schedule writer enforces mature windows, source versions and own actor.
 command={'action':'create','template_job_id':template,'due_at':'2000-01-01T00:00:00Z','expires_at':'2000-01-01T01:00:00Z'}
 # Build timestamps with database clock, not machine-local formatted dates.
 dates=json.loads(good("SELECT json_build_object('due',to_char(clock_timestamp()+interval '2 minutes','YYYY-MM-DD\"T\"HH24:MI:SS.US\"Z\"'),'expires',to_char(clock_timestamp()+interval '30 minutes','YYYY-MM-DD\"T\"HH24:MI:SS.US\"Z\"'))"))
 command.update(due_at=dates['due'],expires_at=dates['expires'])
 schedule=result(f"SELECT write_operation_automation_schedule('{o}','{a}','{uid()}',{js(command)});")['schedule']['id']
 # Isolated synthetic maturity fixture, not an elapsed-time claim. All production
 # triggers are re-enabled before any dispatch or concurrency test.
 good(f"BEGIN;ALTER TABLE operation_automation_schedules DISABLE TRIGGER USER;UPDATE operation_automation_schedules SET due_at=clock_timestamp()-interval '1 minute' WHERE id='{schedule}';ALTER TABLE operation_automation_schedules ENABLE TRIGGER USER;COMMIT;")
 config={'enabled':False,'expires_at':dates['expires'],'templates':[template],'daily_jobs':1,'daily_bytes':6291456}
 def configure(version,config,op=None):return f"SELECT configure_operation_unattended('{o}','{a}','{op or uid()}','{version}',{js(config)});"
 op=uid();q=configure('0',config,op);first=result(q);check('configuration exact replay',result(q)==first)
 check('disabled claim inert',result(f"SELECT claim_operation_unattended('{o}','{uid()}');")['state']=='disabled')
 config['enabled']=True;result(configure('1',config))
 wake=uid();q=f"SELECT claim_operation_unattended('{o}','{wake}');";first=result(q);r=first['run']
 check('dispatch committed once with durable claim',first['state']=='claimed' and good('SELECT count(*) FROM operation_automation_unattended.runs')=='1')
 check('lost response recovery retains reservation',result(q)==first)
 check('other wake cannot steal live reservation',result(f"SELECT claim_operation_unattended('{o}','{uid()}');")['state']=='busy')
 def step(name,args=None,lease=None):return f"SELECT step_operation_unattended('{o}','{r['id']}','{lease or r['lease_id']}','{name}',{js(args or {})});"
 bad('foreign fence denied',claims+step('gate',lease=uid()),'PT409')
 bad('arbitrary RPC denied',claims+step('drop_everything'),'22023')
 bad('completion without artifact denied',claims+step('complete'),'P0002')
 claimed=result(step('control_operation_automation',{'p_operation':uid(),'p_command':{'action':'claim','worker_id':uid(),'lease_id':None,'fence':None,'failure_code':None}}))
 check('legacy worker reservation uses gated transaction',claimed['execution']['state']=='reserved')
 view=result(f"SELECT read_operation_unattended('{o}','{a}');");check('read status redacts reservation credentials',view['used_jobs']==1 and 'lease_id' not in json.dumps(view) and 'worker_operation' not in json.dumps(view))
 for role in ['anon','authenticated']:
  bad(role+' cannot claim',f"SET ROLE {role};SELECT claim_operation_unattended('{o}','{uid()}');",'42501')
 bad('service cannot edit policy table',claims+'UPDATE operation_automation_unattended.policies SET enabled=true','42501')
 good(f"UPDATE org_members SET is_active=false WHERE org_id='{o}'")
 bad('actor revocation prevents next step',claims+step('gate'),'42501');good(f"UPDATE org_members SET is_active=true WHERE org_id='{o}'")
 good(f"UPDATE operation_automation_unattended.runs SET lease_until=clock_timestamp()-interval '1 second' WHERE id='{r['id']}'")
 with concurrent.futures.ThreadPoolExecutor(2) as pool:
  answers=list(pool.map(lambda _:result(f"SELECT claim_operation_unattended('{o}','{uid()}');"),range(2)))
 check('competing recovery has one winner',sorted(x['state'] for x in answers)==['busy','claimed'])
 recovered=next(x for x in answers if x['state']=='claimed')['run'];check('recovery stable job and new fence',recovered['job_id']==r['job_id'] and recovered['lease_id']!=r['lease_id'] and recovered['attempts']==2)
 view=result(f"SELECT read_operation_unattended('{o}','{a}');");check('recovery consumes bytes without double counting jobs',view['used_jobs']==1 and view['reserved_bytes']==4194304)
 bad('old fence rejected after recovery',claims+step('gate'),'PT409')
 good(f"UPDATE operation_automation_unattended.runs SET lease_until=clock_timestamp()-interval '1 second',attempts=3 WHERE id='{r['id']}'")
 check('exhausted recovery becomes attention and budget remains spent',result(f"SELECT claim_operation_unattended('{o}','{uid()}');")['state']=='budget' and good("SELECT status FROM operation_automation_unattended.runs")=='attention')
 check('single schedule dispatched exactly once',good(f"SELECT count(*) FROM operation_automation_jobs WHERE operation_id='{schedule}'")=='1')
 config['enabled']=False;result(configure('2',config));bad('emergency stop denies old reservation',claims+step('gate'),'42501')
 # A stale source is a definitive rejection, not an endless repeat of the same candidate.
 next_schedule=result(f"SELECT write_operation_automation_schedule('{o}','{a}','{uid()}',{js(command)});")['schedule']['id']
 good(f"BEGIN;ALTER TABLE operation_automation_schedules DISABLE TRIGGER USER;UPDATE operation_automation_schedules SET due_at=clock_timestamp()-interval '1 minute' WHERE id='{next_schedule}';ALTER TABLE operation_automation_schedules ENABLE TRIGGER USER;UPDATE work_orders SET version=2 WHERE id='{w}';COMMIT;")
 config.update(enabled=True,daily_jobs=3);result(configure('3',config))
 rejected=result(f"SELECT claim_operation_unattended('{o}','{uid()}');")
 check('stale source retained as attention without a new job',rejected['state']=='attention' and rejected['run']['job_id'] is None)
 config['daily_bytes']=8388608;result(configure('4',config))
 check('rejected source not selected again with available budget',result(f"SELECT claim_operation_unattended('{o}','{uid()}');")['state']=='empty')
 bad('audit cannot be deleted',"DELETE FROM operation_automation_unattended.events",'42501')
 bad('rollback refuses retained history',rollback,'55000')
 print(json.dumps({'passed':len(checks),'checks':checks,'limits':'Real PostgreSQL; existing 7A-D/7I writers. No actual Storage transfer or remote deployment.'}))
finally:
 if created:good('DROP DATABASE '+db,'postgres')
