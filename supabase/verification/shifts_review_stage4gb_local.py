from pathlib import Path
import subprocess,uuid,re,json,concurrent.futures
repo=Path(__file__).resolve().parents[2];container='geofield-stage7lf-pilot-local'
assert subprocess.check_output(['docker','inspect','--format','{{.HostConfig.NetworkMode}}',container],text=True).strip()=='none'
database='shift4gb_test_'+uuid.uuid4().hex[:10]
def run(sql,db=None,user='postgres'):
 return subprocess.run(['docker','exec','-i',container,'psql','-X','-qAt','-U',user,'-d',db or database,'-v','ON_ERROR_STOP=1','-v','VERBOSITY=verbose'],input=sql,text=True,encoding='utf-8',capture_output=True,timeout=30)
def good(sql,**kw):
 r=run(sql,**kw)
 if r.returncode:raise RuntimeError(r.stderr)
 return r.stdout.strip()
checks=[]
def check(name,value):
 checks.append({'name':name,'passed':bool(value)})
 if not value:raise AssertionError(name)
def bad(name,sql,code,**kw):
 r=run(sql,**kw);check(name,r.returncode!=0 and code in r.stderr)
org='10000000-0000-4000-8000-000000000001';other='10000000-0000-4000-8000-000000000002';person='20000000-0000-4000-8000-000000000001';actor='30000000-0000-4000-8000-000000000001';tracker='30000000-0000-4000-8000-000000000002';plan='40000000-0000-4000-8000-000000000001'
sql=next((repo/'supabase/migrations').glob('*_shifts_review_stage4gb_preview.sql')).read_text(encoding='utf-8-sig');rollback=(repo/'supabase/verification/shifts_review_stage4gb_rollback.sql').read_text(encoding='utf-8-sig')
authorize=(repo.parents[1]/'outputs/GEOFIELD_SHIFTS_STAGE4B_REVIEW.sql').read_text(encoding='utf-8-sig').split('CREATE FUNCTION operation_shifts_private.authorize')[1].split('CREATE FUNCTION public.save_shift_plan')[0];authorize='CREATE FUNCTION operation_shifts_private.authorize'+authorize
# The prefix includes only the authorizer and revokes; it is the existing reviewed implementation.
def insert(**changes):
 values={'org_id':f"'{org}'",'shift_plan_id':f"'{plan}'",'personal_id':f"'{person}'",'actor_id':f"'{actor}'",'operation_id':'gen_random_uuid()','decision':"'needs_clarification'",'reason':"'Synthetic review'"}
 values.update(changes);return 'INSERT INTO public.operation_shift_reviews('+','.join(values)+') VALUES('+','.join(values.values())+');'
def capture(kind='check_in'):
 return f"INSERT INTO operation_shift_captures(org_id,shift_plan_id,personal_id,actor_id,operation_id,payload_sha256,capture_kind,declared_at,location_status) VALUES('{org}','{plan}','{person}','{tracker}',gen_random_uuid(),repeat('a',64),'{kind}','2026-12-10T15:00Z','unavailable');"
