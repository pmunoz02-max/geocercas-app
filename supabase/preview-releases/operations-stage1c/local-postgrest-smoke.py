"""HTTP transport tests using PostgREST 14.1 inside the isolated local namespace."""
import json,subprocess,time,uuid,base64,hmac,hashlib
C='geofield-stage1c-local';ORG='10000000-0000-4000-8000-000000000001';OWNER='00000000-0000-4000-8000-000000000001';WORKER='00000000-0000-4000-8000-000000000002';SECOND='00000000-0000-4000-8000-000000000004';ORDER='80000000-0000-4000-8000-000000000031';SESSION='b0000000-0000-4000-8000-000000000031';ENTRY='c0000000-0000-4000-8000-000000000031'
def sql(q):
 p=subprocess.run(['docker','exec','-i',C,'psql','-X','-qAt','-U','postgres','-v','ON_ERROR_STOP=1'],input=q,text=True,capture_output=True,timeout=15);assert p.returncode==0,p.stderr;return p.stdout.strip()
# Synthetic local JWT only; never accepted by any hosted project.
def b64(v):return base64.urlsafe_b64encode(v).rstrip(b'=').decode()
header=b64(b'{"alg":"HS256","typ":"JWT"}')
payload=b64(json.dumps({'role':'service_role','exp':int(time.time())+600}).encode())
unsigned=header+'.'+payload
token=unsigned+'.'+b64(hmac.new(b'geofield-stage1c-local-only-secret-00000000',unsigned.encode(),hashlib.sha256).digest())
results=[]
def http(name,rpc,body,status):
 start=time.monotonic();p=subprocess.run(['docker','exec',C,'wget','-S','-O','-','-T','8','--header','Authorization: Bearer '+token,'--header','Content-Type: application/json','--post-data',json.dumps(body),'http://127.0.0.1:3000/rpc/'+rpc],capture_output=True,text=True,timeout=12);elapsed=time.monotonic()-start
 assert 'HTTP/1.1 '+str(status)+' ' in p.stderr,(name,p.stderr)
 assert elapsed<5,(name,elapsed)
 results.append({'check':name,'status':status,'seconds':round(elapsed,3)})
 return json.loads(p.stdout) if status==200 else None
base={'p_org':ORG,'p_actor':WORKER,'p_runtime':True}
read=http('own progress read','read_work_execution',dict(base,p_mode='progress',p_id=ORDER,p_cursor=None),200)
assert read['totals']['declared']==12.25 and read['totals']['approved']==10
http('stale session version','save_work_execution',dict(base,p_operation=str(uuid.uuid4()),p_action='finish',p_data={'id':SESSION,'work_order_id':ORDER,'expected_version':1}),409)
op=sql(f"SELECT operation_id FROM public.operations_events WHERE entity_id='{ORDER}' AND action='execution:record_progress' AND actor_id='{WORKER}';")
http('changed progress replay','save_work_execution',dict(base,p_operation=op,p_action='record_progress',p_data={'id':ENTRY,'work_order_id':ORDER,'session_id':SESSION,'expected_version':3,'quantity':1}),409)
http('another participant cannot mutate','save_work_execution',dict(base,p_actor=SECOND,p_operation=str(uuid.uuid4()),p_action='finish',p_data={'id':SESSION,'work_order_id':ORDER,'expected_version':5}),403)
http('tracker cannot review','save_work_execution',dict(base,p_operation=str(uuid.uuid4()),p_action='review_progress',p_data={'id':ENTRY,'work_order_id':ORDER,'expected_version':2,'status':'approved','approved_quantity':1}),403)
self_session=json.loads(sql(f"SELECT to_jsonb(s) FROM public.work_execution_sessions s WHERE actor_id='{OWNER}';"))
body=dict(base,p_actor=OWNER,p_runtime=False,p_operation=str(uuid.uuid4()),p_action='pause',p_data={'id':self_session['id'],'work_order_id':self_session['work_order_id'],'expected_version':self_session['version']})
first=http('verified own supervisor participant pause','save_work_execution',body,200)
assert first['session']['state']=='paused'
assert first==http('pause replay','save_work_execution',body,200)
print(json.dumps({'transport':'PostgREST 14.1 isolated','passed':len(results),'checks':results},indent=2))
