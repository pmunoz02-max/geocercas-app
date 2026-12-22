"""Synthetic, local-only PostgreSQL 17.11 JSONB hash round-trip oracle."""
import pathlib,subprocess,json,uuid,time
OUT=pathlib.Path(__file__).resolve().parent
C='geofield-json-5c4-'+uuid.uuid4().hex[:10]
def run(*args,input=None):
 r=subprocess.run(['docker',*args],input=input,text=True,encoding='utf-8',capture_output=True,timeout=30)
 if r.returncode:raise RuntimeError(r.stderr)
 return r.stdout.strip()
def lit(s):return "'"+s.replace("'","''")+"'"
created=False
try:
 run('run','-d','--pull','never','--name',C,'--network','none','--memory','512m','--cpus','1','--pids-limit','128','--tmpfs','/var/lib/postgresql/data:rw','--label','geofield.task=json5c4','-e','POSTGRES_HOST_AUTH_METHOD=trust','postgres:17-alpine');created=True
 for _ in range(120):
  logs=subprocess.run(['docker','logs',C],text=True,capture_output=True)
  ready=subprocess.run(['docker','exec',C,'pg_isready','-U','postgres'],capture_output=True).returncode==0
  if ready and 'init process complete' in logs.stdout+logs.stderr:break
  time.sleep(.2)
 else:raise RuntimeError('local postgres unavailable')
 cases=json.loads((OUT/'hash-inputs.json').read_text(encoding='utf-8'))
 sql="""
 CREATE EXTENSION pgcrypto;
 CREATE FUNCTION pg_temp.h(f text,a text,d jsonb) RETURNS text LANGUAGE SQL IMMUTABLE AS $$
 SELECT encode(digest((CASE f WHEN 'C' THEN jsonb_build_object('action',a,'data',d) WHEN 'W' THEN jsonb_build_object('scope','crew','action',a,'data',d) WHEN 'E' THEN jsonb_build_object('scope','execution','action',a,'data',d) WHEN 'D' THEN jsonb_build_object('action',a,'data',d) WHEN 'P' THEN jsonb_build_object('scope','photo','data',d) END)::text,'sha256'),'hex');$$;
 """
 values=','.join('('+str(i)+','+lit(c['family'])+','+lit(c['action'])+','+lit(c['data'])+'::jsonb,'+lit(c['body'])+'::jsonb)' for i,c in enumerate(cases))
 sql+="SELECT jsonb_agg(jsonb_build_object('index',i,'family',f,'before',pg_temp.h(f,a,d),'after',pg_temp.h(f,a,b->'p_data'),'equal',pg_temp.h(f,a,d)=pg_temp.h(f,a,b->'p_data'),'device_base_equal',CASE WHEN f='D' THEN pg_temp.h('E',a,d-'captured_at')=pg_temp.h('E',a,(b->'p_data')-'captured_at') ELSE NULL END,'data_text',(b->'p_data')::text) ORDER BY i) FROM (VALUES "+values+") AS v(i,f,a,d,b);"
 result=json.loads(run('exec','-i',C,'psql','-X','-qAt','-U','postgres','-v','ON_ERROR_STOP=1',input=sql))
 assert all(r['equal'] and r['device_base_equal'] is not False for r in result)
 assert result[0]['before']!=result[5]['before']!=result[6]['before']
 assert result[5]['before']==result[7]['before']
 version=run('exec',C,'psql','-X','-qAt','-U','postgres','-c','SHOW server_version;')
 assert version=='17.11',version
 (OUT/'hash-results.json').write_text(json.dumps({'postgres_version':version,'cases':result,'scale_difference_verified':True,'canonical_exponent_equivalence_verified':True},indent=2),encoding='utf-8')
 print(json.dumps({'postgres_version':version,'cases':len(result),'all_hashes_equal':True,'scale_controls':True}))
finally:
 if created:run('rm','-f',C)