good('CREATE DATABASE '+database+' OWNER postgres;',db='postgres',user='supabase_admin')
try:
 good(f"""CREATE SCHEMA auth;CREATE SCHEMA operation_shifts_private;REVOKE ALL ON SCHEMA operation_shifts_private FROM PUBLIC,anon,authenticated,service_role;
 CREATE TABLE auth.users(id uuid PRIMARY KEY);CREATE TABLE organizations(id uuid PRIMARY KEY,active boolean default true,suspended boolean default false);
 CREATE TABLE personal(org_id uuid,id uuid,PRIMARY KEY(org_id,id));
 CREATE TABLE org_members(org_id uuid,user_id uuid,is_active boolean,role text);CREATE TABLE memberships(org_id uuid,user_id uuid,revoked_at timestamptz,role text);CREATE TABLE org_operations_settings(org_id uuid,enabled boolean);
 CREATE TABLE operation_shift_plans(id uuid PRIMARY KEY,org_id uuid,personal_id uuid,status text,version bigint,time_zone text,planned_start timestamptz,planned_end timestamptz,title text,published_context jsonb,UNIQUE(org_id,id));
 GRANT USAGE ON SCHEMA public TO anon,authenticated,service_role;
 INSERT INTO auth.users VALUES('{actor}'),('{tracker}');INSERT INTO organizations(id) VALUES('{org}'),('{other}');INSERT INTO personal VALUES('{org}','{person}'),('{other}','{person}');
 INSERT INTO org_members VALUES('{org}','{actor}',true,'owner'),('{org}','{tracker}',true,'tracker');INSERT INTO memberships VALUES('{org}','{actor}',null,'owner');INSERT INTO org_operations_settings VALUES('{org}',true);
 INSERT INTO operation_shift_plans VALUES('{plan}','{org}','{person}','published',2,'America/Guayaquil','2026-12-10T15:00Z','2026-12-10T18:00Z','Synthetic plan',jsonb_build_object('capture_user_id','{tracker}'));""")
 good(authorize);good(next((repo/'supabase/migrations').glob('*_shifts_capture_stage4ea_preview.sql')).read_text(encoding='utf-8-sig'))
 good(next((repo/'supabase/migrations').glob('*_shifts_review_stage4ga_preview.sql')).read_text(encoding='utf-8-sig'));good(sql);good(rollback);good(sql);check('empty API rollback and reapply',True)
 jwt="SET request.jwt.claims='{\"role\":\"service_role\"}';"
 def read(operation=None,cursor=None,who=actor,target=plan):
  return "SELECT public.read_shift_reviews('"+org+"','"+who+"',"+("NULL,'"+operation+"'" if operation else "'"+target+"',NULL")+(','+str(cursor) if cursor else ',NULL')+');'
 def state():return json.loads(good(jwt+read()))
 def command(op=None,expected=0,source=None,decision='needs_clarification',reason='Synthetic review',who=actor,extra=None):
  d={'shift_plan_id':plan,'expected_revision':expected,'expected_source_sha256':source or state()['source_sha256'],'decision':decision,'reason':reason};d.update(extra or {})
  return "SELECT public.save_shift_review('"+org+"','"+who+"','"+(op or str(uuid.uuid4()))+"','"+json.dumps(d).replace("'","''")+"'::jsonb);"
 good(jwt+read());check('initial source revision is zero',state()['latest_review'] is None)
 bad('requires service JWT',"SET request.jwt.claims='{}';"+read(),'42501')
 for who in [tracker]:bad('tracker read denied',jwt+read(who=who),'42501');bad('tracker write denied',jwt+command(who=who),'42501')
 for role in ['anon','authenticated']:
  bad(role+' read RPC denied','SET ROLE '+role+';'+jwt+read(),'42501',user='supabase_admin');bad(role+' write RPC denied','SET ROLE '+role+';'+jwt+command(),'42501',user='supabase_admin')
 check('service role can read RPC but not table',json.loads(good('SET ROLE service_role;'+jwt+read(),user='supabase_admin'))['items']==[])
 bad('service role direct table denied','SET ROLE service_role; SELECT * FROM operation_shift_reviews;','42501',user='supabase_admin')
 bad('private source helper inaccessible','SET ROLE service_role;'+f"select operation_shifts_private.review_source('{org}','{plan}');",'42501',user='supabase_admin')
 bad('cannot accept without receipts',jwt+command(decision='accepted_declaration'),'22023')
 good(capture());before=state();op=str(uuid.uuid4());cmd=command(op=op,source=before['source_sha256']);result=json.loads(good('SET ROLE service_role;'+jwt+cmd,user='supabase_admin'));r=result['review'];check('snapshot agrees with state hash',r['source_sha256']==before['source_sha256']);check('first revision one',r['revision']==1)
 check('exact replay returns same receipt',json.loads(good(jwt+cmd))==result);check('GET recovers same receipt',json.loads(good(jwt+read(operation=op)))==result)
 bad('same UUID altered body conflict',jwt+command(op=op,source=before['source_sha256'],reason='altered'),'PT409')
 bad('stale review conflict',jwt+command(expected=0),'PT409')
 bad('unknown authority rejected',jwt+command(expected=1,extra={'actor_id':actor}),'22023')
 bad('wrong source hash conflict',jwt+command(expected=1,source='f'*64),'PT409')
 good(capture('check_out'));check('new capture flags stale review',state()['review_stale'] is True)
 bad('old receipt set conflicts',jwt+command(expected=1,source=before['source_sha256']),'PT409')
 check('replay after capture still original',json.loads(good(jwt+cmd))==result)
 current=state();good(jwt+command(expected=1,source=current['source_sha256'],decision='accepted_declaration'));check('accepted current source not stale',state()['review_stale'] is False)
 good("update operation_shift_plans set status='cancelled',version=3;");check('cancellation changes source fingerprint',state()['review_stale'] is True);check('recovery after cancellation preserves receipt',json.loads(good(jwt+read(operation=op)))==result)
 good(jwt+command(expected=2,decision='reopened'));check('reopened chain valid',state()['latest_review']['previous_review_id']==state()['items'][1]['id'])
 # Real race: two different operation IDs with the same expected revision/source.
 src=state()['source_sha256'];commands=[command(expected=3,source=src),command(expected=3,source=src)]
 with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:results=list(pool.map(lambda cmd:run(jwt+cmd),commands))
 check('one concurrent write wins',sum(x.returncode==0 for x in results)==1);check('other concurrent write conflicts',any('PT409' in x.stderr for x in results));check('four revisions after race',state()['latest_review']['revision']==4)
 # Real same-operation race returns one identical stored receipt.
 same=command(expected=4,source=state()['source_sha256']);
 with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:results=list(pool.map(lambda _:run(jwt+same),range(2)))
 check('same operation concurrent replay identical',all(x.returncode==0 for x in results) and results[0].stdout==results[1].stdout)
 for expected in range(5,13):good(jwt+command(expected=expected,decision='needs_clarification',reason='History pagination'))
 page=state();check('history bounded to ten',len(page['items'])==10 and page['has_more'] is True and page['next_cursor']==4)
 tail=json.loads(good(jwt+read(cursor=page['next_cursor'])));check('history continuation complete',len(tail['items'])==3 and tail['has_more'] is False and tail['next_cursor'] is None);check('descending history contiguous',[r['revision'] for r in page['items']+tail['items']]==list(range(13,0,-1)))
 bad('cursor with operation rejected',jwt+read(operation=op,cursor=2),'22023')
 bad('negative cursor rejected',jwt+read(cursor=-1),'22023')
 for title,change,restore in [('revoked manager',"update memberships set revoked_at=now();","update memberships set revoked_at=null;"),('disabled module',"update org_operations_settings set enabled=false;","update org_operations_settings set enabled=true;")]:
  good(change);bad(title+' cannot replay',jwt+cmd,'42501')
  if title=='disabled module':check('disabled module can recover previous receipt',json.loads(good(jwt+read(operation=op)))==result)
  else:bad(title+' cannot recover',jwt+read(operation=op),'42501')
  good(restore)
 check('no source coordinates exposed','latitude' not in json.dumps(state()))
 (repo.parents[1]/'outputs/GEOFIELD_SHIFTS_STAGE4GB_RPC_FIXTURES.json').write_text(json.dumps({'receipt':result,'state':state(),'tail':tail}),encoding='utf-8')
 count=good('select count(*) from operation_shift_reviews;');good(rollback);check('API rollback retains history',good('select count(*) from operation_shift_reviews;')==count);good(sql);check('reapply recovers same immutable receipt',json.loads(good(jwt+read(operation=op)))==result)
 result={'passed':len(checks),'checks':checks,'remote_applied':False,'fixtures':'actual authorizer, capture foundation and review foundation; minimal other dependencies; network none'}
 (repo.parents[1]/'outputs/GEOFIELD_SHIFTS_STAGE4GB_LOCAL.json').write_text(json.dumps(result,indent=2),encoding='utf-8');print(json.dumps({'passed':len(checks)}))
finally:
 assert re.fullmatch(r'shift4gb_test_[0-9a-f]{10}',database);good('DROP DATABASE '+database+' WITH (FORCE);',db='postgres',user='supabase_admin')
