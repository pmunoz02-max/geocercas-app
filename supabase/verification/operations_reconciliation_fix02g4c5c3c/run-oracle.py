"""Local-only PostgreSQL oracle for a read-only validator audit. Synthetic inputs only."""
import subprocess,json,uuid,time,pathlib,hashlib
OUT=pathlib.Path(__file__).resolve().parent
ROOT=OUT.parents[2]
container='geofield-c5c3c-'+uuid.uuid4().hex[:10]
def docker(*args,input=None):
 r=subprocess.run(['docker',*args],input=input,text=True,encoding='utf-8',capture_output=True,timeout=40)
 if r.returncode:raise RuntimeError(r.stderr)
 return r.stdout.strip()
def literal(s):return "'"+s.replace("'","''")+"'"
cases=[]
def case(kind,value,**extra):cases.append(dict(kind=kind,value=value,**extra))
u='ffffffff-ffff-ffff-ffff-ffffffffffff'
for value in ['0e1073741823','0e1073741824','0e-16383','0e-16384','0.0001e4','0.0001000e2','-0.0001000e2','1.230000e-1','1e131071','1e131072','1e-16383','1.0e-16383','9223372036854775807','9223372036854775808','-0.000','99999999999999.999999']:
 case('number',value)
case('number','1'+'0'*100000+'1',label='interior_zero_run_100000')
base={'id':'00000000-0000-0000-0000-000000000001','progress_id':u,'sha256':'a'*64,'mime_type':'image/jpeg','byte_size':1,'attached_at':'2000-01-01','location':{'n':'__LEX__','padding':''}}
for token in ['0.01e2','0.00000000000001e14','0.1e1','1e0','-0.00e2','0.00010e3','-0.00100e2','1.2300e-2','0.00e131074','0e-16383']:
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
 docker('run','-d','--name',container,'--pull','never','--network','none','--memory','512m','--cpus','1','--pids-limit','128','--tmpfs','/var/lib/postgresql/data:rw','--label','geofield.task=fix02g4c5c3c','-e','POSTGRES_HOST_AUTH_METHOD=trust','postgres:17-alpine');created=True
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

 # Execute only existing writer contracts, inside this disposable synthetic database.
 def sqlrun(query):return docker('exec','-i',container,'psql','-X','-qAt','-U','postgres','-v','ON_ERROR_STOP=1',input=query)
 for name in ['operations-stage1a/local-bootstrap.sql','operations-stage1a/applied.sql','operations-stage1b/local-bootstrap.sql','operations-stage1b/proposed.sql','operations-stage1b-conflicts/proposed.sql','operations-stage1c/applied.sql','operations-stage1d/local-storage-bootstrap.sql','operations-stage1d/applied.sql','operations-stage1e-crews/applied.sql']:
  sqlrun((ROOT/'supabase/preview-releases'/name).read_text(encoding='utf-8'))
 org='10000000-0000-4000-8000-000000000001';owner='00000000-0000-4000-8000-000000000001';worker='00000000-0000-4000-8000-000000000002';activity='20000000-0000-4000-8000-000000000001';person='30000000-0000-4000-8000-000000000001'
 live=[]
 def uid():return str(uuid.uuid4())
 def version(table,iid):return int(sqlrun('SELECT version FROM public.'+table+' WHERE id='+literal(iid)+'::uuid;'))
 def write(action,data,actor=owner,device=False):
  op=uid();runtime=actor==worker
  rpc='save_operations_crew' if action in ['save_crew','set_crew_member','bind_participant_crew'] else 'attach_work_photo' if action=='attach_photo' else 'save_work_execution_device' if device else 'save_work_execution' if action in ['start','pause','resume','finish','record_progress','review_progress'] else 'save_operations_core'
  args=[literal(org),literal(actor)]+([str(runtime).lower()] if rpc in ['save_work_execution','save_work_execution_device','attach_work_photo'] else [])+[literal(op)]+([] if rpc=='attach_work_photo' else [literal(action)])+[literal(json.dumps(data,separators=(',',':')))+'::jsonb']
  response=json.loads(sqlrun('SELECT public.'+rpc+'('+','.join(args)+');'))
  family='W' if rpc=='save_operations_crew' else 'P' if action=='attach_photo' else 'E' if rpc in ['save_work_execution','save_work_execution_device'] else 'C'
  data_sql=literal(json.dumps(data,separators=(',',':')))+'::jsonb'
  base_sql='('+data_sql+"-'captured_at')" if device else data_sql
  preimage="jsonb_build_object('action',"+literal(action)+",'data',"+base_sql+')' if family=='C' else "jsonb_build_object('scope','photo','data',"+base_sql+')' if family=='P' else "jsonb_build_object('scope',"+literal('crew' if family=='W' else 'execution')+",'action',"+literal(action)+",'data',"+base_sql+')'
  scope='org_id='+literal(org)+'::uuid AND actor_id='+literal(actor)+'::uuid AND operation_id='+literal(op)+'::uuid'
  matches=sqlrun("SELECT request_hash=encode(extensions.digest("+preimage+"::text,'sha256'),'hex') FROM public.operations_requests WHERE "+scope+';')=='t'
  if device:
   matches=matches and sqlrun("SELECT request_hash=encode(extensions.digest(jsonb_build_object('action',"+literal(action)+",'data',"+data_sql+")::text,'sha256'),'hex') FROM public.work_device_events WHERE "+scope+';')=='t'
  live.append({'request':{'org_id':org,'operation_id':op,'action':action,'data':data},'rpc':rpc,'ok':response.get('ok') is True,'hash_matches':matches,'family':'D' if device else 'W' if rpc=='save_operations_crew' else 'P' if action=='attach_photo' else 'E' if rpc=='save_work_execution' else 'C'})
 def order():
  iid=uid();write('save_order',{'id':iid,'activity_id':activity,'unit_id':unit,'title':'Audit synthetic','target_quantity':10});return iid
 write('configure',{'enabled':True,'timezone':'UTC'})
 unit=uid();write('create_unit',{'id':unit,'code':'kg','label':'kg','symbol':'kg','dimension':'mass','decimal_places':6})
 write('create_unit',{'id':uid(),'code':'tm','label':'tm','symbol':'tm','dimension':'mass','decimal_places':6})
 oid=order();participant=uid()
 write('set_participant',{'id':oid,'expected_version':version('work_orders',oid),'participant_id':participant,'personal_id':person,'active':True})
 crew=uid();write('save_crew',{'id':crew,'expected_version':0,'name':'Synthetic C3C','active':True})
 write('set_crew_member',{'id':crew,'expected_version':version('work_crews',crew),'personal_id':person,'active':True})
 for target in [crew,None,crew]:write('bind_participant_crew',{'id':participant,'crew_id':target,'expected_version':version('work_orders',oid)})
 for active in [False,True]:write('set_participant',{'id':oid,'expected_version':version('work_orders',oid),'participant_id':participant,'personal_id':person,'active':active})
 write('publish',{'id':oid,'expected_version':version('work_orders',oid)})
 session=uid();write('start',{'id':session,'work_order_id':oid,'participant_id':participant},worker)
 for action in ['pause','resume']:write(action,{'id':session,'work_order_id':oid,'expected_version':version('work_execution_sessions',session)},worker)
 progress=uid();write('record_progress',{'id':progress,'work_order_id':oid,'session_id':session,'expected_version':version('work_execution_sessions',session),'quantity':2,'note':'Synthetic'},worker)
 photo=uid();at=sqlrun('SELECT clock_timestamp()::text;');path=org+'/'+progress+'/'+photo+'/'+'a'*64+'.png'
 sqlrun("INSERT INTO storage.objects(bucket_id,name) VALUES('operations-evidence',"+literal(path)+');')
 write('attach_photo',{'id':photo,'progress_id':progress,'sha256':'a'*64,'mime_type':'image/png','byte_size':8,'attached_at':at,'location':{'legacy':[None,1,'original']}},worker)
 write('review_progress',{'id':progress,'work_order_id':oid,'expected_version':version('work_progress_entries',progress),'status':'approved','approved_quantity':1,'review_note':'Synthetic partial'})
 write('finish',{'id':session,'work_order_id':oid,'expected_version':version('work_execution_sessions',session)},worker)
 write('set_crew_member',{'id':crew,'expected_version':version('work_crews',crew),'personal_id':person,'active':False})
 write('save_crew',{'id':crew,'expected_version':version('work_crews',crew),'name':'Synthetic C3C','active':False})
 oid2=order();write('cancel',{'id':oid2,'expected_version':1});write('archive',{'id':oid2,'expected_version':2})
 oid3=order();part3=uid();write('set_participant',{'id':oid3,'expected_version':1,'participant_id':part3,'personal_id':person,'active':True});write('publish',{'id':oid3,'expected_version':2})
 session3=uid()
 for action in ['start','pause','resume','record_progress','finish']:
  captured=sqlrun("SELECT (clock_timestamp()-interval '1 second')::text;")
  data={'id':session3,'work_order_id':oid3,'captured_at':captured}
  if action=='start':data['participant_id']=part3
  else:data['expected_version']=version('work_execution_sessions',session3)
  if action=='record_progress':data.update(id=uid(),session_id=session3,quantity=0.25,note='Device synthetic')
  write(action,data,worker,True)
 assert len(set(c['request']['action'] for c in live))==17
 (OUT/'writer-contracts.json').write_text(json.dumps({'postgres_version':'17.11','cases':live},indent=2),encoding='utf-8')
 result={'postgres_version':docker('exec',container,'psql','-X','-qAt','-U','postgres','-c','SHOW server_version;'),'cases':cases,'implementation_sha256':hashlib.sha256((ROOT/'server/operations/reconciliationValidation.js').read_bytes()).hexdigest()}
 (OUT/'oracle-results.json').write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf-8')
 print(json.dumps({'oracle_cases':len(cases),'postgres_version':result['postgres_version'],'implementation_sha256':result['implementation_sha256']}))
finally:
 if created:docker('rm','-f',container)
