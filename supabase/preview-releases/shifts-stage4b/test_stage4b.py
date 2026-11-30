from pathlib import Path
import subprocess,json,time,uuid,concurrent.futures
repo=Path(__file__).resolve().parents[3];root=repo.parents[1];C='geofield-shifts4b-local';checks=[]
def run(args,**kw):return subprocess.run(args,text=True,encoding='utf-8',capture_output=True,timeout=60,**kw)
def sql(q,code=None):
 r=run(['docker','exec','-i',C,'psql','-X','-qAt','-U','postgres','-v','ON_ERROR_STOP=1','-v','VERBOSITY=verbose'],input=q)
 if code:assert r.returncode and code in r.stderr,(code,r.stderr);return None
 assert not r.returncode,r.stderr
 return r.stdout.strip()
def check(name,ok=True):assert ok,name;checks.append(name)
O='10000000-0000-4000-8000-000000000001';B='10000000-0000-4000-8000-000000000002';P='20000000-0000-4000-8000-000000000001';Q='20000000-0000-4000-8000-000000000002';A='30000000-0000-4000-8000-000000000001';U='30000000-0000-4000-8000-000000000002';M='30000000-0000-4000-8000-000000000003';W='40000000-0000-4000-8000-000000000001';V='40000000-0000-4000-8000-000000000002'
def uid():return str(uuid.uuid4())
def lit(v):return "'"+str(v).replace("'","''")+"'"
def request(action,data,op=None,actor=A,org=O):return 'select public.save_shift_plan('+','.join([lit(org),lit(actor),lit(op or uid()),lit(action),lit(json.dumps(data))+'::jsonb'])+');'
def save(action,data,**kw):return json.loads(sql('set role service_role;'+request(action,data,**kw)))
def read(mode='plans',id=None,cursor=None,actor=A,org=O,person=None):return json.loads(sql('set role service_role;select public.read_shift_plans('+','.join([lit(org),lit(actor),lit(mode),'null' if id is None else lit(id),'null' if cursor is None else lit(cursor),'null' if person is None else lit(person)])+');'))
def draft(id=None,**kw):
 v={'id':id or uid(),'personal_id':P,'work_order_id':W,'title':'Night shift','time_zone':'America/Guayaquil','planned_start':'2026-11-29T03:00:00.000Z','planned_end':'2026-11-29T11:00:00.000Z','planned_break_minutes':30,'late_grace_minutes':5};v.update(kw);return v
