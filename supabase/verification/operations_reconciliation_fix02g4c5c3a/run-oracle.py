"""Local-only PostgreSQL oracle for a read-only validator audit. Synthetic inputs only."""
import subprocess,json,uuid,time,pathlib,hashlib
OUT=pathlib.Path(__file__).resolve().parent
ROOT=OUT.parents[2]
container='geofield-c5c3a-'+uuid.uuid4().hex[:10]
def docker(*args,input=None):
 r=subprocess.run(['docker',*args],input=input,text=True,encoding='utf-8',capture_output=True,timeout=40)
 if r.returncode:raise RuntimeError(r.stderr)
 return r.stdout.strip()
def literal(s):return "'"+s.replace("'","''")+"'"
cases=[]
def case(kind,value,**extra):cases.append(dict(kind=kind,value=value,**extra))
u='ffffffff-ffff-ffff-ffff-ffffffffffff'
for value in [u,u.upper(),u.replace('-',''),'{'+u+'}','ffff-ffff-ffff-ffff-ffff-ffff-ffff-ffff','0'*32,u+'\n',u+'\r',u+'\u2028',u+'\u2029',' '+u,u+'-','{'+u,u+'}',u+'\t']:
 case('uuid',value)
for value in ['kg','kg\n','kg\r','a'*40,'a'*41,'a_1']:
 case('unit_code',value)
for value in ['a'*64,'a'*64+'\n','a'*64+'\r','A'*64]:case('sha',value)
for value in ['1','1.0','1.00e2','1.2e1','0.01e2','0.00000000000001e14','9223372036854775807','9223372036854775808','-9223372036854775808','-9223372036854775809','0','-0','0e131071','0e131072','0e200000','0.0e131073','0e-16384','1e131071','1e131072','1e-16383','1e-16384','99999999999999.999999','100000000000000','0.000001','0.0000001','1.2345670','32767','32768']:
 case('number',value)
for value in ['1',' +1 ','1.0','9223372036854775807','9223372036854775808','-9223372036854775808','1\n']:case('bigint_text',value)
base={'id':'00000000-0000-0000-0000-000000000001','progress_id':u,'sha256':'a'*64,'mime_type':'image/jpeg','byte_size':1,'attached_at':'2000-01-01','location':{'n':'__LEX__','padding':''}}
for token in ['0.01e2','0.00000000000001e14','0.1e1','1e0','-0.00e2']:
 raw=json.dumps(base,separators=(',',':')).replace('"__LEX__"',token)
 # psql computes the exact jsonb size, then fixture padding reaches its limit.
 case('jsonb_size',raw,token=token,target=60000)
created=False
sql=r"""
CREATE FUNCTION pg_temp.audit(kind text,value text) RETURNS jsonb LANGUAGE plpgsql AS $$
DECLARE j jsonb;n numeric;txt text;r jsonb;b bigint;s smallint;
BEGIN
 IF kind='uuid' THEN RETURN jsonb_build_object('ok',true,'canonical',value::uuid::text); END IF;
 IF kind='unit_code' THEN RETURN jsonb_build_object('ok',value~'^[a-z][a-z0-9_]{0,39}$'); END IF;
 IF kind='sha' THEN RETURN jsonb_build_object('ok',value~'^[a-f0-9]{64}$'); END IF;
 IF kind='bigint_text' THEN b:=value::bigint;RETURN jsonb_build_object('ok',true,'value',b::text);END IF;
 j:=value::jsonb;
 IF kind='jsonb_size' THEN RETURN jsonb_build_object('ok',true,'bytes',octet_length(j::text));END IF;
 IF jsonb_typeof(j)<>'number' THEN RETURN jsonb_build_object('ok',false);END IF;
 txt:=j#>>'{}';n:=txt::numeric;
 r:=jsonb_build_object('ok',true,'text_length',length(txt),'text',CASE WHEN length(txt)<200 THEN txt ELSE NULL END,'quantity_valid',n>0 AND n<1e14 AND n=round(n,6));
 BEGIN b:=txt::bigint;r:=r||jsonb_build_object('bigint_ok',true,'bigint',b::text);EXCEPTION WHEN OTHERS THEN r:=r||jsonb_build_object('bigint_ok',false);END;
 BEGIN s:=txt::smallint;r:=r||jsonb_build_object('smallint_ok',true);EXCEPTION WHEN OTHERS THEN r:=r||jsonb_build_object('smallint_ok',false);END;
 RETURN r;
EXCEPTION WHEN OTHERS THEN RETURN jsonb_build_object('ok',false,'sqlstate',SQLSTATE);
END $$;
"""
try:
 docker('run','-d','--name',container,'--pull','never','--network','none','--memory','512m','--cpus','1','--pids-limit','128','--tmpfs','/var/lib/postgresql/data:rw','--label','geofield.task=fix02g4c5c3a','-e','POSTGRES_HOST_AUTH_METHOD=trust','postgres:17-alpine');created=True
 for _ in range(120):
  logs=subprocess.run(['docker','logs',container],text=True,capture_output=True)
  initialized='init process complete' in (logs.stdout+logs.stderr)
  r=subprocess.run(['docker','exec',container,'pg_isready','-U','postgres'],capture_output=True)
  if initialized and r.returncode==0:break
  time.sleep(.2)
 else:raise RuntimeError('local PostgreSQL did not finish initialization')
 query=sql+'\nSELECT jsonb_agg(pg_temp.audit(kind,value) ORDER BY idx) FROM (VALUES '+','.join('('+str(i)+','+literal(c['kind'])+','+literal(c['value'])+')' for i,c in enumerate(cases))+') AS x(idx,kind,value);'
 output=docker('exec','-i',container,'psql','-X','-qAt','-U','postgres','-v','ON_ERROR_STOP=1',input=query)
 answers=json.loads(output)
 for c,a in zip(cases,answers):
  c['postgres']=a
  if c['kind']=='jsonb_size':c['padding']=c['target']-a['bytes']
 size_cases=[c for c in cases if c['kind']=='jsonb_size']
 padded=[]
 for c in size_cases:
  variants=[]
  for delta in [-1,0,1]:
   raw=c['value'].replace('\"padding\":\"\"','\"padding\":\"'+'x'*(c['padding']+delta)+'\"')
   padded.append(raw);variants.append({'delta':delta})
  c['variants']=variants
 size_query=sql+'\nSELECT jsonb_agg(pg_temp.audit(\"kind\",\"value\") ORDER BY idx) FROM (VALUES '+','.join('('+str(i)+',\'jsonb_size\','+literal(raw)+')' for i,raw in enumerate(padded))+') AS x(idx,kind,value);'
 sizes=json.loads(docker('exec','-i',container,'psql','-X','-qAt','-U','postgres','-v','ON_ERROR_STOP=1',input=size_query))
 for i,c in enumerate(size_cases):
  for j,variant in enumerate(c['variants']):variant['postgres']=sizes[i*3+j]
 result={'postgres_version':docker('exec',container,'psql','-X','-qAt','-U','postgres','-c','SHOW server_version;'),'cases':cases,'implementation_sha256':hashlib.sha256((ROOT/'server/operations/reconciliationValidation.js').read_bytes()).hexdigest()}
 (OUT/'oracle-results.json').write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf-8')
 print(json.dumps({'oracle_cases':len(cases),'postgres_version':result['postgres_version'],'implementation_sha256':result['implementation_sha256']}))
finally:
 if created:docker('rm','-f',container)
