from pathlib import Path
import subprocess,os,uuid,json,re,concurrent.futures,time,sys
repo=Path(__file__).resolve().parents[2];root=Path(sys.argv[1]).resolve();port='5432';checks=[]
env=os.environ.copy();env['PGPASSWORD']=(root/'local-test.password').read_text().strip();env['PGCONNECT_TIMEOUT']='3';env['PGCLIENTENCODING']='UTF8'
def run(sql,db):return subprocess.run([str(root/'pgsql/bin/psql.exe'),'-X','-qAt','-h','127.0.0.1','-p',port,'-U','postgres','-d',db,'-v','ON_ERROR_STOP=1','-v','VERBOSITY=verbose'],input="SET timezone='UTC';"+sql,env=env,text=True,encoding='utf8',capture_output=True,timeout=15,creationflags=subprocess.CREATE_NO_WINDOW)
def good(sql,db):
 r=run(sql,db)
 if r.returncode:raise RuntimeError(r.stderr)
 return r.stdout.strip()
def check(name,v):
 checks.append({'name':name,'passed':bool(v)})
 if not v:raise AssertionError(name)
def bad(name,sql,code):
 r=run(sql,db);check(name,r.returncode!=0 and code in r.stderr)
def literal(v):return "'"+str(v).replace("'","''")+"'"
def claims():return "SET ROLE service_role;SET request.jwt.claims='{"+'"role":"service_role"' +"}';"
o={k:str(uuid.uuid4()) for k in ['org','other','actor','admin','tracker','order','foreign','template','operation']}
definition={'schema_version':1,'kind':'summary','query':{'order_ids':[o['order']],'group_by':'crew','period':None},'output':{'format':'xlsx','language':'es','time_zone':'America/Guayaquil'}}
def command(action='create',template=None,expected='0',name='Shared native',definition_value=None):
 c={'action':action,'template_id':template or o['template'],'expected_version':expected,'reason':'Synthetic native test'}
 if action!='retire':c.update(name=name,definition=definition_value or definition)
 return c
def save(c=None,operation=None,actor=None,org=None):return f"SELECT save_productivity_shared_template('{org or o['org']}','{actor or o['actor']}','{operation or o['operation']}',{literal(json.dumps(c or command()))}::jsonb);"
def read(mode='list',id=None,after=None,before=None,actor=None):return f"SELECT read_productivity_shared_templates('{o['org']}','{actor or o['actor']}',{literal(mode)},{literal(id)+'::uuid' if id else 'null'},{literal(after)+'::uuid' if after else 'null'},{literal(before)+'::bigint' if before else 'null'});"
def result(sql):return json.loads(good(claims()+sql,db))
def race(name,a,b,successes=1,error='PT409'):
 with concurrent.futures.ThreadPoolExecutor(2) as pool:
  one=pool.submit(run,claims()+a,db);two=pool.submit(run,claims()+b,db);rs=[one.result(),two.result()]
 check(name,sum(r.returncode==0 for r in rs)==successes and all(r.returncode==0 or error in r.stderr for r in rs));return rs
