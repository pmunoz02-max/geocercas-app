"""Run unchanged 70 behavioral probes against the revised proposal, then targeted regressions.
The old artifact SHA gate belongs to the old release; assertions are executed unchanged.
No remote connection accepted; disposable local PostgreSQL only.
"""
import ast,hashlib,json,pathlib,subprocess,time,uuid,copy
ROOT=pathlib.Path(__file__).resolve().parents[3]
BASE=pathlib.Path(__file__).resolve().parent
SOURCE=ROOT/'supabase/verification/operations_reconciliation_fix02g4b/run-adversarial.py'
baselines=json.loads((BASE/'original-test-checksums.json').read_text())
for f,h in baselines.items():assert hashlib.sha256((ROOT/f).read_bytes()).hexdigest()==h
module=ast.parse(SOURCE.read_text());prefix=[]
for node in module.body:
 if isinstance(node,ast.Assign) and any(isinstance(t,ast.Name) and t.id=='files' for t in node.targets):break
 prefix.append(node)
ns={'__file__':str(SOURCE),'__name__':'unchanged_adversarial_suite'}
exec(compile(ast.Module(body=prefix,type_ignores=[]),str(SOURCE),'exec'),ns)
C='geofield-fix02g4c1-'+uuid.uuid4().hex[:10];ns['C']=C
created=False;checks=[]
def check(name,condition,evidence=None):
 checks.append(dict(name=name,passed=bool(condition),evidence=evidence))
 print(('PASS ' if condition else 'FAIL ')+name,flush=True)
def normalized(x):
 x=copy.deepcopy(x);x.pop('observed_at',None);x.pop('operation_id',None)
 if 'entities' in x:x['entities'][0].pop('id',None)
 return x
def upper_ids(value):
 if isinstance(value,dict):return {k:upper_ids(v) for k,v in value.items()}
 if isinstance(value,list):return [upper_ids(v) for v in value]
 if isinstance(value,str):
  try:return str(uuid.UUID(value)).upper()
  except ValueError:pass
 return value
