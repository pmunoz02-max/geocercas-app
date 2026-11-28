"""Device-declared offline chronology, separate from server execution clock; local PG17 only."""
import json,subprocess,uuid,datetime
C='geofield-stage1d-local';ORG='10000000-0000-4000-8000-000000000001';OWNER='00000000-0000-4000-8000-000000000001';WORKER='00000000-0000-4000-8000-000000000002';OTHER='00000000-0000-4000-8000-000000000004';PERSON='30000000-0000-4000-8000-000000000001';UNIT='70000000-0000-4000-8000-000000000031';ORDER=str(uuid.uuid4());SESSION=str(uuid.uuid4());checks=[]
def sql(q,check=True):
 p=subprocess.run(['docker','exec','-i',C,'psql','-X','-qAt','-U','postgres','-v','ON_ERROR_STOP=1','-v','VERBOSITY=verbose'],input=q,text=True,capture_output=True,timeout=25)
 if check and p.returncode:raise RuntimeError(p.stderr)
 return p

def lit(d):return "'"+json.dumps(d).replace("'","''")+"'::jsonb"
def ok(v,label):assert v,label;checks.append(label)
def error(q,code,label):
 r=sql(q,False);ok(r.returncode!=0 and code in r.stderr,label)
def core(action,data):return json.loads(sql(f"SELECT public.save_operations_core('{ORG}','{OWNER}','{uuid.uuid4()}','{action}',{lit(data)});").stdout)
def query(action,data,op=None,actor=WORKER):return f"SELECT public.save_work_execution_device('{ORG}','{actor}',true,'{op or uuid.uuid4()}','{action}',{lit(data)});"
now=datetime.datetime.now(datetime.timezone.utc)
def stamp(seconds):return (now+datetime.timedelta(seconds=seconds)).isoformat()
core('save_order',{'id':ORDER,'activity_id':'20000000-0000-4000-8000-000000000001','unit_id':UNIT,'title':'Offline chronology fixture','target_quantity':2})
part=str(uuid.uuid4());core('set_participant',{'id':ORDER,'expected_version':1,'participant_id':part,'personal_id':PERSON,'active':True});core('publish',{'id':ORDER,'expected_version':2})
sql(f"UPDATE public.work_orders SET created_at=clock_timestamp()-interval '2 hours' WHERE id='{ORDER}';")
start={'id':SESSION,'work_order_id':ORDER,'participant_id':part,'captured_at':stamp(-3600)}
error(query('start',dict(start,captured_at=stamp(600))),'22023','future clock rejected atomically')
ok(sql(f"SELECT count(*) FROM public.work_execution_sessions WHERE id='{SESSION}';").stdout.strip()=='0','invalid capture rolls back core session and ledger')
error(query('start',dict(start,captured_at=stamp(-31*86400))),'22023','capture older than 30 days quarantined')
op=str(uuid.uuid4());first=json.loads(sql(query('start',start,op)).stdout)
ok(first['device_capture']['verified'] is False,'device timestamp never certified')
ok(json.loads(sql(query('start',start,op)).stdout)==first,'offline start exact replay')
error(query('start',dict(start,captured_at=stamp(-3599)),op),'PT409','changed captured timestamp conflicts')
entry=str(uuid.uuid4());progress={'id':entry,'work_order_id':ORDER,'session_id':SESSION,'expected_version':1,'quantity':1,'captured_at':stamp(-3500)}
sql(query('record_progress',progress))
error(query('pause',{'id':SESSION,'work_order_id':ORDER,'expected_version':2,'captured_at':stamp(-3550)}),'22023','backwards device chronology rejected')
ok(sql(f"SELECT version FROM public.work_execution_sessions WHERE id='{SESSION}';").stdout.strip()=='2','rejected chronology does not consume a version')
for action,version,seconds in [('pause',2,-3480),('resume',3,-3300),('finish',4,-3180)]:sql(query(action,{'id':SESSION,'work_order_id':ORDER,'expected_version':version,'captured_at':stamp(seconds)}))
r=json.loads(sql(f"SELECT public.read_work_execution_device('{ORG}','{WORKER}',true,'execution','{ORDER}',NULL);").stdout)
ok(r['items'][0]['device_declared_seconds']==240,'device-declared closed intervals exclude pause')
ok(r['items'][0]['elapsed_seconds']<30,'server clock remains separate from device claim')
ok(r['items'][0]['state']=='completed','offline lifecycle completes after ordered replay')
r=json.loads(sql(f"SELECT public.read_work_execution_device('{ORG}','{WORKER}',true,'progress','{ORDER}',NULL);").stdout)
ok(r['items'][0]['device_captured_at'] is not None and r['items'][0]['device_clock_verified'] is False,'progress capture timestamp remains unverified')
error(f"SELECT public.read_work_execution_device('{ORG}','{OTHER}',true,'execution','{ORDER}',NULL);",'P0002','unassigned tracker cannot read device chronology')
for role in ['anon','authenticated','service_role']:error(f'SET ROLE {role}; SELECT * FROM public.work_device_events;','42501',role+' direct device event access denied')
for role in ['anon','authenticated']:error('SET ROLE '+role+'; '+query('start',start,op),'42501',role+' offline writer RPC denied')
ok(sql(f"SELECT count(*) FROM public.work_device_events WHERE session_id='{SESSION}';").stdout.strip()=='5','one device event per accepted operation')
print(json.dumps({'passed':len(checks),'checks':checks},indent=2))