fixture=f"""create role anon nologin;create role authenticated nologin;create role service_role nologin bypassrls;create schema auth;create table auth.users(id uuid primary key);create table organizations(id uuid primary key,active boolean default true,suspended boolean default false);create table personal(id uuid primary key,org_id uuid,nombre text,apellido text,user_id uuid,vigente boolean default true,is_deleted boolean default false,fecha_inicio date,fecha_fin date,unique(org_id,id));create table work_orders(id uuid primary key,org_id uuid,title text,version bigint,status text,activity_id uuid,geofence_id uuid,unique(org_id,id));create table work_order_participants(id uuid primary key,org_id uuid,personal_id uuid,work_order_id uuid,active boolean default true);create table org_members(org_id uuid,user_id uuid,role text,is_active boolean,primary key(org_id,user_id));create table memberships(org_id uuid,user_id uuid,role text,revoked_at timestamptz,primary key(org_id,user_id));create table org_operations_settings(org_id uuid primary key,enabled boolean);grant usage on schema public to anon,authenticated,service_role;alter default privileges in schema public grant all on tables to anon,authenticated,service_role;insert into auth.users values('{A}'),('{U}'),('{M}');insert into organizations(id) values('{O}'),('{B}');insert into personal(id,org_id,nombre,user_id) values('{P}','{O}','Person original','{U}'),('{Q}','{B}','Other',null);insert into work_orders values('{W}','{O}','Order original',1,'ready',null,null),('{V}','{B}','Other',1,'ready',null,null);insert into work_order_participants values('{uid()}','{O}','{P}','{W}',true);insert into org_members values('{O}','{A}','owner',true),('{O}','{U}','tracker',true),('{O}','{M}','admin',true);insert into memberships values('{O}','{A}','owner',null),('{O}','{U}','tracker',null),('{O}','{M}','admin',null);insert into org_operations_settings values('{O}',true);"""
started=False
try:
 r=run(['docker','run','-d','--name',C,'--pull=never','-e','POSTGRES_HOST_AUTH_METHOD=trust','postgres:17']);assert not r.returncode,r.stderr;started=True
 for _ in range(40):
  if not run(['docker','exec',C,'pg_isready','-U','postgres']).returncode:break
  time.sleep(.25)
 sql(fixture);sql(next((repo/'supabase/preview-releases/shifts-stage4a').glob('*_preview.sql')).read_text(encoding='utf-8'));sql(next(Path(__file__).parent.glob('*_preview.sql')).read_text(encoding='utf-8'));check('4A plus proposed 4B compile on PostgreSQL17');sql((Path(__file__).parent/'ROLLBACK_EMPTY_ONLY.sql').read_text(encoding='utf-8'));check('empty 4B rollback preserves 4A',sql("select to_regclass('public.operation_shift_plans') is not null and to_regclass('public.operation_shift_events') is null")=='t');sql(next(Path(__file__).parent.glob('*_preview.sql')).read_text(encoding='utf-8'));check('4B reapplies after empty rollback')
 for role in ['anon','authenticated','service_role']:
  for table in ['operation_shift_plans','operation_shift_operations','operation_shift_events']:
   sql('set role '+role+';select * from '+table,'42501');check(role+' no direct read '+table)
 for role in ['anon','authenticated']:
  sql('set role '+role+';'+request('create',draft()),'42501');check(role+' cannot execute write RPC')
 sql('set role service_role;'+request('create',draft(),actor=U),'42501');check('tracker denied')
 sql('set role service_role;'+request('create',draft(),org=B),'42501');check('cross-org manager denied')
 d=draft();op=uid();first=save('create',d,op=op);check('draft created with server actor and version1',first['shift']['created_by']==A and first['shift']['version']==1 and first['shift']['status']=='draft')
 check('same UUID and body replay exact persisted response',save('create',d,op=op)==first)
 sql(request('create',{**d,'title':'altered'},op=op),'PT409');check('same UUID altered body conflict')
 sql(request('create',d,op=op,actor=M),'PT409');check('same UUID another actor conflict')
 check('replay creates one journal and one audit event',sql('select (select count(*) from operation_shift_operations)=1 and (select count(*) from operation_shift_events)=1')=='t')
 for label,changes,code in [('forged actor',{'actor_id':M},'22023'),('cross-org person',{'personal_id':Q},'22023'),('cross-org order',{'work_order_id':V},'22023'),('invalid zone',{'time_zone':'No/Zone'},'22023'),('invalid span',{'planned_end':'2026-11-29T01:00:00.000Z'},'23514'),('string break',{'planned_break_minutes':'30'},'22023'),('invalid JSON number',{'late_grace_minutes':1.2},'22023')]:
  sql(request('create',draft(**changes)),code);check('rejects '+label)
 up={**d,'expected_version':1,'title':'Revised','reason':'Correct planned title'};r=save('update',up);check('draft update increments version',r['shift']['version']==2)
 sql(request('update',up),'PT409');check('stale expected version conflicts')
 sql(request('update',{**up,'expected_version':2,'personal_id':Q}),'PT409');check('draft person cannot change in place')
 sql(request('update',{**up,'expected_version':2,'reason':''}),'22023');check('edit requires reason')
 sql("update work_order_participants set active=false");sql(request('publish',{'id':d['id'],'expected_version':2}),'22023');check('inactive participant cannot publish');sql('update work_order_participants set active=true')
 sql("update personal set vigente=false where id='"+P+"'");sql(request('publish',{'id':d['id'],'expected_version':2}),'22023');check('inactive person cannot publish');sql("update personal set vigente=true where id='"+P+"'")
 published=save('publish',{'id':d['id'],'expected_version':2});check('publish freezes context',published['shift']['published_context']['person_name']=='Person original' and published['shift']['version']==3)
 sql(request('update',{**up,'expected_version':3}),'PT409');check('published schedule is immutable')
 other=draft();save('create',other);sql(request('publish',{'id':other['id'],'expected_version':1}),'PT409');check('overlapping publication rejected')
 check('failed publish leaves no audit or journal',sql("select version=1 and status='draft' from operation_shift_plans where id='"+other['id']+"'")=='t')
 adjacent=draft(planned_start='2026-11-29T11:00:00.000Z',planned_end='2026-11-29T12:00:00.000Z',planned_break_minutes=0);save('create',adjacent);save('publish',{'id':adjacent['id'],'expected_version':1});check('half-open adjacent schedules allowed')
 sql("update personal set nombre='Renamed' where id='"+P+"';update work_orders set title='Renamed order' where id='"+W+"'")
 check('source rename does not reclassify snapshot',read('plan',d['id'])['shift']['published_context']==published['shift']['published_context'])
 cancelled=save('cancel',{'id':d['id'],'expected_version':3,'reason':'Replacement required'});check('cancel preserves published history',cancelled['shift']['published_context']==published['shift']['published_context'] and cancelled['shift']['status']=='cancelled')
 save('publish',{'id':other['id'],'expected_version':1});check('cancel frees planned interval')
 check('audit has immutable before-after version chain',[e['version'] for e in read('events',d['id'])['items']]==[1,2,3,4])
 sql("update memberships set revoked_at=now() where user_id='"+A+"'");sql(request('create',d,op=op),'42501');check('revocation rejects even exact replay');sql("update memberships set revoked_at=null where user_id='"+A+"'")
 sql('update org_operations_settings set enabled=false');sql(request('create',draft()),'42501');check('disabled module rejects writes');check('disabled module retains administrative history reads',read('plan',d['id'])['shift']['status']=='cancelled');sql('update org_operations_settings set enabled=true')
 sql("update org_members set role='tracker' where user_id='"+A+"'");sql(request('create',draft()),'42501');check('inconsistent membership roles denied');sql("update org_members set role='owner' where user_id='"+A+"'")
 sql("update organizations set suspended=true where id='"+O+"'");sql(request('create',draft()),'42501');check('suspended organization denied');sql("update organizations set suspended=false where id='"+O+"'")
 sql("update memberships set revoked_at=now() where user_id='"+U+"'");pending=draft(planned_start='2026-12-02T03:00:00.000Z',planned_end='2026-12-02T11:00:00.000Z');save('create',pending);sql(request('publish',{'id':pending['id'],'expected_version':1}),'22023');check('revoked capture identity cannot publish');sql("update memberships set revoked_at=null where user_id='"+U+"'")
 # Real concurrent sessions, different operation IDs, same person/time.
 a=draft(planned_start='2026-11-30T03:00:00.000Z',planned_end='2026-11-30T11:00:00.000Z');b={**a,'id':uid()};save('create',a);save('create',b)
 with concurrent.futures.ThreadPoolExecutor(2) as pool:
  rs=list(pool.map(lambda v:run(['docker','exec','-i',C,'psql','-X','-qAt','-U','postgres','-v','ON_ERROR_STOP=1','-v','VERBOSITY=verbose'],input='set role service_role;'+request('publish',{'id':v['id'],'expected_version':1})),[a,b]))
 check('concurrent overlapping publications exactly one succeeds',sum(r.returncode==0 for r in rs)==1 and any('schedule_overlap' in r.stderr for r in rs))
 c=draft();sameop=uid();cmd='set role service_role;'+request('create',c,op=sameop)
 with concurrent.futures.ThreadPoolExecutor(2) as pool:rs=list(pool.map(lambda _:run(['docker','exec','-i',C,'psql','-X','-qAt','-U','postgres','-v','ON_ERROR_STOP=1'],input=cmd),range(2)))
 check('concurrent exact retry returns same response once',all(r.returncode==0 for r in rs) and rs[0].stdout==rs[1].stdout)
 versioned=draft();save('create',versioned)
 with concurrent.futures.ThreadPoolExecutor(2) as pool:
  rs=list(pool.map(lambda title:run(['docker','exec','-i',C,'psql','-X','-qAt','-U','postgres','-v','ON_ERROR_STOP=1','-v','VERBOSITY=verbose'],input=request('update',{**versioned,'title':title,'expected_version':1,'reason':'Concurrent correction'})),['A','B']))
 check('concurrent stale-version editors exactly one succeeds',sum(r.returncode==0 for r in rs)==1 and any('version_conflict' in r.stderr for r in rs))
 check('concurrent editing persists exactly two audit versions',len(read('events',versioned['id'])['items'])==2)
 # Pages must not silently stop at a gateway row cap.
 sql('set role service_role;'+''.join(request('create',draft(work_order_id=None)) for _ in range(103)))
 page=read();all_ids=[x['id'] for x in page['items']];check('list exposes explicit page limit and continuation',len(all_ids)==100 and page['has_more'])
 while page['has_more']:page=read(cursor=page['next_cursor']);all_ids += [x['id'] for x in page['items']]
 check('all plans can be paged without duplicates',len(all_ids)==len(set(all_ids))==int(sql('select count(*) from operation_shift_plans')))
 sql("select public.read_shift_plans('"+B+"','"+A+"','plan','"+d['id']+"',null,null)",'42501');check('cross-org detail and audit not exposed')
 for name in ['save_shift_plan','read_shift_plans']:
  check(name+' has hardened search_path',sql("select proconfig @> array['search_path='||chr(34)||chr(34)] from pg_proc where proname='"+name+"'")=='t')
 # Audit pagination is version-based, independent of timestamp ties.
 sql(''.join(request('update',{**versioned,'expected_version':i,'reason':'Pagination exercise'}) for i in range(2,104)))
 e=read('events',versioned['id']);versions=[v['version'] for v in e['items']];check('audit page returns explicit continuation',len(versions)==100 and e['has_more'])
 while e['has_more']:e=read('events',versioned['id'],e['next_cursor']);versions += [v['version'] for v in e['items']]
 check('audit pages retain all chronological versions',versions==list(range(1,105)))
 sql((Path(__file__).parent/'ROLLBACK_EMPTY_ONLY.sql').read_text(encoding='utf-8'),'P0001');check('4B rollback refuses existing history')
 # Audit atomicity: injected event failure must roll back plan and journal.
 sql("create function public.test_audit_failure() returns trigger language plpgsql as $$begin raise exception 'test_failure';end$$;create trigger test_fail before insert on operation_shift_events for each row execute function test_audit_failure();")
 broken=draft();sql(request('create',broken),'P0001');check('audit failure rolls back plan and journal',sql("select not exists(select from operation_shift_plans where id='"+broken['id']+"') and not exists(select from operation_shift_operations where shift_id='"+broken['id']+"')")=='t');sql('drop trigger test_fail on operation_shift_events;drop function test_audit_failure()')
 report={'environment':'isolated PostgreSQL17; minimal schema fixtures; real concurrent sessions; no remote writes','passed':len(checks),'checks':checks}
 (root/'outputs/GEOFIELD_SHIFTS_STAGE4B_SQL_TEST_RESULT.json').write_text(json.dumps(report,indent=2),encoding='utf-8');print(json.dumps({'passed':len(checks)}))
finally:
 if started:
  r=run(['docker','rm','-f',C]);assert not r.returncode,r.stderr