try:
 r=subprocess.run(['docker','run','-d','--name',C,'--pull','never','--network','none','--memory','512m','--cpus','1','--pids-limit','128','--tmpfs','/var/lib/postgresql/data:rw','--label','geofield.task=fix02g4c1','-e','POSTGRES_HOST_AUTH_METHOD=trust','postgres:17-alpine'],text=True,capture_output=True,timeout=30)
 if r.returncode:raise RuntimeError(r.stderr)
 created=True
 for _ in range(40):
  if subprocess.run(['docker','exec',C,'pg_isready','-U','postgres'],capture_output=True).returncode==0:break
  time.sleep(.25)
 sql=ns['sql'];lit=ns['lit'];js=ns['js'];uid=ns['uid'];fixture=ns['fixture'];read=ns['safe_read']
 for f in ['operations-stage1a/local-bootstrap.sql','operations-stage1a/applied.sql','operations-stage1b/local-bootstrap.sql','operations-stage1b/proposed.sql','operations-stage1b-conflicts/proposed.sql','operations-stage1c/applied.sql','operations-stage1d/local-storage-bootstrap.sql','operations-stage1d/applied.sql','operations-stage1e-crews/applied.sql']:sql((ROOT/'supabase/preview-releases'/f).read_text())
 result=ns['audit']()
 result['execution_adapter']='Unchanged AST function bodies and all 70 assertions; old artifact-only SHA gate replaced by recorded revised artifact SHA.'
 result['original_test_checksums']=baselines
 (BASE/'original-70-results.json').write_text(json.dumps(result,indent=2))
 cases=ns['cases'];ORG=ns['ORG'];A=ns['A'];B=ns['B']
 # Compare complete public documents, including warnings, prerequisites and ledger metadata.
 for action,kind in [('start','session'),('record_progress','progress'),('attach_photo','photo')]:
  own=next(c for c in cases if c['action']==action and c['actor']==A)
  foreign=next(c for c in cases if c['action']==action and c['actor']==B)
  for existing_operation in [False,True]:
   op=own['operation'] if existing_operation else uid()
   absent=read(own,operation=op,data={**own['data'],'id':uid()})
   hidden=read(own,operation=op,data={**own['data'],'id':foreign['data']['id']})
   check(action+' complete absence/foreign equivalence '+str(existing_operation),normalized(absent)==normalized(hidden),{'absent':normalized(absent),'hidden':normalized(hidden)})
   check(action+' no hidden entity or receipt '+str(existing_operation),hidden.get('entities',[{}])[0].get('exists') is False and hidden.get('request',{}).get('receipt') is None)
  check(action+' foreign parent authorization retained',read(foreign,actor=A).get('error')=='42501')
 # Same actor, different authorized parent also stays opaque; absence must not expose current entity facts.
 own=next(c for c in cases if c['action']=='start' and c['actor']==A and 'captured_at' not in c['data'])
 other=next(c for c in cases if c['action']=='start' and c['actor']==A and c['data']['work_order_id']!=own['data']['work_order_id'])
 op=uid();absent=read(own,operation=op,data={**own['data'],'id':uid()});hidden=read(own,operation=op,data={**own['data'],'id':other['data']['id']})
 check('same actor different order remains opaque',normalized(absent)==normalized(hidden))
 # Exercise typed identity validation across all 17 receipt branches using original-writer evidence.
 unit=next(c['data']['id'] for c in cases if c['action']=='create_unit')
 for action in ['cancel','archive']:
  order=uid();fixture('save_order',dict(id=order,activity_id=ns['ACT'],unit_id=unit,title='4C1 '+action,target_quantity=1));fixture(action,dict(id=order,expected_version=1))
 session=next(c for c in cases if c['action']=='resume' and c['actor']==A)
 fixture('finish',dict(id=session['data']['id'],work_order_id=session['data']['work_order_id'],expected_version=4),actor=A,runtime=True)
 progress=next(c for c in cases if c['action']=='record_progress' and c['actor']==A)
 fixture('review_progress',dict(id=progress['data']['id'],work_order_id=progress['data']['work_order_id'],expected_version=1,status='approved',approved_quantity=2,review_note='4C1 typed identity'),actor=ns['OWNER'])
 actions=set()
 for c in cases:
  if c['action'] in actions:continue
  actions.add(c['action']);data=upper_ids({k:v for k,v in c['data'].items() if k!='captured_at'})
  args=','.join([lit(c['org']),lit(c['actor']),lit(c['operation']),lit(c['action']),js(data),js(upper_ids(c['response']))])
  check('typed UUID receipt '+c['action'],sql('SELECT public.operations_reconciliation_receipt_valid('+args+')')=='t')
 check('all 17 identity branches exercised',len(actions)==17,sorted(actions))
 upper=next(c for c in cases if c['action']=='create_unit' and c['data'].get('code')=='upper_uuid')
 check('original uppercase payload reconciles without rewrite',read(upper)['request']['receipt']==upper['response'])
 lower={**upper['data'],'id':upper['data']['id'].lower()}
 check('semantic UUID equality does not normalize historical hash',read(upper,data=lower)['request']['status']=='payload_mismatch')
 before=ns['fingerprint']();read(upper);check('reader preserves all persisted payload/evidence',before==ns['fingerprint']())
 for f,h in baselines.items():check('original source unchanged '+f,hashlib.sha256((ROOT/f).read_bytes()).hexdigest()==h)
 summary=dict(checks=len(checks),passed=sum(c['passed'] for c in checks),failed=sum(not c['passed'] for c in checks),details=checks,migration_sha256=hashlib.sha256(ns['MIG'].read_bytes()).hexdigest(),remote_sql_executed=False)
 (BASE/'regression-results.json').write_text(json.dumps(summary,indent=2))
 print(json.dumps({k:v for k,v in summary.items() if k!='details'},indent=2))
finally:
 if created:subprocess.run(['docker','rm','-f',C],capture_output=True,check=True,timeout=15)
raise SystemExit(1 if summary['failed'] else 0)
