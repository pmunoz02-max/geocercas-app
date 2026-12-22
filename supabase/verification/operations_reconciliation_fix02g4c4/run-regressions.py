"""Replay unchanged 70+39+56+201 checks, then scoped photo evidence regressions.
Only disposable PostgreSQL catalog fixtures; never a Storage API or image byte operation.
"""
import ast,pathlib,hashlib,json,copy,uuid
ROOT=pathlib.Path(__file__).resolve().parents[3];OUT=pathlib.Path(__file__).resolve().parent
SOURCE=ROOT/'supabase/verification/operations_reconciliation_fix02g4c3/run-regressions.py'
originals=json.loads((OUT/'existing-test-checksums.json').read_text(encoding='utf-8'))
for f,h in originals.items():assert hashlib.sha256((ROOT/f).read_bytes()).hexdigest()==h
module=ast.parse(SOURCE.read_text(encoding='utf-8'));prefix=[]
for node in module.body:
 if isinstance(node,ast.Expr) and isinstance(node.value,ast.Call) and isinstance(node.value.func,ast.Name) and node.value.func.id=='exec' and any(isinstance(x,ast.Attribute) and x.attr=='fix_missing_locations' for x in ast.walk(node)):break
 prefix.append(node)
c3={'__file__':str(SOURCE),'__name__':'unchanged_4c3'}
exec(compile(ast.Module(body=prefix,type_ignores=[]),str(SOURCE),'exec'),c3)
c3['OUT']=OUT;c3['env']['OUT']=OUT;g=c3['g'];g['BASE']=OUT;g['C']='geofield-fix02g4c4-'+uuid.uuid4().hex[:10];g['ns']['C']=g['C']
checks=[]
def check(name,condition,evidence=None):
 checks.append(dict(name=name,passed=bool(condition),evidence=evidence));print(('PASS ' if condition else 'FAIL ')+name,flush=True)
