"""Additional local-only pagination, integrity and rollback guards."""
import concurrent.futures,json,subprocess,uuid
from pathlib import Path
C='geofield-stage1c-local';ORG='10000000-0000-4000-8000-000000000001';OWNER='00000000-0000-4000-8000-000000000001';WORKER='00000000-0000-4000-8000-000000000002';OTHER='00000000-0000-4000-8000-000000000003';ORDER='80000000-0000-4000-8000-000000000031';SESSION='b0000000-0000-4000-8000-000000000031'
checks=[]
def sql(q,check=True):
 p=subprocess.run(['docker','exec','-i',C,'psql','-X','-qAt','-U','postgres','-v','ON_ERROR_STOP=1','-v','VERBOSITY=verbose'],input=q,text=True,capture_output=True,timeout=25)
 if check and p.returncode:raise RuntimeError(p.stderr)
 return p

def ok(v,label):assert v,label;checks.append(label)
def read(actor=OWNER,cursor=None):return f"SELECT public.read_work_execution('{ORG}','{actor}',false,'progress','{ORDER}',{repr(cursor) if cursor else 'NULL'});"
sql(f"INSERT INTO public.work_progress_entries(id,org_id,session_id,declared_quantity,recorded_at) SELECT gen_random_uuid(),'{ORG}','{SESSION}',1,clock_timestamp() FROM generate_series(1,101);")
a=json.loads(sql(read()).stdout);b=json.loads(sql(read(cursor=a['next_cursor'])).stdout)
ok(len(a['items'])==100 and len(b['items'])==3 and b['next_cursor'] is None,'100 item cursor pagination')
ok(len({x['id'] for x in a['items']+b['items']})==103,'no overlap between cursor pages')
ok(a['totals']==b['totals'] and a['totals']['declared']==115.25,'totals cover full visible order')
x=sql(read(actor=OTHER),False);ok(x.returncode!=0 and '42501' in x.stderr,'cross organization reads denied')
x=sql(f"SELECT public.read_work_execution('{ORG}','{OWNER}',true,'progress','{ORDER}',NULL);",False);ok(x.returncode!=0 and '42501' in x.stderr,'runtime read cannot inherit owner role')
x=sql(f"BEGIN; UPDATE public.personal SET user_id='{OWNER}' WHERE id='30000000-0000-4000-8000-000000000001'; "+read(actor=WORKER)+' ROLLBACK;',False);ok(x.returncode!=0 and 'P0002' in x.stderr,'relinked personal cannot expose historical worker sessions')
x=sql(f"UPDATE public.work_execution_sessions SET work_order_id='{ORDER}' WHERE actor_id='{OWNER}';",False);ok(x.returncode!=0 and '23503' in x.stderr,'composite FK prevents mismatched participant and order')
s=json.loads(sql(f"SELECT to_jsonb(s) FROM public.work_execution_sessions s WHERE actor_id='{OWNER}';").stdout)
def call(action,data):return f"SELECT public.save_work_execution('{ORG}','{OWNER}',false,'{uuid.uuid4()}','{action}','{json.dumps(data)}'::jsonb);"
s=json.loads(sql(call('resume',{'id':s['id'],'work_order_id':s['work_order_id'],'expected_version':s['version']})).stdout)['session']
with concurrent.futures.ThreadPoolExecutor(2) as pool:results=list(pool.map(lambda _:sql(call('record_progress',{'id':str(uuid.uuid4()),'work_order_id':s['work_order_id'],'session_id':s['id'],'expected_version':s['version'],'quantity':1}),False),range(2)))
ok(sorted(x.returncode==0 for x in results)==[False,True] and 'PT409' in next(x.stderr for x in results if x.returncode),'concurrent different progress operations allow one writer')
x=sql(Path(__file__).with_name('rollback-empty.sql').read_text(encoding='utf-8-sig'),False);ok(x.returncode!=0 and 'rollback refused' in x.stderr,'rollback refuses populated history')
print(json.dumps({'passed':len(checks),'checks':checks},indent=2))
