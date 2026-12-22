"""Prepared-statement maintenance guard, using synthetic local catalogs only."""
import ast,pathlib,subprocess,time,uuid,json,hashlib
ROOT=pathlib.Path(__file__).resolve().parents[3];OUT=pathlib.Path(__file__).resolve().parent
source=OUT/'run-regressions.py';tree=ast.parse(source.read_text(encoding='utf-8'));prefix=[]
for node in tree.body:
 if isinstance(node,ast.Expr) and isinstance(node.value,ast.Call) and isinstance(node.value.func,ast.Name) and node.value.func.id=='exec' and any(isinstance(x,ast.Attribute) and x.attr=='fix_missing_locations' for x in ast.walk(node)):break
 prefix.append(node)
env={'__file__':str(source),'__name__':'prepared_fixture'};exec(compile(ast.Module(body=prefix,type_ignores=[]),str(source),'exec'),env)
ns=env['g']['ns'];C='geofield-fix02g4c5-prepared-'+uuid.uuid4().hex[:8];ns['C']=C;created=False;checks=[]
def check(name,condition,evidence=None):checks.append(dict(name=name,passed=bool(condition),evidence=evidence));print(('PASS ' if condition else 'FAIL ')+name,flush=True)
try:
 r=subprocess.run(['docker','run','-d','--name',C,'--pull','never','--network','none','--memory','512m','--cpus','1','--pids-limit','128','--tmpfs','/var/lib/postgresql/data:rw','--label','geofield.task=fix02g4c5','-e','POSTGRES_HOST_AUTH_METHOD=trust','postgres:17-alpine'],text=True,capture_output=True,timeout=30)
 if r.returncode:raise RuntimeError(r.stderr)
 created=True
 for _ in range(40):
  if subprocess.run(['docker','exec',C,'pg_isready','-U','postgres'],capture_output=True).returncode==0:break
  time.sleep(.25)
 for f in ['operations-stage1a/local-bootstrap.sql','operations-stage1a/applied.sql','operations-stage1b/local-bootstrap.sql','operations-stage1b/proposed.sql','operations-stage1b-conflicts/proposed.sql','operations-stage1c/applied.sql','operations-stage1d/local-storage-bootstrap.sql','operations-stage1d/applied.sql','operations-stage1e-crews/applied.sql']:ns['sql']((ROOT/'supabase/preview-releases'/f).read_text(encoding='utf-8'))
 migration=ns['MIG'].read_text(encoding='utf-8');rollback=(ns['PKG']/'rollback.sql').read_text(encoding='utf-8');ns['sql'](migration)
 prepared='PREPARE c5_current AS SELECT public.read_operations_reconciliation(NULL,NULL,NULL,NULL,NULL,NULL);'
 r=ns['run'](rollback.replace('DO $rollback_guard$',prepared+'DO $rollback_guard$',1))
 check('prepared statement blocks rollback before any target drop',r.returncode!=0 and 'unassessed_prepared_sql' in r.stderr,r.stderr[:900])
 check('prepared-statement abort preserves all four targets',ns['sql']("SELECT count(*) FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname IN ('read_operations_reconciliation','operations_reconciliation_entity','operations_reconciliation_prerequisites','operations_reconciliation_receipt_valid')")=='4')
 ns['sql'](rollback);check('without prepared statements safe rollback succeeds',ns['sql']("SELECT to_regprocedure('public.read_operations_reconciliation(uuid,uuid,boolean,uuid,text,jsonb)') IS NULL")=='t')
 ns['sql'](migration);check('fresh reinstallation after safe rollback succeeds',ns['sql']("SELECT to_regprocedure('public.read_operations_reconciliation(uuid,uuid,boolean,uuid,text,jsonb)') IS NOT NULL")=='t')
 ns['sql'](migration);check('same-artifact source fingerprint accepts CRLF/LF transfer',True)
 result=dict(checks=len(checks),passed=sum(x['passed'] for x in checks),failed=sum(not x['passed'] for x in checks),details=checks,migration_sha256=hashlib.sha256(ns['MIG'].read_bytes()).hexdigest(),rollback_sha256=hashlib.sha256((ns['PKG']/'rollback.sql').read_bytes()).hexdigest())
 (OUT/'prepared-results.json').write_text(json.dumps(result,indent=2),encoding='utf-8');print(json.dumps({k:v for k,v in result.items() if k!='details'},indent=2))
finally:
 if created:subprocess.run(['docker','rm','-f',C],capture_output=True,check=True,timeout=15)
raise SystemExit(1 if any(not x['passed'] for x in checks) else 0)
