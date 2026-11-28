"""Deterministic integration tests on isolated local PostgreSQL 17; no hosted credentials."""
import concurrent.futures,json,subprocess,uuid
C='geofield-stage1c-local'
ORG='10000000-0000-4000-8000-000000000001'; OWNER='00000000-0000-4000-8000-000000000001'; WORKER='00000000-0000-4000-8000-000000000002'; SECOND='00000000-0000-4000-8000-000000000004'; OTHER='00000000-0000-4000-8000-000000000003'
ORDER='80000000-0000-4000-8000-000000000031'; UNIT='70000000-0000-4000-8000-000000000031'; PERSON='30000000-0000-4000-8000-000000000001'; P1='90000000-0000-4000-8000-000000000031'; P2='90000000-0000-4000-8000-000000000032'; S1='b0000000-0000-4000-8000-000000000031'; S2='b0000000-0000-4000-8000-000000000032'; E1='c0000000-0000-4000-8000-000000000031'
checks=[]
def sql(q,check=True):
 p=subprocess.run(['docker','exec','-i',C,'psql','-X','-qAt','-U','postgres','-v','ON_ERROR_STOP=1','-v','VERBOSITY=verbose'],input=q,text=True,capture_output=True,timeout=25)
 if check and p.returncode:raise RuntimeError(p.stderr)
 return p

def literal(v):return "'"+str(v).replace("'","''")+"'"
def core(action,data):return json.loads(sql(f"SELECT public.save_operations_core('{ORG}','{OWNER}','{uuid.uuid4()}','{action}',{literal(json.dumps(data))}::jsonb);").stdout)
def query(action,data,actor=WORKER,op=None,runtime=True):return f"SELECT public.save_work_execution('{ORG}','{actor}',{str(runtime).lower()},'{op or uuid.uuid4()}','{action}',{literal(json.dumps(data))}::jsonb);"
def call(action,data,**kw):return json.loads(sql(query(action,data,**kw)).stdout)
def ok(value,label):
 assert value,label
 checks.append(label)
def error(q,code,label):
 p=sql(q,False);ok(p.returncode!=0 and code in p.stderr,label+': '+code)
def read(actor=OWNER,mode='progress',cursor=None):
 return json.loads(sql(f"SELECT public.read_work_execution('{ORG}','{actor}',false,'{mode}','{ORDER}',{literal(cursor) if cursor else 'NULL'});").stdout)