def regressions():
 ns=g['ns'];sql=ns['sql'];read=ns['safe_read'];lit=ns['lit'];js=ns['js'];uid=ns['uid'];observe=ns['observe'];ORG=ns['ORG'];ORG2=ns['ORG2'];A=ns['A'];B=ns['B']
 own=next(c for c in ns['cases'] if c['action']=='attach_photo' and c['org']==ORG and c['actor']==A)
 other=next(c for c in ns['cases'] if c['action']=='attach_photo' and c['org']==ORG and c['actor']==B)
 def path(c,**overrides):
  d={**c['data'],**overrides};return c['org']+'/'+str(uuid.UUID(d['progress_id']))+'/'+str(uuid.UUID(d['id']))+'/'+d['sha256']+('.png' if d['mime_type']=='image/png' else '.jpg')
 def candidate(**data):return {**own,'operation':uid(),'data':{**own['data'],'id':uid(),**data}}
 def insert(name,bucket='operations-evidence'):
  return 'INSERT INTO storage.objects(bucket_id,name) VALUES('+lit(bucket)+','+lit(name)+');'
 def ev(r):return r.get('photo_evidence',{})
 def material(r):return r.get('request',{}).get('status')!='confirmed' and r.get('request',{}).get('receipt') is None
 def normal(r):
  r=copy.deepcopy(r);r.pop('observed_at',None);r.pop('operation_id',None)
  if r.get('entities'):r['entities'][0].pop('id',None)
  return r
 r=read(own)
 check('valid historical photo receipt classified separately',r['request']['status']=='confirmed' and ev(r)['state']=='historical_receipt' and ev(r)['receipt']=='valid' and ev(r)['metadata']=='present')
 check('valid catalog observation is never byte integrity proof',ev(r)['storage']==dict(status='present',object_present=True,verification='catalog_only',bytes_integrity='unverified',uploader_verified=False))
 check('original actor context and exact metadata descriptor verified',ev(r)['actor_context_verified'] is True and ev(r)['metadata_identity_and_hash_match'] is True and ev(r)['request_hash_match'] is True)
 original_response=r['request']['receipt']
 shifted='UPDATE storage.objects SET name=name||'+lit('.unavailable')+' WHERE bucket_id='+lit('operations-evidence')+' AND name='+lit(path(own))+';'
 r=observe(own,prefix=shifted)
 check('historical receipt survives current photo unavailability',r['request']['status']=='confirmed' and r['request']['receipt']==original_response and ev(r)['state']=='historical_receipt' and ev(r)['storage']['status']=='absent' and 'storage_object_missing' in r['warnings'])
 check('unavailable photo does not become verified bytes',ev(r)['storage']['bytes_integrity']=='unverified')
 # Exact operation UUID matters: metadata/object matching another receipt cannot confirm this candidate.
 newop={**own,'operation':uid()};r=read(newop)
 check('metadata with no receipt for requested UUID is explicitly distinguished',material(r) and ev(r)['state']=='metadata_without_valid_receipt' and ev(r)['metadata']=='present' and ev(r)['receipt']=='absent')
 prefix='UPDATE operations_requests SET response='+js({'ok':True})+' WHERE org_id='+lit(ORG)+' AND actor_id='+lit(A)+' AND operation_id='+lit(own['operation'])+';'
 r=observe(own,prefix=prefix)
 check('corrupt historical receipt does not become valid through Storage',material(r) and ev(r)['state']=='metadata_without_valid_receipt' and ev(r)['receipt']=='not_verified' and ev(r)['storage']['object_present'] is True)
 # No evidence, then exact canonical orphan catalog entry, without any real upload.
 absent=candidate();before=read(absent);r=observe(absent,prefix=insert(path(absent)))
 check('absence of evidence is explicit',ev(before)['state']=='no_evidence' and ev(before)['metadata']=='absent' and ev(before)['receipt']=='absent' and ev(before)['storage']['status']=='absent')
 check('canonical orphan distinguished from absence',material(r) and ev(r)['state']=='orphan_object' and ev(r)['metadata']=='absent' and ev(r)['receipt']=='absent' and 'storage_orphan_object' in r['warnings'])
 check('orphan never confirms operation or bytes',r['request']['status']=='not_found_as_of' and ev(r)['storage']['bytes_integrity']=='unverified' and r['can_dispatch'] is False)
 check('orphan uploader is not asserted from path',ev(r)['actor_context_verified'] is True and ev(r)['storage']['uploader_verified'] is False)
 check('no path or object contents added to evidence',not any(k in ev(r) for k in ['path','url','signed_url','object','name','bytes']))
 # Same photo target with different operation UUID, or descriptor hash, never confirms by coincidence.
 changed={**own,'operation':uid(),'data':{**own['data'],'sha256':'f'*64}};r=read(changed)
 check('metadata hash mismatch is contradictory not confirmation',material(r) and ev(r)['state']=='metadata_without_valid_receipt' and ev(r)['metadata_identity_and_hash_match'] is False and 'photo_metadata_contradiction' in r['warnings'])
 check('different hash queries only its own expected route',ev(r)['storage']['status']=='absent')
 changed={**own,'data':{**own['data'],'sha256':'f'*64}};r=read(changed)
 check('exact P hash remains enforced',r['request']['status']=='payload_mismatch' and ev(r)['request_hash_match'] is False)
 # Objects outside the exact authorized route are invisible, including alternate bucket/extension.
 routes=[('other organization',ORG2+'/'+own['data']['progress_id']+'/'+absent['data']['id']+'/'+absent['data']['sha256']+'.png'),('other progress',ORG+'/'+other['data']['progress_id']+'/'+absent['data']['id']+'/'+absent['data']['sha256']+'.png'),('other photo',path(absent,id=uid())),('other hash',path(absent,sha256='e'*64)),('other MIME extension',path(absent).removesuffix('.png')+'.jpg'),('noncanonical uppercase route',path(absent).upper()),('path suffix',path(absent)+'.backup')]
 for label,route in routes:
  r=observe(absent,prefix=insert(route));check(label+' object cannot pollute scoped evidence',normal(r)==normal(before),ev(r))
 prefix="INSERT INTO storage.buckets(id,name,public) VALUES('c4-other','c4-other',false);"+insert(path(absent),bucket='c4-other')
 check('same name in another bucket is not photo evidence',normal(observe(absent,prefix=prefix))==normal(before))
 # Preserve ADV-01 even if an invisible foreign UUID collides with an orphan in the caller's own route.
 hidden=candidate(id=other['data']['id']);fresh=candidate()
 h=observe(hidden,prefix=insert(path(hidden)));f=observe(fresh,prefix=insert(path(fresh)))
 check('foreign UUID versus absent UUID has identical own-orphan response',normal(h)==normal(f) and ev(h)['state']=='orphan_object')
 # Arbitrary metadata route pointing to third-party catalog must never be followed.
 foreign_path=ORG2+'/'+other['data']['progress_id']+'/'+uid()+'/'+'a'*64+'.png'
 corrupt="UPDATE work_progress_photos SET storage_path="+lit(foreign_path)+' WHERE org_id='+lit(ORG)+' AND id='+lit(own['data']['id'])+';'
 a=observe(own,prefix=corrupt);b=observe(own,prefix=corrupt+insert(foreign_path))
 check('foreign metadata pointer does not reveal foreign object existence',normal(a)==normal(b))
 check('noncanonical metadata path marked contradictory',material(b) and ev(b)['metadata_identity_and_hash_match'] is False and 'photo_metadata_contradiction' in b['warnings'] and b['entities'][0]['data']['object_present'] is None and b['entities'][0]['data']['storage_verification']=='canonical_path_mismatch')
 # Privileged catalog/metadata corruption is simulated only in this isolated fixture.
 corrupt_sha='UPDATE work_progress_photos SET sha256='+lit('e'*64)+' WHERE id='+lit(own['data']['id'])+';'
 r=observe(own,prefix=corrupt_sha)
 check('contradictory persisted photo hash remains incomplete',material(r) and ev(r)['metadata_identity_and_hash_match'] is False and 'photo_metadata_contradiction' in r['warnings'])
 corrupt_actor='UPDATE work_progress_photos SET actor_id='+lit(B)+' WHERE id='+lit(own['data']['id'])+';'
 missing_metadata='DELETE FROM work_progress_photos WHERE id='+lit(own['data']['id'])+';'
 a=observe(own,prefix=corrupt_actor);b=observe(own,prefix=missing_metadata)
 check('metadata from another actor is opaque like absent metadata',normal(a)==normal(b) and ev(a)['metadata']=='absent' and material(a))
 # Authorization gates precede Storage inspection; no scope or existence hint is returned.
 forbidden=read(other,actor=A);missing_parent={**own,'data':{**own['data'],'progress_id':uid()}}
 check('foreign and nonexistent unauthorized progress both forbidden',forbidden.get('error')=='42501' and read(missing_parent).get('error')=='42501')
 revoke='UPDATE org_members SET is_active=false WHERE org_id='+lit(ORG)+' AND user_id='+lit(A)+';'
 r=observe(own,prefix=revoke)
 check('revoked actor receives no evidence or catalog facts',r.get('error')=='42501' and 'photo_evidence' not in r)
 deactivate='UPDATE personal SET vigente=false WHERE org_id='+lit(ORG)+' AND user_id='+lit(A)+';'
 check('revoked personal authorization cannot inspect own old photo',observe(own,prefix=deactivate).get('error')=='42501')
 check('unknown parent forbidden before unavailable catalog access',observe(missing_parent,prefix='ALTER TABLE storage.objects RENAME TO c4_unavailable;').get('error')=='42501')
 # Catalog unavailable versus no authorization versus absence. No SELECT fallback or permission widening.
 r=observe(own,prefix='ALTER TABLE storage.objects RENAME TO c4_unavailable;')
 check('unavailable catalog is unknown rather than absent',ev(r).get('state')=='unverifiable' and ev(r)['storage']['status']=='unavailable' and ev(r)['storage']['object_present'] is None and 'storage_catalog_unavailable' in r['warnings'])
 check('catalog outage does not erase valid historical receipt',r.get('request',{}).get('status')=='confirmed' and ev(r)['receipt']=='valid')
 role='c4_reader_'+uuid.uuid4().hex[:8];sig='public.read_operations_reconciliation(uuid,uuid,boolean,uuid,text,jsonb)'
 prefix='CREATE ROLE '+role+' NOLOGIN BYPASSRLS;GRANT USAGE,CREATE ON SCHEMA public TO '+role+';GRANT USAGE ON SCHEMA extensions TO '+role+';GRANT SELECT ON ALL TABLES IN SCHEMA public TO '+role+';'
 for name,args in [('operations_reconciliation_entity','uuid,text,uuid'),('operations_reconciliation_prerequisites','uuid,uuid,text,jsonb'),('operations_reconciliation_receipt_valid','uuid,uuid,uuid,text,jsonb,jsonb')]:prefix+='GRANT EXECUTE ON FUNCTION public.'+name+'('+args+') TO '+role+';'
 prefix+='ALTER FUNCTION '+sig+' OWNER TO '+role+';'
 r=observe(own,prefix=prefix)
 check('missing catalog privilege is explicitly unverifiable',ev(r).get('state')=='unverifiable' and ev(r)['storage']['status']=='not_authorized' and ev(r)['storage']['object_present'] is None and 'storage_catalog_not_authorized' in r.get('warnings',[]),r)
 check('lack of catalog permission does not fabricate absence',ev(r).get('storage',{}).get('status')!='absent' and ev(r).get('storage',{}).get('bytes_integrity')=='unverified')
 check('temporary authorization fixture fully rolled back',sql('SELECT pg_get_userbyid(proowner) FROM pg_proc WHERE oid='+lit(sig)+'::regprocedure')=='postgres' and sql('SELECT count(*) FROM pg_roles WHERE rolname='+lit(role))=='0')
 # Wrong path, hash or location in client data is rejected, never used as a Storage route.
 wrong={**own,'data':{**own['data'],'storage_path':foreign_path}}
 check('caller cannot inject a Storage path',read(wrong).get('error')=='22023')
 # Read-only conservation includes synthetic Storage catalogs, not just public tables.
 def fingerprint():return dict(public=ns['fingerprint'](),storage=sql("SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.id),'[]'::jsonb) FROM storage.objects x"),acl=sql("SELECT jsonb_agg(jsonb_build_array(oid::regprocedure::text,proowner,proacl::text) ORDER BY oid) FROM pg_proc WHERE pronamespace='public'::regnamespace"))
 snap=fingerprint()
 for c in [own,newop,absent,changed,hidden]:read(c)
 check('all real reads preserve metadata catalogs receipts hashes events and permissions',snap==fingerprint())
 for file,h in originals.items():check('existing test file unchanged '+file,hashlib.sha256((ROOT/file).read_bytes()).hexdigest()==h)
 result=dict(checks=len(checks),passed=sum(x['passed'] for x in checks),failed=sum(not x['passed'] for x in checks),details=checks,migration_sha256=hashlib.sha256(ns['MIG'].read_bytes()).hexdigest(),remote_sql_executed=False,storage_scope='synthetic PostgreSQL catalog only; no image bytes or Storage API')
 (OUT/'photo-evidence-results.json').write_text(json.dumps(result,indent=2),encoding='utf-8');print(json.dumps({k:v for k,v in result.items() if k!='details'},indent=2))