db='productivity6ib_native_'+uuid.uuid4().hex[:10];created=False
foundation=(repo/'supabase/migrations/20261213001000_productivity_shared_templates_stage6ia_preview.sql').read_text(encoding='utf-8-sig');sql=(repo/'supabase/migrations/20261213001059_productivity_shared_templates_api_stage6ib_preview.sql').read_text(encoding='utf-8-sig');rollback=(repo/'supabase/verification/productivity_shared_templates_stage6ib_rollback.sql').read_text(encoding='utf-8-sig')
try:
 assert Path(good('SHOW data_directory','postgres')).resolve()==(root/'data').resolve()
 assert good("SELECT host(inet_server_addr())='127.0.0.1' AND inet_server_port()=5432",'postgres')=='t'
 good("DO $$BEGIN IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='anon') THEN CREATE ROLE anon;END IF;IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN CREATE ROLE authenticated;END IF;IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='service_role') THEN CREATE ROLE service_role BYPASSRLS;END IF;END$$;",'postgres')
 good('CREATE DATABASE '+db,'postgres');created=True
 good(f"""CREATE SCHEMA auth;CREATE TABLE auth.users(id uuid PRIMARY KEY);CREATE TABLE organizations(id uuid PRIMARY KEY,active boolean DEFAULT true,suspended boolean DEFAULT false);CREATE TABLE org_members(org_id uuid,user_id uuid,is_active boolean,role text);CREATE TABLE memberships(org_id uuid,user_id uuid,revoked_at timestamptz,role text);CREATE TABLE work_orders(id uuid PRIMARY KEY,org_id uuid);CREATE TABLE work_progress_entries(id uuid PRIMARY KEY,org_id uuid);GRANT USAGE ON SCHEMA public TO service_role,anon,authenticated;
 INSERT INTO organizations(id) VALUES('{o['org']}'),('{o['other']}');INSERT INTO auth.users VALUES('{o['actor']}'),('{o['admin']}'),('{o['tracker']}');INSERT INTO org_members VALUES('{o['org']}','{o['actor']}',true,'owner'),('{o['org']}','{o['admin']}',true,'admin'),('{o['org']}','{o['tracker']}',true,'tracker');INSERT INTO memberships VALUES('{o['org']}','{o['actor']}',null,'owner'),('{o['org']}','{o['admin']}',null,'admin'),('{o['org']}','{o['tracker']}',null,'tracker');INSERT INTO work_orders VALUES('{o['order']}','{o['org']}'),('{o['foreign']}','{o['other']}');INSERT INTO work_progress_entries VALUES(gen_random_uuid(),'{o['org']}');""",db)
 before=good("SELECT md5((SELECT jsonb_agg(t ORDER BY id)::text FROM work_orders t)||(SELECT jsonb_agg(t ORDER BY id)::text FROM work_progress_entries t))",db)
 good(foundation+sql,db);check('empty installation',result(read())['items']==[])
 first=result(save());check('create receipt version string and actor',first['version']['version']=='1' and first['version']['actor_id']==o['actor'])
 check('exact replay stable',result(save())==first);check('operation recovery stable',result(read('operation',o['operation']))==first)
 bad('altered replay conflict',claims()+save(command(name='Changed')),'PT409');bad('other actor replay conflict',claims()+save(actor=o['admin']),'PT409');bad('other actor cannot recover receipt',claims()+read('operation',o['operation'],actor=o['admin']),'P0002')
 check('second manager shares definition',result(read(actor=o['admin']))['items'][0]['version']['definition']==definition)
 check('detail current usable',result(read('detail',o['template']))['items'][0]['usable'])
 bad('stale update conflict',claims()+save(command('update',expected='2'),str(uuid.uuid4())),'PT409')
 c1=command('update',expected='1',name='Winner A');c2=command('update',expected='1',name='Winner B')
 race('two updates one expected version: exactly one commits',save(c1,str(uuid.uuid4())),save(c2,str(uuid.uuid4())))
 history=result(read('detail',o['template']));check('old active revision not usable',len(history['items'])==2 and not history['items'][1]['usable']);check('replay after later edit returns original receipt',result(save())==first)
 bad('missing service claim',save(command(template=str(uuid.uuid4())),str(uuid.uuid4())),'42501')
 for role in ['anon','authenticated']:bad(role+' cannot execute',f'SET ROLE {role};'+save(),'42501')
 bad('service direct table read denied',claims()+'SELECT * FROM operation_report_template_versions','42501')
 bad('tracker refused',claims()+save(actor=o['tracker']),'42501');bad('foreign organization denied',claims()+save(org=o['other']),'42501')
 foreign=json.loads(json.dumps(definition));foreign['query']['order_ids']=[o['foreign']]
 bad('foreign order rejected atomically',claims()+save(command(template=str(uuid.uuid4()),definition_value=foreign),str(uuid.uuid4())),'42501')
 bad('repeatable read refused',claims()+'BEGIN ISOLATION LEVEL REPEATABLE READ;'+read()+'COMMIT;','40001')
 # Operation, name and capacity races use independent native sessions.
 t=str(uuid.uuid4());op=str(uuid.uuid4());rs=race('same operation concurrent replay two identical receipts',save(command(template=t,name='Replay race'),op),save(command(template=t,name='Replay race'),op),2)
 check('concurrent replay same immutable row',json.loads(rs[0].stdout)==json.loads(rs[1].stdout))
 race('two new templates same name only one commits',save(command(template=str(uuid.uuid4()),name='Name race'),str(uuid.uuid4())),save(command(template=str(uuid.uuid4()),name='Name race'),str(uuid.uuid4())))
 # Revocation obtains membership row first; waiting writer must observe revoked value.
 label='productivity6ib_revoke_'+uuid.uuid4().hex[:6]
 with concurrent.futures.ThreadPoolExecutor(2) as pool:
  holder=pool.submit(run,f"SET application_name='{label}';BEGIN;UPDATE memberships SET revoked_at=clock_timestamp() WHERE user_id='{o['actor']}';SELECT pg_sleep(0.8);COMMIT;",db)
  deadline=time.monotonic()+4
  while time.monotonic()<deadline:
   if good(f"SELECT count(*) FROM pg_stat_activity WHERE application_name='{label}' AND wait_event='PgSleep'",db)=='1':break
   time.sleep(.03)
  else:raise AssertionError('revocation lock holder not observed')
  denied=run(claims()+save(command(template=str(uuid.uuid4()),name='Revoked write'),str(uuid.uuid4())),db);holder.result()
 check('revocation during blocked write prevents mutation',denied.returncode!=0 and '42501' in denied.stderr)
 good('UPDATE memberships SET revoked_at=null',db)
 # Missing reference is visible as unavailable, never as a partial usable selection.
 good(f"UPDATE work_orders SET org_id='{o['other']}' WHERE id='{o['order']}'",db)
 check('current reference loss disables loading',all(not x['orders_available'] and not x['usable'] for x in result(read())['items']))
 check('immutable receipt recoverable after reference loss',result(read('operation',o['operation']))==first)
 result(save(command('retire',expected='2'),str(uuid.uuid4())));check('retirement still possible without source',result(read('detail',o['template']))['items'][0]['version']['status']=='retired')
 good(f"UPDATE work_orders SET org_id='{o['org']}' WHERE id='{o['order']}'",db)
 for i in range(28):result(save(command(template=str(uuid.uuid4()),name='Page '+str(i)),str(uuid.uuid4())))
 page=result(read());check('list page bounded at 25',len(page['items'])==25 and page['has_more']);page2=result(read(after=page['next_after']));check('cursor no duplicate template',not set(x['version']['template_id'] for x in page['items'])&set(x['version']['template_id'] for x in page2['items']))
 active=int(good("SELECT count(*) FROM (SELECT DISTINCT ON(template_id) status FROM operation_report_template_versions ORDER BY template_id,version DESC) x WHERE status='active'",db))
 for i in range(active,99):result(save(command(template=str(uuid.uuid4()),name='Cap '+str(i)),str(uuid.uuid4())))
 race('99 active plus two writers only one reaches 100',save(command(template=str(uuid.uuid4()),name='Last A'),str(uuid.uuid4())),save(command(template=str(uuid.uuid4()),name='Last B'),str(uuid.uuid4())),error='54000')
 # Each request is a separate transaction, as in the real HTTP workflow.
 for i in range(1,28):result(save(command('update',template=t,expected=str(i),name='History '+str(i)),str(uuid.uuid4())))
 hp=result(read('detail',t));hp2=result(read('detail',t,before=hp['next_before_version']));check('history pagination bounded and strictly descending',len(hp['items'])==25 and hp['has_more'] and len(hp2['items'])==3 and not hp2['has_more'] and all(not x['usable'] for x in hp2['items']))
 check('history pages do not duplicate revisions',not set(x['version']['id'] for x in hp['items'])&set(x['version']['id'] for x in hp2['items']))
 count=good('SELECT count(*) FROM operation_report_template_versions',db);good(rollback,db);check('API rollback preserves history',good('SELECT count(*) FROM operation_report_template_versions',db)==count);good(sql,db)
 check('reapply recovers original operation',result(read('operation',o['operation']))==first)
 after=good("SELECT md5((SELECT jsonb_agg(t ORDER BY id)::text FROM work_orders t)||(SELECT jsonb_agg(t ORDER BY id)::text FROM work_progress_entries t))",db);check('business sources unchanged after fixture restoration',before==after)
 (repo/'../../outputs/GEOFIELD_PRODUCTIVITY_STAGE6IB_NATIVE_FIXTURE.json').resolve().write_text(json.dumps({'org':o['org'],'actor':o['actor'],'receipt':first,'page':page,'page2':page2,'history':history,'history_page':hp,'history_page2':hp2},indent=2),encoding='utf8')
 print(json.dumps({'engine':'native Windows PostgreSQL 17.12','scope':'synthetic standalone minimal schema, no remote mutation','checks':checks},indent=2))
finally:
 assert re.fullmatch(r'productivity6ib_native_[a-f0-9]{10}',db)
 if created:good('DROP DATABASE '+db+' WITH (FORCE)','postgres')