core('configure',{'enabled':True,'timezone':'America/Guayaquil'})
core('create_unit',{'id':UNIT,'code':'items_1c','label':'Items','symbol':'u','dimension':'count','decimal_places':2})
core('save_order',{'id':ORDER,'activity_id':'20000000-0000-4000-8000-000000000001','unit_id':UNIT,'title':'Execution test','target_quantity':10})
core('set_participant',{'id':ORDER,'expected_version':1,'participant_id':P1,'personal_id':PERSON,'active':True})
sql(f"INSERT INTO public.personal(id,org_id,user_id) VALUES('30000000-0000-4000-8000-000000000004','{ORG}','{SECOND}');")
core('set_participant',{'id':ORDER,'expected_version':2,'participant_id':P2,'personal_id':'30000000-0000-4000-8000-000000000004','active':True})
core('publish',{'id':ORDER,'expected_version':3})
start={'id':S1,'work_order_id':ORDER,'participant_id':P1};op=str(uuid.uuid4())
error(query('start',start,actor=OTHER),'42501','other organization denied')
error(query('start',start,actor=SECOND),'42501','other participant denied')
error(query('start',start,actor=OWNER,runtime=True),'42501','runtime owner denied')
with concurrent.futures.ThreadPoolExecutor(2) as pool: r=list(pool.map(lambda _:json.loads(sql(query('start',start,op=op)).stdout),range(2)))
ok(r[0]==r[1],'parallel same UUID returns identical response');ok(r[0]['order']['status']=='in_progress','start aggregates in progress')
error(query('start',dict(start,id=str(uuid.uuid4())),op=op),'PT409','altered replay conflict')
error(query('start',dict(start,id=str(uuid.uuid4()))),'PT409','second start denied')
error(query('start',dict(start,actor_id=OWNER)),'22023','actor injection denied')
# Server timestamps and elapsed seconds independent of organization midnight.
sql(f"UPDATE public.work_execution_sessions SET started_at='2026-11-26T23:00:00Z',active_since=clock_timestamp()-interval '65 seconds' WHERE id='{S1}';")
paused=call('pause',{'id':S1,'work_order_id':ORDER,'expected_version':1})
ok(paused['session']['elapsed_seconds']>=65 and paused['session']['elapsed_seconds']<70,'active seconds counted across dates');ok(paused['order']['status']=='paused','pause aggregates paused')
error(query('record_progress',{'id':E1,'work_order_id':ORDER,'session_id':S1,'expected_version':2,'quantity':4}),'22023','paused progress denied')
error(query('resume',{'id':S1,'work_order_id':ORDER,'expected_version':1}),'PT409','stale lifecycle denied')
resumed=call('resume',{'id':S1,'work_order_id':ORDER,'expected_version':2});ok(resumed['session']['elapsed_seconds']==paused['session']['elapsed_seconds'],'pause duration excluded')
progress={'id':E1,'work_order_id':ORDER,'session_id':S1,'expected_version':3,'quantity':12.25,'note':'incremental output'}
error(query('record_progress',dict(progress,quantity=0)),'22023','zero quantity denied')
error(query('record_progress',dict(progress,quantity=-1)),'22023','negative quantity denied')
error(query('record_progress',dict(progress,quantity=1.001)),'22023','unit precision enforced')
error(query('record_progress',dict(progress,quantity='2')),'22023','string quantity denied')
error(query('record_progress',dict(progress,quantity=1e14)),'22023','quantity range enforced')
error(query('record_progress',dict(progress,captured_at='1900-01-01')),'22023','client timestamp injection denied')
op_progress=str(uuid.uuid4());entry=call('record_progress',progress,op=op_progress);again=call('record_progress',progress,op=op_progress)
ok(entry==again,'progress exact replay');ok(entry['progress']['review_status']=='pending' and entry['progress']['approved_quantity'] is None,'declaration never auto approved');ok(entry['session']['version']==4,'progress increments session version')
ok(read()['totals']['declared']==12.25 and read()['totals']['approved']==0,'declared above target retained separately')
error(query('record_progress',dict(progress,id=str(uuid.uuid4()))),'PT409','stale progress denied')
error(query('review_progress',{'id':E1,'work_order_id':ORDER,'expected_version':1,'status':'approved','approved_quantity':12.25}),'42501','tracker review denied')
review={'id':E1,'work_order_id':ORDER,'expected_version':1,'status':'approved','approved_quantity':10}
error(query('review_progress',review,actor=OWNER,runtime=False),'22023','partial approval requires reason')
error(query('review_progress',dict(review,approved_quantity=13,review_note='too much'),actor=OWNER,runtime=False),'22023','approval cannot exceed declaration')
error(query('review_progress',dict(review,approved_quantity=9.999,review_note='precision'),actor=OWNER,runtime=False),'22023','approval precision enforced')
review['review_note']='Two units require correction';op_review=str(uuid.uuid4())
with concurrent.futures.ThreadPoolExecutor(2) as pool:
 results=list(pool.map(lambda _:sql(query('review_progress',review,actor=OWNER,runtime=False),False),range(2)))