g['run_c4']=regressions
# Focused mode builds only synthetic original-writer photo fixtures, without replaying old suites.
import sys,subprocess,time
if '--photo-only' in sys.argv:
 OUT=OUT/'focused';OUT.mkdir(exist_ok=True)
 g['C']='geofield-fix02g4c4-focused-'+uuid.uuid4().hex[:8];g['ns']['C']=g['C'];C=g['C'];created=False
 try:
  r=subprocess.run(['docker','run','-d','--name',C,'--pull','never','--network','none','--memory','512m','--cpus','1','--pids-limit','128','--tmpfs','/var/lib/postgresql/data:rw','--label','geofield.task=fix02g4c4','-e','POSTGRES_HOST_AUTH_METHOD=trust','postgres:17-alpine'],text=True,capture_output=True,timeout=30)
  if r.returncode:raise RuntimeError(r.stderr)
  created=True
  for _ in range(40):
   if subprocess.run(['docker','exec',C,'pg_isready','-U','postgres'],capture_output=True).returncode==0:break
   time.sleep(.25)
  for f in ['operations-stage1a/local-bootstrap.sql','operations-stage1a/applied.sql','operations-stage1b/local-bootstrap.sql','operations-stage1b/proposed.sql','operations-stage1b-conflicts/proposed.sql','operations-stage1c/applied.sql','operations-stage1d/local-storage-bootstrap.sql','operations-stage1d/applied.sql','operations-stage1e-crews/applied.sql']:g['ns']['sql']((ROOT/'supabase/preview-releases'/f).read_text(encoding='utf-8'))
  source=ROOT/'supabase/verification/operations_reconciliation_fix02g4b/run-adversarial.py';tree=ast.parse(source.read_text(encoding='utf-8'));fn=copy.deepcopy(next(x for x in tree.body if isinstance(x,ast.FunctionDef) and x.name=='audit'));body=[]
  for node in fn.body:
   if isinstance(node,ast.Assign) and any(isinstance(x,ast.Name) and x.id=='before' for x in node.targets):break
   body.append(node)
  fn.name='prepare_photo_fixtures';fn.body=body
  exec(compile(ast.fix_missing_locations(ast.Module(body=[fn],type_ignores=[])),str(source),'exec'),g['ns']);g['ns']['prepare_photo_fixtures']()
  regressions()
 finally:
  if created:subprocess.run(['docker','rm','-f',C],capture_output=True,check=True,timeout=15)
 raise SystemExit(1 if any(not x['passed'] for x in checks) else 0)
c3['env']['suite'].body.append(ast.Expr(value=ast.Call(func=ast.Name(id='run_c4',ctx=ast.Load()),args=[],keywords=[])))
exec(compile(ast.fix_missing_locations(ast.Module(body=[c3['env']['suite']],type_ignores=[])),str(SOURCE),'exec'),g)
raise SystemExit(1 if g['summary']['failed'] or any(not x['passed'] for x in c3['env']['newchecks']+c3['checks']+checks) else 0)
