"""537 unchanged checks plus diagnostics and conservative rollback regressions.
PostgreSQL local only. Raw-protocol requirements are tested without hiding their limitations.
"""
import ast,pathlib,hashlib,json,copy,uuid,subprocess,time,sys
ROOT=pathlib.Path(__file__).resolve().parents[3];OUT=pathlib.Path(__file__).resolve().parent
SOURCE=ROOT/'supabase/verification/operations_reconciliation_fix02g4c4/run-regressions.py'
originals=json.loads((OUT/'existing-test-checksums.json').read_text(encoding='utf-8'))
for f,h in originals.items():assert hashlib.sha256((ROOT/f).read_bytes()).hexdigest()==h
module=ast.parse(SOURCE.read_text(encoding='utf-8'));prefix=[]
for node in module.body:
 if isinstance(node,ast.Expr) and isinstance(node.value,ast.Call) and isinstance(node.value.func,ast.Name) and node.value.func.id=='exec' and any(isinstance(x,ast.Attribute) and x.attr=='fix_missing_locations' for x in ast.walk(node)):break
 prefix.append(node)
c4={'__file__':str(SOURCE),'__name__':'unchanged_4c4'}
exec(compile(ast.Module(body=prefix,type_ignores=[]),str(SOURCE),'exec'),c4)
c4['OUT']=OUT;c4['c3']['OUT']=OUT;c4['c3']['env']['OUT']=OUT;g=c4['g'];g['BASE']=OUT;g['C']='geofield-fix02g4c5-'+uuid.uuid4().hex[:10];g['ns']['C']=g['C'];checks=[]
def check(name,condition,evidence=None,limitation=False):
 checks.append(dict(name=name,passed=bool(condition),evidence=evidence,platform_limitation=limitation));print(('PASS ' if condition else 'FAIL ')+name,flush=True)
