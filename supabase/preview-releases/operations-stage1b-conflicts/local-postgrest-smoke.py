"""PostgREST 14 HTTP test, exclusively inside the isolated local container namespace."""
import json,subprocess,time
container='geofield-operations-conflict-pg-20261127'
base={'p_org':'10000000-0000-4000-8000-000000000001','p_actor':'00000000-0000-4000-8000-000000000001','p_action':'save_order'}
data={'id':'80000000-0000-4000-8000-000000000011','activity_id':'20000000-0000-4000-8000-000000000001','unit_id':'70000000-0000-4000-8000-000000000011','title':'Changed request','target_quantity':80}
cases=[('stale_version',dict(base,p_operation='a0000000-0000-4000-8000-000000000099',p_data=dict(data,expected_version=1))),('changed_replay',dict(base,p_operation='a0000000-0000-4000-8000-000000000013',p_data=data))]
results=[]
for name,body in cases:
 start=time.monotonic()
 p=subprocess.run(['docker','exec',container,'wget','-S','-O','-','-T','8','--header','Content-Type: application/json','--post-data',json.dumps(body),'http://127.0.0.1:3000/rpc/save_operations_core'],capture_output=True,text=True,timeout=12)
 elapsed=time.monotonic()-start
 assert 'HTTP/1.1 409 ' in p.stderr, f'{name}: expected HTTP 409, got {p.stderr[:300]}'
 assert elapsed<5,f'{name}: response took {elapsed:.3f}s'
 results.append({'check':name,'status':409,'seconds':round(elapsed,3)})
print(json.dumps({'transport':'PostgREST v14.1 local isolated','results':results}))
