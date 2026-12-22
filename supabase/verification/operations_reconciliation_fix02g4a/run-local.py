"""FIX-02G.4A native SQL tests. Only a fresh Docker container with no network/ports.
No hosted connection, credentials, real records or existing database is accepted.
"""
import concurrent.futures,datetime,hashlib,json,pathlib,subprocess,sys,time,uuid
ROOT=pathlib.Path(__file__).resolve().parents[3]
BASE=pathlib.Path(__file__).resolve().parent
MIGRATION=ROOT/'supabase/migrations/20261221053000_operations_reconciliation_fix02g4a_preview.sql'
CONTAINER='geofield-fix02g4a-'+uuid.uuid4().hex[:10]
ORG='10000000-0000-4000-8000-000000000001';OWNER='00000000-0000-4000-8000-000000000001';WORKER='00000000-0000-4000-8000-000000000002';OTHER='00000000-0000-4000-8000-000000000003';SECOND='00000000-0000-4000-8000-000000000004'
ACTIVITY='20000000-0000-4000-8000-000000000001';PERSON='30000000-0000-4000-8000-000000000001'
checks=[];cases=[];created=False

def run(q,check=True):
 p=subprocess.run(['docker','exec','-i',CONTAINER,'psql','-X','-qAt','-U','postgres','-v','ON_ERROR_STOP=1','-v','VERBOSITY=verbose'],input=q,text=True,capture_output=True,timeout=20)
 if check and p.returncode:raise RuntimeError(p.stderr+'\nQUERY: '+q[:500])
 return p

def sql(q):return run(q).stdout.strip()
def lit(v):return "'"+str(v).replace("'","''")+"'"
def js(v):return lit(json.dumps(v,separators=(',',':')))+'::jsonb'
def uid():return str(uuid.uuid4())
def ok(value,label):
 if not value:raise AssertionError(label)
 checks.append(label)
def fail(q,code,label):
 r=run(q,False);ok(r.returncode!=0 and code in r.stderr,label)
def readquery(case,**replace):
 c={**case,**replace};return "SELECT public.read_operations_reconciliation("+','.join([lit(c.get('org',ORG)),lit(c['actor']),str(c['runtime']).lower() if c['runtime'] is not None else 'NULL',lit(c['op']),lit(c['action']),js(c['data'])])+');'
def read(case,**replace):return json.loads(sql('BEGIN READ ONLY;SET LOCAL ROLE service_role;'+readquery(case,**replace)+'ROLLBACK;'))
def write(action,data,actor=OWNER,runtime=False,device=False):
 op=uid();rpc='save_operations_crew' if action in ['save_crew','set_crew_member','bind_participant_crew'] else 'attach_work_photo' if action=='attach_photo' else 'save_work_execution_device' if device else 'save_work_execution' if action in ['start','pause','resume','finish','record_progress','review_progress'] else 'save_operations_core'
 args=[lit(ORG),lit(actor)]+([str(runtime).lower()] if rpc in ['save_work_execution','save_work_execution_device','attach_work_photo'] else [])+[lit(op)]+([] if rpc=='attach_work_photo' else [lit(action)])+[js(data)]
 response=json.loads(sql('SELECT public.'+rpc+'('+','.join(args)+');'));case=dict(op=op,actor=actor,runtime=runtime,action=action,data=data,response=response);cases.append(case);return case

def fingerprint():
 tables=json.loads(sql("SELECT json_agg(relname ORDER BY relname) FROM pg_class WHERE relnamespace='public'::regnamespace AND relkind='r';"))
 return {name:sql('SELECT coalesce(jsonb_agg(to_jsonb(t) ORDER BY to_jsonb(t)::text),\'[]\'::jsonb) FROM public.'+name+' t;') for name in tables}