def regressions():
 ns=g['ns'];sql=ns['sql'];run=ns['run'];lit=ns['lit'];js=ns['js'];read=ns['safe_read'];uid=ns['uid'];cases=ns['cases']
 device=next(c for c in cases if 'captured_at' in c['data']);photo=next(c for c in cases if c['action']=='attach_photo');unit=next(c for c in cases if c['action']=='create_unit');core=next(c for c in cases if c['action']=='configure')
 signature='public.read_operations_reconciliation(uuid,uuid,boolean,uuid,text,jsonb)';migration=ns['MIG'].read_text(encoding='utf-8');rollback=(ns['PKG']/'rollback.sql').read_text(encoding='utf-8');preflight=(pathlib.Path(__file__).resolve().parent/'rollback-preflight.sql').read_text(encoding='utf-8')
 # Capture individual server diagnostics without pretending PG_EXCEPTION_CONTEXT is an RPC payload field.
 fields="GET STACKED DIAGNOSTICS code=RETURNED_SQLSTATE,msg=MESSAGE_TEXT,det=PG_EXCEPTION_DETAIL,hnt=PG_EXCEPTION_HINT,sch=SCHEMA_NAME,tbl=TABLE_NAME,col=COLUMN_NAME,dt=PG_DATATYPE_NAME,con=CONSTRAINT_NAME,ctx=PG_EXCEPTION_CONTEXT;RETURN jsonb_build_object('code',code,'message',msg,'detail',det,'hint',hnt,'schema',sch,'table',tbl,'column',col,'datatype',dt,'constraint',con,'context',ctx);"
 diag="CREATE FUNCTION pg_temp.c5_diagnostics(q text) RETURNS jsonb LANGUAGE plpgsql AS $diag$DECLARE code text;msg text;det text;hnt text;sch text;tbl text;col text;dt text;con text;ctx text;BEGIN EXECUTE q;RETURN jsonb_build_object('code','00000');EXCEPTION WHEN query_canceled OR assert_failure THEN "+fields+' WHEN OTHERS THEN '+fields+'END $diag$;'
 def diagnostic(c=None,q=None,prefix=''):
  query=q or ('SELECT '+ns['query'](c))
  return json.loads(sql('BEGIN;'+prefix+diag+'SELECT pg_temp.c5_diagnostics('+lit(query)+');ROLLBACK;'))
 def public_clean(r,expected,message):
  return r['code']==expected and r['message']==message and all(not r.get(k) for k in ['detail','hint','schema','table','column','datatype','constraint'])
 bad_cases=[]
 for label,value in [('invalid date','C5_SECRET_NOT_A_TIMESTAMP'),('date overflow','2026-99-99T00:00:00Z'),('infinite date','infinity'),('negative infinite date','-infinity')]:bad_cases.append((label,{**device,'data':{**device['data'],'captured_at':value}}))
 bad_cases += [('invalid UUID',{**unit,'data':{**unit['data'],'id':'C5_SECRET_BAD_UUID'}}),('unknown action',{**core,'action':'C5_SECRET_UNKNOWN_ACTION'}),('array payload',{**core,'data':[]}),('unknown field',{**core,'data':{**core['data'],'C5_SECRET_FIELD':'x'}}),('photo invalid date',{**photo,'data':{**photo['data'],'attached_at':'C5_SECRET_DATE'}}),('photo null date',{**photo,'data':{**photo['data'],'attached_at':None}}),('fractional version',{**device,'action':'pause','data':{'id':device['data']['id'],'work_order_id':device['data']['work_order_id'],'expected_version':'1.2'}}),('version overflow',{**device,'action':'pause','data':{'id':device['data']['id'],'work_order_id':device['data']['work_order_id'],'expected_version':10**90}})]
 for label,c in bad_cases:
  r=diagnostic(c);check(label+' normalized public diagnostics',public_clean(r,'22023','invalid_request'),{k:v for k,v in r.items() if k!='context'})
  check(label+' cannot become successful absent evidence',r['code']!='00000')
 # Auth remains auth, not malformed-input or evidence absence, with safe public diagnostic fields.
 r=diagnostic({**device,'actor':ns['B']});check('authorization SQLSTATE and safe domain message retained',public_clean(r,'42501','forbidden'),{k:v for k,v in r.items() if k!='context'})
 # Unexpected internal errors keep their original SQLSTATE and never become not_found/unknown successes.
 helper='public.operations_reconciliation_prerequisites(uuid,uuid,text,jsonb)'
 for code in ['XX001','40001','57014','P0004']:
  injected="CREATE OR REPLACE FUNCTION public.operations_reconciliation_prerequisites(p_org uuid,p_actor uuid,p_action text,p_data jsonb) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path='' AS $fault$BEGIN RAISE EXCEPTION USING ERRCODE="+lit(code)+",MESSAGE='C5_SECRET_INTERNAL',DETAIL='C5_SECRET_DETAIL',HINT='C5_SECRET_HINT',TABLE='C5_SECRET_TABLE';END $fault$;"
  r=diagnostic(core,prefix=injected);check('unexpected '+code+' preserved without sensitive public diagnostics',public_clean(r,code,'reconciliation_unavailable'),{k:v for k,v in r.items() if k!='context'})
 # These are intentionally strong boundary requirements. PostgreSQL itself supplies context and
 # parses typed arguments before entering PL/pgSQL. They must not be silently marked satisfied.
 raw=run('SELECT '+ns['query'](bad_cases[0][1]))
 check('raw protocol omits internal SQL context', 'CONTEXT:' not in raw.stderr and 'read_operations_reconciliation' not in raw.stderr,raw.stderr[:1400],limitation=True)
 typed=ns['query'](core).replace(lit(core['org']),lit('C5_SECRET_TYPED_UUID'),1)
 r=diagnostic(q='SELECT '+typed)
 check('pre-entry UUID coercion is normalized and redacted',public_clean(r,'22023','invalid_request'),{k:v for k,v in r.items() if k!='context'},limitation=True)
 # Verify all four target routines persist across each blocked rollback, including their definitions/ACLs.
 def routine_snapshot():return sql("SELECT jsonb_agg(jsonb_build_array(oid::regprocedure::text,prosrc,proowner,proacl::text,proconfig,prosecdef,provolatile) ORDER BY oid) FROM pg_proc WHERE oid=ANY(ARRAY['public.read_operations_reconciliation(uuid,uuid,boolean,uuid,text,jsonb)'::regprocedure,'public.operations_reconciliation_entity(uuid,text,uuid)'::regprocedure,'public.operations_reconciliation_prerequisites(uuid,uuid,text,jsonb)'::regprocedure,'public.operations_reconciliation_receipt_valid(uuid,uuid,uuid,text,jsonb,jsonb)'::regprocedure])")
 original=routine_snapshot();before=ns['fingerprint']()
 for create,remove,label in [
  ('CREATE VIEW public.c5_direct AS SELECT '+ns['query'](core)+' AS evidence;','DROP VIEW public.c5_direct;','direct view'),
  ('CREATE FUNCTION public.c5_plpgsql() RETURNS jsonb LANGUAGE plpgsql AS $f$BEGIN RETURN '+ns['query'](core)+';END $f$;','DROP FUNCTION public.c5_plpgsql();','PLpgSQL string body'),
  ('CREATE FUNCTION public.c5_sql() RETURNS jsonb LANGUAGE sql AS $f$SELECT '+ns['query'](core)+'$f$;','DROP FUNCTION public.c5_sql();','SQL string body')]:
  sql(create);r=run(rollback);check(label+' blocks rollback',r.returncode!=0,r.stderr[:600]);check(label+' blocked rollback is atomic',routine_snapshot()==original and ns['fingerprint']()==before);sql(remove)
 # Multi-hop dependencies across schemas and wrappers, including views over views.
 sql('CREATE SCHEMA c5_consumers;CREATE FUNCTION c5_consumers.first() RETURNS jsonb LANGUAGE plpgsql AS $f$BEGIN RETURN '+ns['query'](core)+';END $f$;CREATE FUNCTION c5_consumers.second() RETURNS jsonb LANGUAGE plpgsql AS $f$BEGIN RETURN c5_consumers.first();END $f$;CREATE VIEW public.c5_chain AS SELECT c5_consumers.second() AS evidence;CREATE VIEW public.c5_outer AS SELECT * FROM public.c5_chain;')
 r=run(rollback);check('cross-schema multi-hop PLpgSQL/SQL/view consumers block rollback',r.returncode!=0 and routine_snapshot()==original)
 evidence=sql(preflight);check('preflight identifies direct and indirect consumers',all(name in evidence for name in ['c5_consumers.first','c5_consumers.second','c5_outer']),evidence[:1500])
 sql('DROP VIEW public.c5_outer;DROP VIEW public.c5_chain;DROP FUNCTION c5_consumers.second();DROP FUNCTION c5_consumers.first();DROP SCHEMA c5_consumers;')
 # Split dynamic names do not evade conservative uncertainty detection; even unrelated dynamic SQL aborts.
 for body,label in [("BEGIN EXECUTE 'SELECT public.read_operations_'||'reconciliation(NULL,NULL,NULL,NULL,NULL,NULL)';RETURN NULL;END",'split dynamic function name'),("BEGIN EXECUTE 'SELECT 1';RETURN NULL;END",'unrelated unassessed dynamic SQL')]:
  sql('CREATE FUNCTION public.c5_dynamic() RETURNS jsonb LANGUAGE plpgsql AS $f$'+body+'$f$;');r=run(rollback)
  check(label+' aborts conservatively',r.returncode!=0 and routine_snapshot()==original,r.stderr[:700]);sql('DROP FUNCTION public.c5_dynamic();')
 sql("CREATE FUNCTION public.c5_opaque(integer,integer) RETURNS boolean LANGUAGE internal IMMUTABLE AS 'int4eq';")
 r=run(rollback);check('unassessed opaque routine aborts rollback',r.returncode!=0 and routine_snapshot()==original);sql('DROP FUNCTION public.c5_opaque(integer,integer);')
 # Definition drift is not automatically repaired or dropped.
 drift="CREATE OR REPLACE FUNCTION public.operations_reconciliation_entity(p_org uuid,p_kind text,p_id uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path='' AS $f$BEGIN RETURN '{}'::jsonb;END $f$;"
 # Keep the altered definition inside the same rollback transaction; the failed guard rolls it back.
 r=run(rollback.replace('DO $rollback_guard$',drift+'\nDO $rollback_guard$',1))
 check('drifted target definition blocks without repair',r.returncode!=0 and routine_snapshot()==original and 'definition_requires_review' in r.stderr,r.stderr[:700])
 # Same-artifact reinstall leaves OIDs and consumers intact after a blocked reversal.
 sql('CREATE FUNCTION public.c5_keep_consumer() RETURNS jsonb LANGUAGE plpgsql AS $f$BEGIN RETURN '+ns['query'](core)+';END $f$;')
 blocked=run(rollback);sql(migration)
 check('same artifact reinstalls safely while consumer survives',blocked.returncode!=0 and json.loads(sql('SELECT c5_keep_consumer()'))['request']['status']=='confirmed' and routine_snapshot()==original)
 sql('DROP FUNCTION public.c5_keep_consumer();')
 # An independently connected client is an uncertain consumer: do not proceed blindly.
 holder=subprocess.Popen(['docker','exec','-i',g['C'],'psql','-X','-qAt','-U','postgres'],stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True)
 holder.stdin.write("SELECT 'CONNECTED';SELECT pg_sleep(3);\n");holder.stdin.flush();assert holder.stdout.readline().strip()=='CONNECTED'
 r=run(rollback);check('another client blocks rollback rather than assuming quiescence',r.returncode!=0 and routine_snapshot()==original,r.stderr[:700]);holder.stdin.close();holder.wait(timeout=8)
 # With consumers absent, a complete atomic rollback/reinstall preserves business and Storage evidence.
 before=ns['fingerprint']();stored=sql("SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY id),'[]'::jsonb) FROM storage.objects x")
 sql(rollback);check('safe rollback removes exactly four target signatures',sql("SELECT to_regprocedure('public.read_operations_reconciliation(uuid,uuid,boolean,uuid,text,jsonb)') IS NULL")=='t')
 check('safe rollback preserves all history and synthetic Storage',ns['fingerprint']()==before and stored==sql("SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY id),'[]'::jsonb) FROM storage.objects x"))
 sql(migration);check('reinstallation recovers original receipt without resend',read(core)['request']['receipt']==core['response'])
 check('reinstalled private helpers remain closed to service_role',sql("SELECT bool_and(NOT has_function_privilege('service_role',oid,'EXECUTE')) FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname IN ('operations_reconciliation_entity','operations_reconciliation_prerequisites','operations_reconciliation_receipt_valid')")=='t')
 # Partial installation fails closed; rollback of the failed maintenance script restores everything.
 r=run(rollback.replace('DO $rollback_guard$','DROP FUNCTION public.read_operations_reconciliation(uuid,uuid,boolean,uuid,text,jsonb);\nDO $rollback_guard$',1))
 check('partial installation guard aborts atomically',r.returncode!=0 and read(core)['request']['status']=='confirmed',r.stderr[:700])
 for f,h in originals.items():check('existing test file unchanged '+f,hashlib.sha256((ROOT/f).read_bytes()).hexdigest()==h)
 result=dict(checks=len(checks),passed=sum(x['passed'] for x in checks),failed=sum(not x['passed'] for x in checks),details=checks,migration_sha256=hashlib.sha256(ns['MIG'].read_bytes()).hexdigest(),rollback_sha256=hashlib.sha256((ns['PKG']/'rollback.sql').read_bytes()).hexdigest(),remote_sql_executed=False)
 (OUT/'error-rollback-results.json').write_text(json.dumps(result,indent=2),encoding='utf-8');print(json.dumps({k:v for k,v in result.items() if k!='details'},indent=2))
