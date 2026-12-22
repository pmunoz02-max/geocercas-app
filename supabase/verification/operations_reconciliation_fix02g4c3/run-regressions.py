"""Run unchanged 70+39+56 checks, then complete receipt/event corruption regressions.
Only disposable, network-isolated local PostgreSQL. No hosted credentials or DSN.
"""
import ast,pathlib,hashlib,json,copy,uuid
ROOT=pathlib.Path(__file__).resolve().parents[3];OUT=pathlib.Path(__file__).resolve().parent
SOURCE=ROOT/'supabase/verification/operations_reconciliation_fix02g4c2/run-regressions.py'
originals=json.loads((OUT/'existing-test-checksums.json').read_text())
for f,h in originals.items():assert hashlib.sha256((ROOT/f).read_bytes()).hexdigest()==h
module=ast.parse(SOURCE.read_text());prefix=[]
for node in module.body:
 if isinstance(node,ast.Expr) and isinstance(node.value,ast.Call) and isinstance(node.value.func,ast.Name) and node.value.func.id=='exec' and any(isinstance(x,ast.Name) and x.id=='suite' for x in ast.walk(node)):break
 prefix.append(node)
env={'__file__':str(SOURCE),'__name__':'unchanged_4c2'}
exec(compile(ast.Module(body=prefix,type_ignores=[]),str(SOURCE),'exec'),env)
env['OUT']=OUT;g=env['g'];g['BASE']=OUT;g['C']='geofield-fix02g4c3-'+uuid.uuid4().hex[:10];g['ns']['C']=g['C']
checks=[]
def check(name,condition,evidence=None):
 checks.append(dict(name=name,passed=bool(condition),evidence=evidence));print(('PASS ' if condition else 'FAIL ')+name,flush=True)