def old_metadata():
 return sql("SELECT jsonb_build_object('functions',(SELECT jsonb_agg(jsonb_build_array(p.proname,p.prosrc,p.proacl,p.proowner,p.prosecdef,p.provolatile,p.proconfig) ORDER BY p.proname,p.oid) FROM pg_proc p WHERE p.pronamespace='public'::regnamespace AND p.proname NOT LIKE '%reconciliation%'),'tables',(SELECT jsonb_agg(jsonb_build_array(c.relname,c.relacl,c.relrowsecurity,c.relforcerowsecurity,(SELECT count(*) FROM pg_policy WHERE polrelid=c.oid)) ORDER BY c.relname) FROM pg_class c WHERE c.relnamespace='public'::regnamespace AND c.relkind='r'));")

def tests():
 sql("CREATE ROLE unexpected_executor;ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT EXECUTE ON FUNCTIONS TO unexpected_executor;CREATE FUNCTION public.operations_reconciliation_entity(text) RETURNS text LANGUAGE sql AS 'SELECT $1';")
 overload_acl=sql("SELECT proacl::text FROM pg_proc WHERE oid='public.operations_reconciliation_entity(text)'::regprocedure;")
 before_metadata=old_metadata();before_rows=fingerprint();sql(MIGRATION.read_text())
 ok(sql("SELECT proacl::text FROM pg_proc WHERE oid='public.operations_reconciliation_entity(text)'::regprocedure;")==overload_acl,'installation does not alter a pre-existing unrelated overload')
 ok(old_metadata()==before_metadata,'installation preserves existing function bodies/owners/grants and table ACL/RLS/policies')
 ok(fingerprint()==before_rows,'installation does not write business rows')
 ok(sql("SELECT count(*) FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname IN ('read_operations_reconciliation','operations_reconciliation_receipt_valid','operations_reconciliation_entity','operations_reconciliation_prerequisites') AND provolatile='s' AND proowner='postgres'::regrole AND proconfig=ARRAY['search_path=\"\"'];")=='4','four stable empty-search-path postgres-owned routines')
 ok(sql("SELECT prosecdef FROM pg_proc WHERE oid='public.read_operations_reconciliation(uuid,uuid,boolean,uuid,text,jsonb)'::regprocedure;")=='t','entrypoint SECURITY DEFINER')
 write('configure',{'enabled':True,'timezone':'America/Guayaquil'})
 unit=uid();write('create_unit',dict(id=unit,code='kg',label='Kilogramo',symbol='kg',dimension='custom',decimal_places=2))
 tm=uid();write('create_unit',dict(id=tm,code='tm',label='Tonelada',symbol='TM',dimension='custom',decimal_places=2))
 order=uid();write('save_order',dict(id=order,activity_id=ACTIVITY,unit_id=unit,title='Synthetic reconciliation',target_quantity=10))
 part=uid();write('set_participant',dict(id=order,expected_version=1,participant_id=part,personal_id=PERSON,active=True))
 crew=uid();write('save_crew',dict(id=crew,expected_version=0,name='Synthetic crew',active=True));write('set_crew_member',dict(id=crew,expected_version=1,personal_id=PERSON,active=True))
 write('bind_participant_crew',dict(id=part,crew_id=crew,expected_version=2));write('publish',dict(id=order,expected_version=3))
 session=uid();start=write('start',dict(id=session,work_order_id=order,participant_id=part),WORKER,True)
 pause=write('pause',dict(id=session,work_order_id=order,expected_version=1),WORKER,True)
 write('resume',dict(id=session,work_order_id=order,expected_version=2),WORKER,True)
 progress=uid();progress_case=write('record_progress',dict(id=progress,work_order_id=order,session_id=session,expected_version=3,quantity=2,note='Original synthetic declaration'),WORKER,True)
 photo=uid();at=datetime.datetime.now(datetime.timezone.utc).isoformat();descriptor=dict(id=photo,progress_id=progress,sha256='a'*64,mime_type='image/png',byte_size=8,attached_at=at,location=None)
 path=ORG+'/'+progress+'/'+photo+'/'+'a'*64+'.png';sql("INSERT INTO storage.objects(bucket_id,name) VALUES('operations-evidence',"+lit(path)+');')
 photo_case=write('attach_photo',descriptor,WORKER,True)
 review=write('review_progress',dict(id=progress,work_order_id=order,expected_version=1,status='approved',approved_quantity=1,review_note='Partial approval'),OWNER)
 write('finish',dict(id=session,work_order_id=order,expected_version=4),WORKER,True)
 draft=uid();draft_case=write('save_order',dict(id=draft,activity_id=ACTIVITY,unit_id=unit,title='Cancelled synthetic',target_quantity=1));write('cancel',dict(id=draft,expected_version=1));write('archive',dict(id=draft,expected_version=2))
 # Device variants have their own order/participant; all five action contracts are exercised.
 dorder=uid();write('save_order',dict(id=dorder,activity_id=ACTIVITY,unit_id=unit,title='Device synthetic',target_quantity=1));dpart=uid();write('set_participant',dict(id=dorder,expected_version=1,participant_id=dpart,personal_id=PERSON,active=True));write('publish',dict(id=dorder,expected_version=2))
 dsession=uid();dprogress=uid();clock=datetime.datetime.now(datetime.timezone.utc)
 device_cases=[]
 for i,(action,data) in enumerate([('start',dict(id=dsession,work_order_id=dorder,participant_id=dpart)),('pause',dict(id=dsession,work_order_id=dorder,expected_version=1)),('resume',dict(id=dsession,work_order_id=dorder,expected_version=2)),('record_progress',dict(id=dprogress,work_order_id=dorder,session_id=dsession,expected_version=3,quantity=1)),('finish',dict(id=dsession,work_order_id=dorder,expected_version=4))]):
  data['captured_at']=(clock+datetime.timedelta(seconds=i)).isoformat();device_cases.append(write(action,data,WORKER,True,True))
 baseline=fingerprint()
 for c in cases:
  result=read(c);ok(result['request']['status']=='confirmed' and result['request']['payload_match'] is True and result['request']['receipt']==c['response'],'exact receipt '+c['action']+(' device' if 'captured_at' in c['data'] else ''))
  ok(result['scope']==dict(org_id=ORG,actor_id=c['actor']) and result['operation_id']==c['op'] and result['can_dispatch'] is False,'scope and no dispatch '+c['action'])
 ok(set(c['action'] for c in cases)==set(['configure','create_unit','save_order','set_participant','publish','cancel','archive','save_crew','set_crew_member','bind_participant_crew','start','pause','resume','finish','record_progress','review_progress','attach_photo']),'all 17 actions covered')
 ok(fingerprint()==baseline,'all reconciliation calls are read-only under actual READ ONLY transactions')
 ok(read(start)['request']['receipt']['session']['version']==1 and read(start)['entities'][0]['data']['version']==5,'historical receipt distinct from latest entity version')
 ok(any(x.get('condition')=='session_state' and x['status']=='unsatisfied' for x in read(pause)['prerequisites']),'current incompatible session state does not erase a valid historical receipt')
 ok(read(review)['request']['status']=='confirmed','reviewer can inspect own review of another author without impersonation')
 for c in [cases[0],cases[1],next(c for c in cases if c['action']=='save_crew'),progress_case,photo_case]:
  data=dict(c['data']);field={'configure':'timezone','create_unit':'label','save_crew':'name','record_progress':'note','attach_photo':'sha256'}[c['action']];data[field]='b'*64 if field=='sha256' else 'changed'
  r=read(c,data=data);ok(r['request']['status']=='payload_mismatch' and r['request']['receipt'] is None,'exact hash mismatch '+c['action'])
 # Decimal JSONB canonicalization, missing-vs-null and captured_at variant identity.
 same=dict(progress_case['data']);same['quantity']=2.0;ok(read(progress_case,data=same)['request']['status']=='payload_mismatch','JSONB numeric scale is preserved in exact request hash')
 same=dict(progress_case['data']);same['note']=None;ok(read(progress_case,data=same)['request']['status']=='payload_mismatch','null differs from recorded value')
 no_capture={k:v for k,v in device_cases[0]['data'].items() if k!='captured_at'}
 ok(read(device_cases[0],data=no_capture)['request']['status']=='payload_mismatch','device request cannot masquerade as no-capture variant')
 with_capture={**start['data'],'captured_at':clock.isoformat()}
 ok(read(start,data=with_capture)['request']['status']=='evidence_incomplete','ordinary request cannot manufacture device capture')
 tampered={**device_cases[0]['data'],'captured_at':(clock+datetime.timedelta(seconds=10)).isoformat()}
 ok(read(device_cases[0],data=tampered)['request']['status']=='payload_mismatch','device D hash differs while base E still matches')
 # Revocation checked before inspecting the ledger.
 for statement,restore,label in [
  (f"UPDATE org_members SET is_active=false WHERE org_id='{ORG}' AND user_id='{WORKER}'",f"UPDATE org_members SET is_active=true WHERE org_id='{ORG}' AND user_id='{WORKER}'",'membership revocation'),
  (f"UPDATE personal SET vigente=false WHERE id='{PERSON}'",f"UPDATE personal SET vigente=true WHERE id='{PERSON}'",'personal revocation'),
  (f"UPDATE work_order_participants SET active=false WHERE id='{part}'",f"UPDATE work_order_participants SET active=true WHERE id='{part}'",'participant revocation'),
  (f"UPDATE personal SET user_id='{SECOND}' WHERE id='{PERSON}'",f"UPDATE personal SET user_id='{WORKER}' WHERE id='{PERSON}'",'personal reassignment'),
  (f"UPDATE organizations SET suspended=true WHERE id='{ORG}'",f"UPDATE organizations SET suspended=false WHERE id='{ORG}'",'organization suspension')]:
  sql(statement);fail(readquery(start),'42501',label);sql(restore)
 fail(readquery(cases[0],actor=WORKER,runtime=True),'42501','tracker cannot inspect manager core action')
 fail(readquery(review,actor=WORKER,runtime=True),'42501','tracker cannot inspect review')
 fail(readquery(start,actor=OWNER,runtime=False),'42501','manager cannot impersonate session author')
 fail(readquery(start,actor=SECOND),'42501','other tracker cannot inspect author evidence')
 fail(readquery(start,actor=OTHER),'42501','cross-organization actor denied')
 fail(readquery(cases[0],runtime=True),'42501','runtime owner denied')
 fail(readquery(start,runtime=None),'42501','null runtime denied')
 fail(readquery(start,action='unknown'),'22023','unknown action denied')
 fail(readquery(review,data={**review['data'],'captured_at':clock.isoformat()}),'22023','review capture variant invalid')
 # Another actor using same UUID sees only his absent ledger, never another receipt.
 manager_other={**cases[1],'actor':SECOND,'runtime':False};sql(f"UPDATE org_members SET role='admin' WHERE org_id='{ORG}' AND user_id='{SECOND}'")
 rr=read(manager_other);ok(rr['request']['status']=='not_found_as_of' and rr['request']['receipt'] is None,'same org different manager cannot retrieve another actor receipt');sql(f"UPDATE org_members SET role='tracker' WHERE org_id='{ORG}' AND user_id='{SECOND}'")
 sql(f"UPDATE org_operations_settings SET enabled=false WHERE org_id='{ORG}'")
 ok(read(start)['request']['status']=='confirmed' and read(photo_case)['request']['status']=='confirmed','historical confirmation remains readable after module disabled/review/completion');sql(f"UPDATE org_operations_settings SET enabled=true WHERE org_id='{ORG}'")
 # Legacy evidence corruption is simulated only in the disposable local database.
 old=sql("SELECT to_jsonb(t) FROM work_device_events t WHERE operation_id="+lit(device_cases[0]['op']))
 sql('DELETE FROM work_device_events WHERE operation_id='+lit(device_cases[0]['op']))
 ok(read(device_cases[0])['request']['status']=='evidence_incomplete','missing device evidence never confirms')
 sql('INSERT INTO work_device_events SELECT * FROM jsonb_populate_record(NULL::work_device_events,'+lit(old)+'::jsonb)')
 sql("UPDATE work_device_events SET session_version=100 WHERE operation_id="+lit(device_cases[0]['op']))
 ok(read(device_cases[0])['request']['status']=='evidence_incomplete','device version disagreement never confirms');sql('UPDATE work_device_events SET session_version=1 WHERE operation_id='+lit(device_cases[0]['op']))
 original_receipt=progress_case['response'];sql("UPDATE operations_requests SET response='{\"ok\":true}'::jsonb WHERE operation_id="+lit(progress_case['op']))
 ok(read(progress_case)['request']['status']=='evidence_incomplete','truthy invalid receipt never confirms');sql('UPDATE operations_requests SET response='+js(original_receipt)+' WHERE operation_id='+lit(progress_case['op']))
 sql("DELETE FROM storage.objects WHERE name="+lit(path));rr=read(photo_case);ok(rr['request']['status']=='confirmed' and 'storage_object_missing' in rr['warnings'],'historical photo receipt distinguished from missing current object');sql("INSERT INTO storage.objects(bucket_id,name) VALUES('operations-evidence',"+lit(path)+')')
 # Real-equivalent kg/tm conflicts: code exists under another UUID, request has no ledger.
 for code in ['kg','tm']:
  c=dict(op=uid(),actor=OWNER,runtime=False,action='create_unit',data=dict(id=uid(),code=code,label='Synthetic conflict',symbol=code,dimension='custom',decimal_places=2))
  r=read(c);ok(any(x.get('condition')=='unit_identity_and_code_available_in_scope' and x['status']=='unsatisfied' for x in r['prerequisites']),'existing '+code+' code blocks new creation but is not a confirmation')
  ok(r['request']['status']=='not_found_as_of' and r['request']['receipt'] is None and r['entities'][0]['exists'] is False,'same code '+code+' is not UUID confirmation')
  dependent=dict(op=uid(),actor=OWNER,runtime=False,action='save_order',data=dict(id=uid(),activity_id=ACTIVITY,unit_id=c['data']['id'],title='Blocked prerequisite',target_quantity=10))
  r=read(dependent);ok(any(x.get('resource')=='unit' and x['status']=='unsatisfied' for x in r['prerequisites']),'dependent missing exact '+code+' UUID remains unsatisfied')
 # Permissions: no PUBLIC/anon/authenticated execution; helpers and all table grants stay closed.
 signature='public.read_operations_reconciliation(uuid,uuid,boolean,uuid,text,jsonb)'
 for role in ['anon','authenticated','unexpected_executor']:
  fail('SET ROLE '+role+';'+readquery(start),'42501',role+' execute denied')
 for name,args in [('operations_reconciliation_entity','uuid,text,uuid'),('operations_reconciliation_prerequisites','uuid,uuid,text,jsonb'),('operations_reconciliation_receipt_valid','uuid,uuid,uuid,text,jsonb,jsonb')]:
  ok(sql("SELECT has_function_privilege('service_role',"+lit('public.'+name+'('+args+')')+",'EXECUTE')")=='f','service cannot call private helper '+name)
 for role in ['anon','authenticated','service_role']:
  for table in ['operations_requests','operations_events','work_device_events','work_progress_photos']:
   fail('SET ROLE '+role+';SELECT count(*) FROM '+table,'42501',role+' direct table denied '+table)
 sql('REVOKE EXECUTE ON FUNCTION '+signature+' FROM service_role');fail('SET ROLE service_role;'+readquery(start),'42501','execute permission revocation effective');sql('GRANT EXECUTE ON FUNCTION '+signature+' TO service_role')
 # A held row lock must not prevent the inspection's nonlocking MVCC read.
 locker=subprocess.Popen(['docker','exec','-i',CONTAINER,'psql','-X','-qAt','-U','postgres','-v','ON_ERROR_STOP=1'],stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True)
 locker.stdin.write(f"BEGIN;UPDATE org_operations_settings SET enabled=enabled WHERE org_id='{ORG}';SELECT 'LOCKED';SELECT pg_sleep(2);ROLLBACK;\n");locker.stdin.close()
 ok(locker.stdout.readline().strip()=='LOCKED','concurrent writer lock acquired')
 r=run("SET statement_timeout='750ms';BEGIN READ ONLY;SET LOCAL ROLE service_role;"+readquery(start)+'ROLLBACK;',False);ok(r.returncode==0,'reader does not wait on explicit row locks');locker.wait(timeout=6)
 # All stable calls in one statement share the command snapshot even while a writer commits.
 mutator=subprocess.Popen(['docker','exec','-i',CONTAINER,'psql','-X','-qAt','-U','postgres','-v','ON_ERROR_STOP=1'],stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True)
 mutator.stdin.write("SELECT pg_sleep(0.35);UPDATE operation_units SET active=false WHERE id="+lit(unit)+";\n");mutator.stdin.close()
 q=readquery(cases[1]).removeprefix('SELECT ').removesuffix(';')
 snapshot=json.loads(sql('BEGIN READ ONLY;SET LOCAL ROLE service_role;SELECT jsonb_build_array('+q+',pg_sleep(1)::text,'+q+');ROLLBACK;'))
 mutator.wait(timeout=5);ok(snapshot[0]==snapshot[2] and snapshot[0]['entities'][0]['data']['active'] is True,'consistent snapshot within a statement under concurrent commit')
 ok(read(cases[1])['entities'][0]['data']['active'] is False,'subsequent statement observes committed current entity');sql('UPDATE operation_units SET active=true WHERE id='+lit(unit))
 baseline=fingerprint();sql((BASE/'validate.sql').read_text());sql((BASE/'rollback.sql').read_text())
 ok(sql("SELECT to_regprocedure('public.read_operations_reconciliation(uuid,uuid,boolean,uuid,text,jsonb)') IS NULL")=='t','rollback removes only new RPC')
 ok(sql("SELECT proacl::text FROM pg_proc WHERE oid='public.operations_reconciliation_entity(text)'::regprocedure;")==overload_acl,'rollback preserves unrelated overload and permissions')
 ok(old_metadata()==before_metadata and fingerprint()==baseline,'rollback preserves all history/data and existing objects')
 sql(MIGRATION.read_text());ok(read(start)['request']['status']=='confirmed','reinstall recovers existing immutable receipt')
 return dict(checks=len(checks),passed=checks,migration_sha256=hashlib.sha256(MIGRATION.read_bytes()).hexdigest(),postgres_version=sql('SHOW server_version'),actions=sorted(set(c['action'] for c in cases)),rpc_readonly=True,remote_sql_executed=False,storage_scope='synthetic catalog metadata; no actual Storage service upload',container_network='none')