ok(sorted(x.returncode==0 for x in results)==[False,True] and 'PT409' in next(x.stderr for x in results if x.returncode),'parallel review allows one writer')
ok(read()['totals']['approved']==10 and read()['totals']['declared']==12.25,'partial approved and declared separated')
error(query('review_progress',dict(review,expected_version=2),actor=OWNER,runtime=False),'22023','final review immutable')
# Independent participant cannot see coworker output, but order completion waits for both.
ok(read(actor=SECOND)['items']==[] and read(actor=SECOND)['totals']['declared']==0,'coworker quantities hidden')
first=call('finish',{'id':S1,'work_order_id':ORDER,'expected_version':4});ok(first['order']['status']=='in_progress','unstarted participant prevents order completion')
error(query('resume',{'id':S1,'work_order_id':ORDER,'expected_version':5}),'22023','completed session cannot reopen')
call('start',{'id':S2,'work_order_id':ORDER,'participant_id':P2},actor=SECOND)
e2=str(uuid.uuid4());call('record_progress',{'id':e2,'work_order_id':ORDER,'session_id':S2,'expected_version':1,'quantity':2},actor=SECOND)
call('pause',{'id':S2,'work_order_id':ORDER,'expected_version':2},actor=SECOND)
last=call('finish',{'id':S2,'work_order_id':ORDER,'expected_version':3},actor=SECOND);ok(last['order']['status']=='completed','all participants finished completes order')
rejection={'id':e2,'work_order_id':ORDER,'expected_version':1,'status':'rejected','approved_quantity':0,'review_note':'Duplicate field count'}
op_reject=str(uuid.uuid4());rejected=call('review_progress',rejection,actor=OWNER,runtime=False,op=op_reject);ok(rejected==call('review_progress',rejection,actor=OWNER,runtime=False,op=op_reject),'review replay after completion');ok(read()['totals']['rejected']==2 and read()['totals']['approved']==10,'rejected quantities tracked')
# Pending ledger replay must not resurrect revoked authorization.
sql(f"UPDATE public.personal SET vigente=false WHERE id='{PERSON}';")
error(query('record_progress',progress,op=op_progress),'42501','personal revocation precedes replay')
sql(f"UPDATE public.personal SET vigente=true WHERE id='{PERSON}'; UPDATE public.org_members SET is_active=false WHERE user_id='{WORKER}';")
error(query('start',start,op=op),'42501','membership revocation precedes replay')
sql(f"UPDATE public.org_members SET is_active=true WHERE user_id='{WORKER}';")
core('configure',{'enabled':False,'timezone':'America/Guayaquil'})
ok(read()['totals']['declared']==14.25,'history readable while module disabled')
error(query('finish',{'id':S2,'work_order_id':ORDER,'expected_version':4},actor=SECOND),'42501','disabled module denies new mutation')
# Access denied even to direct service role; functions have no application PUBLIC execution.
for role in ['anon','authenticated','service_role']:
 error(f'SET ROLE {role}; SELECT * FROM public.work_progress_entries;','42501',role+' direct progress denied')
 error(f'SET ROLE {role}; SELECT * FROM public.work_execution_sessions;','42501',role+' direct sessions denied')
for role in ['anon','authenticated']:
 error('SET ROLE '+role+'; '+query('start',start),'42501',role+' direct definer denied')
ok(sql("SELECT count(*) FROM pg_class WHERE relname IN ('work_execution_sessions','work_progress_entries') AND relrowsecurity;").stdout.strip()=='2','both tables RLS enabled')
ok(sql("SELECT count(*) FROM public.operations_events WHERE action LIKE 'execution:%';").stdout.strip()=='11','one audit event per successful mutation, no replay duplicates')
# A supervisor participating in another order cannot approve their own output.
core('configure',{'enabled':True,'timezone':'UTC'})
self_order=str(uuid.uuid4());self_person=str(uuid.uuid4());self_part=str(uuid.uuid4());self_session=str(uuid.uuid4());self_entry=str(uuid.uuid4())
sql(f"INSERT INTO public.personal(id,org_id,user_id) VALUES('{self_person}','{ORG}','{OWNER}');")
core('save_order',{'id':self_order,'activity_id':'20000000-0000-4000-8000-000000000001','unit_id':UNIT,'title':'Supervisor self review guard','target_quantity':1})
core('set_participant',{'id':self_order,'expected_version':1,'participant_id':self_part,'personal_id':self_person,'active':True})
core('publish',{'id':self_order,'expected_version':2})
call('start',{'id':self_session,'work_order_id':self_order,'participant_id':self_part},actor=OWNER,runtime=False)
call('record_progress',{'id':self_entry,'work_order_id':self_order,'session_id':self_session,'expected_version':1,'quantity':1},actor=OWNER,runtime=False)
error(query('review_progress',{'id':self_entry,'work_order_id':self_order,'expected_version':1,'status':'approved','approved_quantity':1},actor=OWNER,runtime=False),'42501','supervisor cannot self approve')
print(json.dumps({'engine':'PostgreSQL 17 isolated','passed':len(checks),'checks':checks},indent=2))