def regressions():
 ns=g['ns'];sql=ns['sql'];read=ns['safe_read'];lit=ns['lit'];js=ns['js'];uid=ns['uid'];cases=ns['cases'];ORG=ns['ORG'];ORG2=ns['ORG2']
 samples={}
 for c in cases:
  if c['org']==ORG and c['action'] not in samples:samples[c['action']]=c
 assert len(samples)==17
 paths={'configure':['data','enabled'],'create_unit':['data','code'],'save_order':['data','version'],'set_participant':['data','participant','org_id'],'publish':['data','status'],'cancel':['data','archived_at'],'archive':['data','archived_at'],'save_crew':['data','version'],'set_crew_member':['data','joined_at'],'bind_participant_crew':['data','membership_id'],'start':['session','participant_id'],'pause':['session','version'],'resume':['session','state'],'finish':['session','completed_at'],'record_progress':['progress','version'],'review_progress':['progress','reviewed_by'],'attach_photo':['photo','byte_size']}
 def get(doc,path):
  for k in path:doc=doc[k]
  return doc
 def put(doc,path,value=None,remove=False):
  obj=doc
  for k in path[:-1]:obj=obj[k]
  if remove:obj.pop(path[-1],None)
  else:obj[path[-1]]=value
 def predicate(c):return 'org_id='+lit(c['org'])+' AND actor_id='+lit(c['actor'])+' AND operation_id='+lit(c['operation'])
 def ledger(c):return json.loads(sql('SELECT response FROM operations_requests WHERE '+predicate(c)))
 def evaluate_receipt(c,changed):
  with ns['corrupt_receipt']({**c,'response':ledger(c)},changed):return read(c)
 def incomplete(r):return r.get('request',{}).get('status')=='evidence_incomplete' and r['request']['receipt'] is None
 def eventrow(c):return json.loads(sql('SELECT to_jsonb(x) FROM operations_events x WHERE '+predicate(c)))
 def event_probe(c,field,value):
  row=eventrow(c);sql('UPDATE operations_events SET '+field+'='+ (js(value) if field in ['after_data','before_data'] else lit(value))+' WHERE id='+lit(row['id']))
  try:return read(c)
  finally:sql('UPDATE operations_events SET '+field+'='+ (js(row[field]) if field in ['after_data','before_data'] else lit(row[field]))+' WHERE id='+lit(row['id']))
 def contrad(r):return incomplete(r) and any('contradiction' in x or 'invalid_after_data' in x or 'malformed' in x for x in r.get('warnings',[]))
 def upper(doc):
  if isinstance(doc,dict):return {k:upper(v) for k,v in doc.items()}
  if isinstance(doc,list):return [upper(v) for v in doc]
  if isinstance(doc,str):
   try:return str(uuid.UUID(doc)).upper()
   except ValueError:pass
  return doc
 for action,c in samples.items():
  original=ledger(c);path=paths[action]
  check(action+' original historical receipt accepted',read(c).get('request',{}).get('status')=='confirmed')
  bad=copy.deepcopy(original);put(bad,path,remove=True);r=evaluate_receipt(c,bad)
  check(action+' missing required field is incomplete',incomplete(r),r.get('request'))
  bad=copy.deepcopy(original);put(bad,path,['wrong scalar type']);r=evaluate_receipt(c,bad)
  check(action+' corrupt scalar type is incomplete',incomplete(r),r.get('request'))
  bad=copy.deepcopy(original)
  identity=next(k for k in ['data','order','photo'] if isinstance(bad.get(k),dict))
  if action=='set_participant':bad['data']['participant']['org_id']=ORG2
  else:bad[identity]['org_id']=ORG2
  check(action+' foreign identity claim never confirms',incomplete(evaluate_receipt(c,bad)))
  bad=copy.deepcopy(original)
  if 'crew_version' in bad:bad['crew_version']+=1
  elif 'order_version' in bad:bad['order_version']+=1
  elif action in ['configure','create_unit','attach_photo']:
   changed_path={'configure':['data','enabled'],'create_unit':['data','decimal_places'],'attach_photo':['photo','byte_size']}[action];old=get(bad,changed_path);put(bad,changed_path,not old if isinstance(old,bool) else old+1)
  else:
   changed_path=['progress','version'] if action in ['record_progress','review_progress'] else ['session','version'] if 'session' in bad else ['data','order','version'] if action=='set_participant' else ['data','version'];put(bad,changed_path,get(bad,changed_path)+1)
  check(action+' incoherent version or action data never confirms',incomplete(evaluate_receipt(c,bad)))
  check(action+' contradictory event action blocks confirmation',contrad(event_probe(c,'action','unresolved:other_action')))
  check(action+' contradictory event identity blocks confirmation',contrad(event_probe(c,'entity_id',uid())))
  check(action+' incomplete event after-image blocks confirmation',contrad(event_probe(c,'after_data',{})))
  row=eventrow(c);sql('DELETE FROM operations_events WHERE id='+lit(row['id']))
  try:
   r=read(c);check(action+' missing event differs from contradiction',r.get('request',{}).get('status')=='confirmed' and 'audit_event_missing' in r.get('warnings',[]) and not any('contradiction' in w for w in r.get('warnings',[])))
  finally:sql('INSERT INTO operations_events SELECT * FROM jsonb_populate_record(NULL::operations_events,'+js(row)+')')
  duplicate={**row,'id':uid(),'action':'duplicate:contradiction'};sql('INSERT INTO operations_events SELECT * FROM jsonb_populate_record(NULL::operations_events,'+js(duplicate)+')')
  try:check(action+' contradictory duplicate not hidden by good event',contrad(read(c)))
  finally:sql('DELETE FROM operations_events WHERE id='+lit(duplicate['id']))
 # Five preimage families: keeping the hash exact cannot legitimize coordinated receipt/event corruption.
 family_cases={'C':samples['create_unit'],'W':samples['save_crew'],'E':samples['record_progress'],'D':next(c for c in cases if c['org']==ORG and 'captured_at' in c['data']),'P':samples['attach_photo']}
 for family,c in family_cases.items():
  original=ledger(c);row=eventrow(c);bad=copy.deepcopy(original)
  path={'C':['data','decimal_places'],'W':['data','version'],'E':['progress','version'],'D':['session','version'],'P':['photo','byte_size']}[family];put(bad,path,str(get(bad,path)))
  altered_after=bad['data'] if family in ['C','W'] else bad
  before_hash=sql('SELECT request_hash FROM operations_requests WHERE '+predicate(c))
  sql('UPDATE operations_events SET after_data='+js(altered_after)+' WHERE id='+lit(row['id']))
  try:
   with ns['corrupt_receipt']({**c,'response':original},bad):
    r=read(c);check(family+' matching hash plus coordinated malformed evidence cannot confirm',incomplete(r) and sql('SELECT request_hash FROM operations_requests WHERE '+predicate(c))==before_hash,r.get('warnings'))
  finally:sql('UPDATE operations_events SET after_data='+js(row['after_data'])+' WHERE id='+lit(row['id']))
  r=evaluate_receipt(c,upper(original));check(family+' UUID case comparison preserves historical semantics',r.get('request',{}).get('status')=='confirmed',r.get('warnings'))
 # All historical before-images carrying versions must agree with the requested transition.
 for action in ['save_order','set_participant','publish','cancel','archive','pause','resume','finish','review_progress']:
  c=samples[action];row=eventrow(c)
  if row['before_data'] is None:continue
  bad=copy.deepcopy(row['before_data']);node=bad['order'] if action=='set_participant' else bad;node['version']=int(node['version'])+1
  check(action+' contradictory before-image version blocks confirmation',contrad(event_probe(c,'before_data',bad)))
 # Finite but impossible relational and quantity mutations are not merely scalar-shape failures.
 c=samples['record_progress'];bad=ledger(c);bad['session']['participant_id']=uid()
 check('session immutable participant relation cannot be forged',incomplete(evaluate_receipt(c,bad)))
 for action in ['record_progress','review_progress']:
  c=samples[action];bad=ledger(c);bad['progress']['version']=1.5
  check(action+' fractional version is not coerced',incomplete(evaluate_receipt(c,bad)))
  bad=ledger(c);bad['progress']['declared_quantity']=-1
  check(action+' impossible declared quantity cannot confirm',incomplete(evaluate_receipt(c,bad)))
 c=samples['start'];bad=ledger(c);bad['session']['completed_at']=bad['session']['started_at']
 check('session state and timestamps must agree',incomplete(evaluate_receipt(c,bad)))
 c=samples['bind_participant_crew'];bad=ledger(c);bad['data']['membership_id']=uid()
 check('binding must reference actual immutable membership identity',incomplete(evaluate_receipt(c,bad)))
 # Other scope events with a colliding operation UUID must neither warn nor leak details.
 c=samples['configure'];row=eventrow(c);foreign={**row,'id':uid(),'org_id':ORG2,'actor_id':ns['FOREIGN'],'action':'foreign:contradiction'}
 prefix='INSERT INTO operations_requests(org_id,actor_id,operation_id,request_hash,response) VALUES('+','.join([lit(ORG2),lit(ns['FOREIGN']),lit(c['operation']),lit('a'*64),js({'ok':True})])+');INSERT INTO operations_events SELECT * FROM jsonb_populate_record(NULL::operations_events,'+js(foreign)+');'
 baseline=read(c);r=ns['observe'](c,prefix=prefix)
 check('other org/actor event does not pollute scoped reconciliation',r.get('request')==baseline.get('request') and r.get('warnings')==baseline.get('warnings'))
 before=ns['fingerprint']()
 for c in samples.values():read(c)
 check('reads preserve all receipt event payload hash and date evidence',before==ns['fingerprint']())
 for f,h in originals.items():check('existing test file unchanged '+f,hashlib.sha256((ROOT/f).read_bytes()).hexdigest()==h)
 result=dict(checks=len(checks),passed=sum(c['passed'] for c in checks),failed=sum(not c['passed'] for c in checks),details=checks,actions=sorted(samples),families=sorted(family_cases),migration_sha256=hashlib.sha256(ns['MIG'].read_bytes()).hexdigest(),remote_sql_executed=False)
 (OUT/'receipt-event-results.json').write_text(json.dumps(result,indent=2));print(json.dumps({k:v for k,v in result.items() if k!='details'},indent=2))
g['run_c3']=regressions
env['suite'].body.append(ast.Expr(value=ast.Call(func=ast.Name(id='run_c3',ctx=ast.Load()),args=[],keywords=[])))
exec(compile(ast.fix_missing_locations(ast.Module(body=[env['suite']],type_ignores=[])),str(SOURCE),'exec'),g)
raise SystemExit(1 if g['summary']['failed'] or any(not x['passed'] for x in env['newchecks']+checks) else 0)