try:
 p=subprocess.run(['docker','run','-d','--name',CONTAINER,'--pull','never','--network','none','--memory','512m','--cpus','1','--pids-limit','128','--tmpfs','/var/lib/postgresql/data:rw','--label','geofield.task=fix02g4a','-e','POSTGRES_HOST_AUTH_METHOD=trust','postgres:17-alpine'],text=True,capture_output=True,timeout=30)
 if p.returncode:raise RuntimeError(p.stderr)
 created=True
 for _ in range(40):
  if subprocess.run(['docker','exec',CONTAINER,'pg_isready','-U','postgres'],capture_output=True).returncode==0:break
  time.sleep(.25)
 for name in ['operations-stage1a/local-bootstrap.sql','operations-stage1a/applied.sql','operations-stage1b/local-bootstrap.sql','operations-stage1b/proposed.sql','operations-stage1b-conflicts/proposed.sql','operations-stage1c/applied.sql','operations-stage1d/local-storage-bootstrap.sql','operations-stage1d/applied.sql','operations-stage1e-crews/applied.sql']:
  sql((ROOT/'supabase/preview-releases'/name).read_text())
 result=tests();print(json.dumps({k:v for k,v in result.items() if k!='passed'},indent=2))
 if len(sys.argv)>1:pathlib.Path(sys.argv[1]).write_text(json.dumps(result,indent=2),encoding='utf-8')
finally:
 if created:subprocess.run(['docker','rm','-f',CONTAINER],capture_output=True,timeout=15,check=True)
