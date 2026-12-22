"""Disposable PostgreSQL17.11 + PostgREST14.1. No remote URLs/DSNs/images/downloads accepted."""
import ast,copy,json,pathlib,subprocess,time,uuid,os,sys,hashlib
ROOT=pathlib.Path(__file__).resolve().parents[3];OUT=pathlib.Path(__file__).resolve().parent
suffix=uuid.uuid4().hex[:8];NET='geofield-c6-'+suffix;PG=NET+'-pg';REST=NET+'-rest';created=[]
SECRET='only-local-synthetic-c6-signing-secret-64-characters-not-production'
def docker(*args,**kw):
 p=subprocess.run(['docker',*args],text=True,capture_output=True,timeout=kw.pop('timeout',60),**kw)
 if p.returncode:raise RuntimeError(p.stderr[:2000])
 return p.stdout.strip()
def sql(q):return docker('exec','-i',PG,'psql','-X','-qAt','-U','postgres','-v','ON_ERROR_STOP=1',input=q,timeout=30)
try:
 docker('network','create','--internal','--label','geofield.task=fix02g4c5c6',NET);created.append(('network',NET))
 created.append(('container',PG));docker('run','-d','--name',PG,'--pull','never','--network',NET,'--network-alias','c6-db','--memory','512m','--cpus','1','--pids-limit','128','--tmpfs','/var/lib/postgresql/data:rw','--label','geofield.task=fix02g4c5c6','-e','POSTGRES_HOST_AUTH_METHOD=trust','postgres:17-alpine')
 for _ in range(60):
  if subprocess.run(['docker','exec',PG,'pg_isready','-U','postgres'],capture_output=True).returncode==0:break
  time.sleep(.25)
 version=sql('SHOW server_version');assert version.startswith('17.11'),version
 for f in ['operations-stage1a/local-bootstrap.sql','operations-stage1a/applied.sql','operations-stage1b/local-bootstrap.sql','operations-stage1b/proposed.sql','operations-stage1b-conflicts/proposed.sql','operations-stage1c/applied.sql','operations-stage1d/local-storage-bootstrap.sql','operations-stage1d/applied.sql','operations-stage1e-crews/applied.sql']:sql((ROOT/'supabase/preview-releases'/f).read_text(encoding='utf8'))
 sql((ROOT/'supabase/migrations/20261221053000_operations_reconciliation_fix02g4a_preview.sql').read_text(encoding='utf8'))
 # Use unchanged writer fixture statements from the original 127-check suite, not its assertions.
 source=ROOT/'supabase/verification/operations_reconciliation_fix02g4a/run-local.py';tree=ast.parse(source.read_text(encoding='utf8'));prefix=[]
 for node in tree.body:
  if isinstance(node,ast.Try):break
  prefix.append(node)
 ns={'__file__':str(source),'__name__':'c6_fixture'};exec(compile(ast.Module(body=prefix,type_ignores=[]),str(source),'exec'),ns)
 ns['CONTAINER']=PG
 suite=next(n for n in tree.body if isinstance(n,ast.FunctionDef) and n.name=='tests');body=[];taking=False
 for node in suite.body:
  if isinstance(node,ast.Expr) and isinstance(node.value,ast.Call) and isinstance(node.value.func,ast.Name) and node.value.func.id=='write':taking=True
  if taking:
   if isinstance(node,ast.Assign) and any(isinstance(x,ast.Name) and x.id=='baseline' for x in node.targets):break
   body.append(copy.deepcopy(node))
 exec(compile(ast.fix_missing_locations(ast.Module(body=body,type_ignores=[])),str(source),'exec'),ns)
 org=ns['ORG'];owner=ns['OWNER'];worker=ns['WORKER'];lit=ns['lit'];cases=ns['cases']
 # Real writers receive raw numeric lexemes. Only bootstrap may create business records.
 def rawwrite(action,raw,actor=owner,device=False):
  op=ns['uid']();rpc='save_operations_crew' if action in ['save_crew','set_crew_member'] else 'attach_work_photo' if action=='attach_photo' else 'save_work_execution_device' if device else 'save_work_execution' if action in ['start','record_progress'] else 'save_operations_core'
  args=[lit(org),lit(actor)]+(['false'] if rpc in ['attach_work_photo','save_work_execution','save_work_execution_device'] else [])+[lit(op)]+([] if action=='attach_photo' else [lit(action)])+[lit(raw)+'::jsonb']
  result=sql('SELECT public.'+rpc+'('+','.join(args)+');')
  c=dict(op=op,actor=actor,runtime=False,action=action,data_raw=raw,response_raw=result);cases.append(c);return c
 unit=ns['uid']();rawwrite('create_unit',json.dumps(dict(id=unit,code='precise',label='Precise',symbol='p',dimension='custom',decimal_places=6)).replace('"decimal_places": 6','"decimal_places": 6e0'))
 crew=ns['uid']();rawwrite('save_crew',json.dumps(dict(id=crew,name='Raw numeric crew',active=True,expected_version=0)).replace('"expected_version": 0','"expected_version": 0e+2'))
 order=ns['uid']();rawwrite('save_order',json.dumps(dict(id=order,activity_id=ns['ACTIVITY'],unit_id=unit,title='Precision 5C6',target_quantity=1)).replace('"target_quantity": 1','"target_quantity": 99999999999999.999999'))
 part=ns['uid']();ns['write']('set_participant',dict(id=order,expected_version=1,participant_id=part,personal_id=ns['PERSON'],active=True));ns['write']('publish',dict(id=order,expected_version=2))
 session=ns['uid']();rawwrite('start',json.dumps(dict(id=session,work_order_id=order,participant_id=part)),worker)
 progress=ns['uid']();rawwrite('record_progress',json.dumps(dict(id=progress,work_order_id=order,session_id=session,expected_version=1,quantity=1)).replace('"quantity": 1','"quantity": 90071992547409.123456'),worker)
 progress2=ns['uid']();rawwrite('record_progress',json.dumps(dict(id=progress2,work_order_id=order,session_id=session,expected_version=2,quantity=1,captured_at=ns['datetime'].datetime.now(ns['datetime'].timezone.utc).isoformat())).replace('"quantity": 1','"quantity": 2.000000'),worker,True)
 photo=ns['uid']();raw=json.dumps(dict(id=photo,progress_id=progress,sha256='f'*64,mime_type='image/png',byte_size=1,attached_at='2000-01-01T00:00:00Z',location={'large':0,'precise':0,'zero':0})).replace('"large": 0','"large": 9007199254740993').replace('"precise": 0','"precise": 99999999999999.999999').replace('"zero": 0','"zero": -0.000000e+2')
 sql("INSERT INTO storage.objects(bucket_id,name) VALUES('operations-evidence',"+lit(org+'/'+progress+'/'+photo+'/'+'f'*64+'.png')+')');rawwrite('attach_photo',raw,worker)
 # A real bigint transition above JS safe integer; setup-only version adjustment, original writer thereafter.
 bigorder=ns['uid']();ns['write']('save_order',dict(id=bigorder,activity_id=ns['ACTIVITY'],unit_id=unit,title='Bigint version synthetic',target_quantity=10))
 ns['write']('set_participant',dict(id=bigorder,expected_version=1,participant_id=ns['uid'](),personal_id=ns['PERSON'],active=True))
 sql('UPDATE public.work_orders SET version=9007199254740993 WHERE id='+lit(bigorder))
 rawwrite('publish','{"id":'+json.dumps(bigorder)+',"expected_version":9007199254740993}')
 # Add only minimal local identity tables/roles needed by the actual resolver and SDK.
 sql("CREATE TABLE public.memberships(org_id uuid,user_id uuid,role text,revoked_at timestamptz);INSERT INTO public.memberships SELECT org_id,user_id,role,NULL FROM public.org_members;CREATE TABLE public.tracker_runtime_sessions(org_id uuid,tracker_user_id uuid,access_token_hash text,expires_at timestamptz,revoked_at timestamptz,active boolean);CREATE ROLE c6_authenticator LOGIN NOINHERIT;GRANT anon,authenticated,service_role TO c6_authenticator;GRANT USAGE ON SCHEMA public TO anon,authenticated,service_role;GRANT SELECT ON organizations,memberships,org_members,tracker_runtime_sessions TO service_role;ALTER ROLE service_role SET default_transaction_read_only=on;ALTER ROLE c6_authenticator SET default_transaction_read_only=on;")
 # Numeric/version witnesses prove the transport retains jsonb, not a JS-round-tripped value.
 wire=[]
 for c in cases:
  raw=c.get('data_raw') or json.dumps(c['data'],separators=(',',':'));a=c['action'];family='D' if 'captured_at' in json.loads(raw) else 'P' if a=='attach_photo' else 'W' if a in ['save_crew','set_crew_member','bind_participant_crew'] else 'E' if a in ['start','pause','resume','finish','record_progress','review_progress'] else 'C'
  wire.append(dict(action=a,org=org,actor=c['actor'],operation=c['op'],family=family,data_raw=raw))
 # Store synthetic runtime credentials only; never external tokens.
 runtime='c6-runtime-'+suffix;sql("INSERT INTO tracker_runtime_sessions VALUES("+','.join([lit(org),lit(worker),lit(hashlib.sha256(runtime.encode()).hexdigest()),"now()+interval '1 hour'",'NULL','true'])+')')
 (OUT/'wire-fixtures.json').write_text(json.dumps(wire,indent=2),encoding='utf8')
 created.append(('container',REST));docker('run','-d','--name',REST,'--pull','never','--network',NET,'--network-alias','c6-rest','--memory','256m','--cpus','1','--pids-limit','128','--read-only','--cap-drop','ALL','--security-opt','no-new-privileges','--label','geofield.task=fix02g4c5c6','-e','PGRST_DB_URI=postgres://c6_authenticator@c6-db:5432/postgres','-e','PGRST_DB_SCHEMAS=public','-e','PGRST_DB_ANON_ROLE=anon','-e','PGRST_JWT_SECRET='+SECRET,'-e','PGRST_DB_POOL=3','public.ecr.aws/supabase/postgrest:v14.1')
 port=3000;network=json.loads(docker('network','inspect',NET))[0];assert network['Internal'] is True
 (OUT/'lab-environment.json').write_text(json.dumps(dict(postgres_version=version,postgrest_image='public.ecr.aws/supabase/postgrest:v14.1',network_internal=True,port_bind='none; internal TCP via docker exec nc bridge',downloaded_images=False,real_data=False),indent=2),encoding='utf8')
 env={**os.environ,'C6_PG_CONTAINER':PG,'C6_REST_PORT':str(port),'C6_JWT_SECRET':SECRET,'C6_RUNTIME':runtime}
 node='C:/Program Files/WindowsApps/OpenAI.CodexPrimaryRuntime.v26-1218-836-0_26.1218.836.0_x64__3k8sg7r9htsxt/dependencies/node/bin/node.exe'
 p=subprocess.run([node,'--max-old-space-size=128',str(OUT/'http-integration.mjs')],cwd=ROOT,env=env,text=True,timeout=600)
 if p.returncode:raise SystemExit(p.returncode)
finally:
 errors=[]
 for target in [REST,PG]:
  try:(OUT/(target.rsplit('-',1)[-1]+'-container.log')).write_text(docker('logs','--tail','50',target),encoding='utf8')
  except Exception:pass
 for kind,name in reversed(created):
  try:docker('rm','-f',name) if kind=='container' else docker('network','rm',name)
  except Exception as ex:errors.append(str(ex))
 (OUT/'cleanup.json').write_text(json.dumps({'attempted':created,'errors':errors,'complete':not errors},indent=2),encoding='utf8')
