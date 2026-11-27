"""Local isolated PostgreSQL only. Never uses hosted URLs or credentials."""
import concurrent.futures,json,subprocess
CONTAINER='geofield-operations-conflict-pg-20261127'
ORG='10000000-0000-4000-8000-000000000001'
ACTOR='00000000-0000-4000-8000-000000000001'
ORDER='80000000-0000-4000-8000-000000000011'
def sql(query,check=True):
 p=subprocess.run(['docker','exec','-i',CONTAINER,'psql','-X','-qAt','-U','postgres','-v','ON_ERROR_STOP=1','-v','VERBOSITY=verbose'],input=query,text=True,capture_output=True,timeout=25)
 if check and p.returncode:raise RuntimeError(p.stderr)
 return p
def call(action,data,op):
 body=json.dumps(data,separators=(',',':')).replace("'","''")
 return f"SELECT public.save_operations_core('{ORG}','{ACTOR}','{op}','{action}','{body}'::jsonb);"
sql(call('configure',{'enabled':True,'timezone':'UTC'},'a0000000-0000-4000-8000-000000000011'))
sql(call('create_unit',{'id':'70000000-0000-4000-8000-000000000011','code':'items','label':'Items','symbol':'u','dimension':'count','decimal_places':0},'a0000000-0000-4000-8000-000000000012'))
data={'id':ORDER,'activity_id':'20000000-0000-4000-8000-000000000001','unit_id':'70000000-0000-4000-8000-000000000011','title':'Concurrent draft','target_quantity':80}
query=call('save_order',data,'a0000000-0000-4000-8000-000000000013')
with concurrent.futures.ThreadPoolExecutor(2) as pool:results=list(pool.map(lambda _:sql(query),range(2)))
assert json.loads(results[0].stdout)==json.loads(results[1].stdout),'Replay responses differ'
assert sql(f"SELECT count(*) FROM public.work_orders WHERE id='{ORDER}';").stdout.strip()=='1'
assert sql("SELECT count(*) FROM public.operations_events WHERE operation_id='a0000000-0000-4000-8000-000000000013';").stdout.strip()=='1'
data['expected_version']=1
with concurrent.futures.ThreadPoolExecutor(2) as pool:
 futures=[pool.submit(sql,call('save_order',dict(data,title=f'Editor {n}'),f'a0000000-0000-4000-8000-00000000002{n}'),False) for n in range(2)]
 results=[f.result() for f in futures]
assert sorted(p.returncode==0 for p in results)==[False,True],'Version race did not reject one writer'
assert 'PT409' in next(p.stderr for p in results if p.returncode),'Wrong conflict code'
assert sql(f"SELECT version FROM public.work_orders WHERE id='{ORDER}';").stdout.strip()=='2'
print(json.dumps({'parallel_duplicate':'passed; one order, one event, equal responses','parallel_stale_version':'passed; one success, one PT409; version=2'}))