g['run_c5']=regressions
if '--focused' in sys.argv:
 OUT=OUT/'focused';OUT.mkdir(exist_ok=True);g['C']='geofield-fix02g4c5-focused-'+uuid.uuid4().hex[:8];g['ns']['C']=g['C'];C=g['C'];created=False
 try:
  r=subprocess.run(['docker','run','-d','--name',C,'--pull','never','--network','none','--memory','512m','--cpus','1','--pids-limit','128','--tmpfs','/var/lib/postgresql/data:rw','--label','geofield.task=fix02g4c5','-e','POSTGRES_HOST_AUTH_METHOD=trust','postgres:17-alpine'],text=True,capture_output=True,timeout=30)
  if r.returncode:raise RuntimeError(r.stderr)
  created=True
  for _ in range(40):
   if subprocess.run(['docker','exec',C,'pg_isready','-U','postgres'],capture_output=True).returncode==0:break
   time.sleep(.25)
  for f in ['operations-stage1a/local-bootstrap.sql','operations-stage1a/applied.sql','operations-stage1b/local-bootstrap.sql','operations-stage1b/proposed.sql','operations-stage1b-conflicts/proposed.sql','operations-stage1c/applied.sql','operations-stage1d/local-storage-bootstrap.sql','operations-stage1d/applied.sql','operations-stage1e-crews/applied.sql']:g['ns']['sql']((ROOT/'supabase/preview-releases'/f).read_text(encoding='utf-8'))
  source=ROOT/'supabase/verification/operations_reconciliation_fix02g4b/run-adversarial.py';tree=ast.parse(source.read_text());fn=copy.deepcopy(next(x for x in tree.body if isinstance(x,ast.FunctionDef) and x.name=='audit'));body=[]
  for node in fn.body:
   if isinstance(node,ast.Assign) and any(isinstance(x,ast.Name) and x.id=='before' for x in node.targets):break
   body.append(node)
  fn.name='prepare_c5_fixtures';fn.body=body;exec(compile(ast.fix_missing_locations(ast.Module(body=[fn],type_ignores=[])),str(source),'exec'),g['ns']);g['ns']['prepare_c5_fixtures']();regressions()
 finally:
  if created:subprocess.run(['docker','rm','-f',C],capture_output=True,check=True,timeout=15)
 raise SystemExit(1 if any(not x['passed'] for x in checks) else 0)
c4['c3']['env']['suite'].body.append(ast.Expr(value=ast.Call(func=ast.Name(id='run_c5',ctx=ast.Load()),args=[],keywords=[])))
exec(compile(ast.fix_missing_locations(ast.Module(body=[c4['c3']['env']['suite']],type_ignores=[])),str(SOURCE),'exec'),g)
raise SystemExit(1 if g['summary']['failed'] or any(not x['passed'] for x in c4['c3']['env']['newchecks']+c4['c3']['checks']+c4['checks']+checks) else 0)
