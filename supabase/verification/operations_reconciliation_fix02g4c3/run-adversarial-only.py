"""Replay the unchanged 70 adversarial assertions on the final SQL proposal only."""
import ast,pathlib,hashlib,json,subprocess,time,uuid
ROOT=pathlib.Path(__file__).resolve().parents[3];OUT=pathlib.Path(__file__).resolve().parent
source=ROOT/'supabase/verification/operations_reconciliation_fix02g4b/run-adversarial.py'
tree=ast.parse(source.read_text());prefix=[]
for node in tree.body:
 if isinstance(node,ast.Assign) and any(isinstance(t,ast.Name) and t.id=='files' for t in node.targets):break
 prefix.append(node)
ns={'__file__':str(source),'__name__':'unchanged_4b'};exec(compile(ast.Module(body=prefix,type_ignores=[]),str(source),'exec'),ns)
C='geofield-fix02g4c3-final-'+uuid.uuid4().hex[:8];ns['C']=C;created=False
before={f:hashlib.sha256((ROOT/f).read_bytes()).hexdigest() for f in json.loads((OUT/'existing-test-checksums.json').read_text())}
artifact_before=hashlib.sha256(ns['MIG'].read_bytes()).hexdigest()
try:
 r=subprocess.run(['docker','run','-d','--name',C,'--pull','never','--network','none','--memory','512m','--cpus','1','--pids-limit','128','--tmpfs','/var/lib/postgresql/data:rw','--label','geofield.task=fix02g4c3','-e','POSTGRES_HOST_AUTH_METHOD=trust','postgres:17-alpine'],text=True,capture_output=True,timeout=30)
 if r.returncode:raise RuntimeError(r.stderr)
 created=True
 for _ in range(40):
  if subprocess.run(['docker','exec',C,'pg_isready','-U','postgres'],capture_output=True).returncode==0:break
  time.sleep(.25)
 for f in ['operations-stage1a/local-bootstrap.sql','operations-stage1a/applied.sql','operations-stage1b/local-bootstrap.sql','operations-stage1b/proposed.sql','operations-stage1b-conflicts/proposed.sql','operations-stage1c/applied.sql','operations-stage1d/local-storage-bootstrap.sql','operations-stage1d/applied.sql','operations-stage1e-crews/applied.sql']:ns['sql']((ROOT/'supabase/preview-releases'/f).read_text())
 result=ns['audit']();assert result['implementation_sha256']==artifact_before==hashlib.sha256(ns['MIG'].read_bytes()).hexdigest()
 assert before=={f:hashlib.sha256((ROOT/f).read_bytes()).hexdigest() for f in before}
 result['original_test_checksums']=before;result['execution_adapter']='Original 70 assertions unchanged; final artifact stable for the entire execution.'
 (OUT/'original-70-results.json').write_text(json.dumps(result,indent=2))
 print(json.dumps({k:v for k,v in result.items() if k not in ['details','original_test_checksums']},indent=2))
finally:
 if created:subprocess.run(['docker','rm','-f',C],capture_output=True,timeout=15,check=True)
raise SystemExit(1 if result['failed'] else 0)
