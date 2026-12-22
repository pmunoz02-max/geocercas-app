"""Independent adversarial probes for the unmodified FIX-02G.4A artifact.
Only disposable no-network Docker PostgreSQL; no hosted DSN accepted.
Exit 1 means reproduced audit failures, not a hidden green test suite.
"""
import concurrent.futures,contextlib,datetime,hashlib,json,pathlib,subprocess,sys,time,uuid
ROOT=pathlib.Path(__file__).resolve().parents[3];BASE=pathlib.Path(__file__).resolve().parent
MIG=ROOT/'supabase/migrations/20261221053000_operations_reconciliation_fix02g4a_preview.sql';PKG=ROOT/'supabase/verification/operations_reconciliation_fix02g4a'
EXPECTED='ab82e737ac7652cfa1cb7ec21125844fc7037fec410f5c9415ef83b3cb714a94'
C='geofield-fix02g4b-'+uuid.uuid4().hex[:10];created=False;probes=[];cases=[]
ORG='10000000-0000-4000-8000-000000000001';ORG2='10000000-0000-4000-8000-000000000002';OWNER='00000000-0000-4000-8000-000000000001';A='00000000-0000-4000-8000-000000000002';B='00000000-0000-4000-8000-000000000004';FOREIGN='00000000-0000-4000-8000-000000000003';PERSON='30000000-0000-4000-8000-000000000001';PERSON_B='30000000-0000-4000-8000-000000000004';ACT='20000000-0000-4000-8000-000000000001'

def uid():return str(uuid.uuid4())
def lit(x):return "'"+str(x).replace("'","''")+"'"
def js(x):return lit(json.dumps(x,separators=(',',':')))+'::jsonb'
def run(q):return subprocess.run(['docker','exec','-i',C,'psql','-X','-qAt','-U','postgres','-v','ON_ERROR_STOP=1','-v','VERBOSITY=verbose'],input=q,text=True,capture_output=True,timeout=25)
def sql(q):
 r=run(q)
 if r.returncode:raise RuntimeError(r.stderr+'\n'+q[:250])
 return r.stdout.strip()
def query(c,**changes):
 c={**c,**changes};args=[lit(c.get('org',ORG)),lit(c['actor']),str(c.get('runtime',False)).lower() if c.get('runtime') is not None else 'NULL',lit(c['operation']),lit(c['action']),js(c['data'])]
 return 'public.read_operations_reconciliation('+','.join(args)+')'
def observe(c,prefix='',**changes):
 r=run('BEGIN;'+prefix+'SET LOCAL ROLE service_role;SET LOCAL default_transaction_read_only=on;SELECT '+query(c,**changes)+';ROLLBACK;')
 if r.returncode:
  # SQLSTATE is retained to compare observable failures, not silently relabelled.
  state=next((line.split('ERROR:',1)[1].strip().split(':',1)[0] for line in r.stderr.splitlines() if 'ERROR:' in line),'unknown')
  return {'error':state,'detail':r.stderr[:1600]}
 return json.loads(r.stdout)
def safe_read(c,**changes):
 r=run('BEGIN READ ONLY;SET LOCAL ROLE service_role;SELECT '+query(c,**changes)+';ROLLBACK;')
 if r.returncode:return {'error':next((s.split('ERROR:',1)[1].strip().split(':',1)[0] for s in r.stderr.splitlines() if 'ERROR:' in s),'unknown'),'detail':r.stderr[:1600]}
 return json.loads(r.stdout)
def check(name,condition,evidence=None,finding=None,severity=None,origin='normal inputs'):
 probes.append(dict(name=name,passed=bool(condition),finding=finding,severity=severity,evidence=evidence,origin=origin))
 print(('PASS ' if condition else 'FAIL ')+name,flush=True)
def writer(action,data,actor=OWNER,runtime=False,org=ORG,operation=None,device=False,rollback=False):
 operation=operation or uid();routine='save_operations_crew' if action in ['save_crew','set_crew_member','bind_participant_crew'] else 'attach_work_photo' if action=='attach_photo' else 'save_work_execution_device' if device else 'save_work_execution' if action in ['start','pause','resume','finish','record_progress','review_progress'] else 'save_operations_core'
 args=[lit(org),lit(actor)]+([str(runtime).lower()] if routine in ['save_work_execution','save_work_execution_device','attach_work_photo'] else [])+[lit(operation)]+([] if routine=='attach_work_photo' else [lit(action)])+[js(data)]
 r=run(('BEGIN;' if rollback else '')+'SELECT public.'+routine+'('+','.join(args)+');'+('ROLLBACK;' if rollback else ''))
 if r.returncode:return {'error':r.stderr}
 case=dict(action=action,data=data,actor=actor,runtime=runtime,operation=operation,org=org,response=json.loads(r.stdout));cases.append(case);return case

def fixture(action,data,**kw):
 c=writer(action,data,**kw)
 if 'error' in c:raise RuntimeError(c['error'])
 return c

def setup_order(unit,actor=A,person=PERSON):
 order=uid();part=uid();fixture('save_order',dict(id=order,activity_id=ACT,unit_id=unit,title='Independent audit',target_quantity=10));fixture('set_participant',dict(id=order,expected_version=1,participant_id=part,personal_id=person,active=True));return order,part

def fingerprint():
 names=json.loads(sql("SELECT json_agg(relname ORDER BY relname) FROM pg_class WHERE relnamespace='public'::regnamespace AND relkind='r'"))
 return {n:sql("SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY to_jsonb(x)::text),'[]'::jsonb) FROM public."+n+' x') for n in names}

@contextlib.contextmanager
def corrupt_receipt(case,receipt):
 sql('UPDATE public.operations_requests SET response='+js(receipt)+' WHERE org_id='+lit(case['org'])+' AND actor_id='+lit(case['actor'])+' AND operation_id='+lit(case['operation']))
 try:yield
 finally:sql('UPDATE public.operations_requests SET response='+js(case['response'])+' WHERE org_id='+lit(case['org'])+' AND actor_id='+lit(case['actor'])+' AND operation_id='+lit(case['operation']))

def audit():
 sql(MIG.read_text())
 fixture('configure',dict(enabled=True,timezone='UTC'))
 fixture('configure',dict(enabled=True,timezone='UTC'),org=ORG2,actor=FOREIGN)
 unit=uid();core=fixture('create_unit',dict(id=unit,code='kg',label='Audit kilogram',symbol='kg',dimension='custom',decimal_places=2))
 order,part=setup_order(unit)
 crew=uid();crew_case=fixture('save_crew',dict(id=crew,expected_version=0,name='Audit crew',active=True));member=fixture('set_crew_member',dict(id=crew,expected_version=1,personal_id=PERSON,active=True));binding=fixture('bind_participant_crew',dict(id=part,expected_version=2,crew_id=crew))
 fixture('publish',dict(id=order,expected_version=3))
 session=uid();start=fixture('start',dict(id=session,work_order_id=order,participant_id=part),actor=A,runtime=True)
 entry=uid();progress=fixture('record_progress',dict(id=entry,work_order_id=order,session_id=session,expected_version=1,quantity=2,note='Original audit evidence'),actor=A,runtime=True)
 pause=fixture('pause',dict(id=session,work_order_id=order,expected_version=2),actor=A,runtime=True);fixture('resume',dict(id=session,work_order_id=order,expected_version=3),actor=A,runtime=True)
 sql(f"INSERT INTO public.personal(id,org_id,user_id) VALUES('{PERSON_B}','{ORG}','{B}')")
 order_b,part_b=setup_order(unit,B,PERSON_B);fixture('publish',dict(id=order_b,expected_version=2));session_b=uid();fixture('start',dict(id=session_b,work_order_id=order_b,participant_id=part_b),actor=B,runtime=True);entry_b=uid();fixture('record_progress',dict(id=entry_b,work_order_id=order_b,session_id=session_b,expected_version=1,quantity=1),actor=B,runtime=True)
 now=datetime.datetime.now(datetime.timezone.utc).isoformat()
 def photo(progress_id,actor,digest):
  ident=uid();data=dict(id=ident,progress_id=progress_id,sha256=digest*64,mime_type='image/png',byte_size=8,attached_at=now,location=None);path=ORG+'/'+progress_id+'/'+ident+'/'+digest*64+'.png';sql("INSERT INTO storage.objects(bucket_id,name) VALUES('operations-evidence',"+lit(path)+')');return fixture('attach_photo',data,actor=actor,runtime=True),path
 photograph,path=photo(entry,A,'a');photo_b,path_b=photo(entry_b,B,'b')
 dorder,dpart=setup_order(unit);fixture('publish',dict(id=dorder,expected_version=2));dsession=uid();device=fixture('start',dict(id=dsession,work_order_id=dorder,participant_id=dpart,captured_at=now),actor=A,runtime=True,device=True)
 before=fingerprint()
 for c in [core,crew_case,progress,device,photograph]:
  r=safe_read(c);check('positive '+c['action']+(' device' if 'captured_at' in c['data'] else ''),r.get('request',{}).get('status')=='confirmed',r.get('request'))
 # Independent exact C/W/E/D/P witnesses, including order of input keys and null semantics.
 templates={'C':"jsonb_build_object('action',%s,'data',%s)",'W':"jsonb_build_object('scope','crew','action',%s,'data',%s)",'E':"jsonb_build_object('scope','execution','action',%s,'data',%s)",'D':"jsonb_build_object('action',%s,'data',%s)",'P':"jsonb_build_object('scope','photo','data',%s)"}
 for fam,c in [('C',core),('W',crew_case),('E',progress),('D',device),('P',photograph)]:
  doc=templates[fam] % ((lit(c['action']),js(c['data'])) if fam!='P' else js(c['data']));table='work_device_events' if fam=='D' else 'operations_requests'
  expected=sql("SELECT encode(extensions.digest(("+doc+")::text,'sha256'),'hex')")
  actual=sql('SELECT request_hash FROM public.'+table+' WHERE org_id='+lit(ORG)+' AND actor_id='+lit(c['actor'])+' AND operation_id='+lit(c['operation']))
  check('independent hash '+fam,expected==actual,dict(expected=expected,actual=actual))
  reordered=dict(reversed(list(c['data'].items())));check('key order '+fam,safe_read(c,data=reordered).get('request',{}).get('status')=='confirmed')
 for c in [core,crew_case,progress,device,photograph]:
  data=dict(c['data']);key={'create_unit':'label','save_crew':'name','record_progress':'note','start':'captured_at','attach_photo':'sha256'}[c['action']];data[key]='f'*64 if key=='sha256' else (now.replace('+00:00','Z') if key=='captured_at' else 'tampered')
  r=safe_read(c,data=data);check('changed exact descriptor '+c['action'],r.get('request',{}).get('status')=='payload_mismatch' and r.get('request',{}).get('receipt') is None,r.get('request'))
 check('hash and descriptor probes have no read side effects',fingerprint()==before)
 # Cross-org identities and the same operation UUID scoped to a legitimate multi-org actor.
 sql(f"INSERT INTO org_members VALUES('{ORG2}','{OWNER}','owner',true)")
 foreign=fixture('create_unit',dict(id=uid(),code='tm',label='Foreign synthetic unit',symbol='tm',dimension='custom',decimal_places=2),org=ORG2,operation=core['operation'])
 r=safe_read(foreign);check('same UUID other organization isolated',r.get('request',{}).get('receipt')==foreign['response'] and safe_read(core).get('request',{}).get('receipt')==core['response'])
 sql(f"DELETE FROM org_members WHERE org_id='{ORG2}' AND user_id='{OWNER}'")
 before=fingerprint()
 check('nonmember organization denied',safe_read(core,org=ORG2).get('error')=='42501')
 check('other actor ledger not returned',safe_read(core,actor=B,runtime=False).get('error')=='42501')
 for role in ['anon','authenticated']:
  r=run('SET ROLE '+role+';SELECT '+query(core));check(role+' effective EXECUTE denied',r.returncode!=0 and '42501' in r.stderr)
 helper=sql("SELECT bool_and(NOT has_function_privilege('service_role',p.oid,'EXECUTE')) FROM pg_proc p WHERE p.pronamespace='public'::regnamespace AND p.proname IN ('operations_reconciliation_entity','operations_reconciliation_prerequisites','operations_reconciliation_receipt_valid')")
 check('private helper access closed',helper=='t')
 for table in ['operations_requests','operations_events','work_device_events','work_progress_photos']:
  r=run('SET ROLE service_role;SELECT count(*) FROM '+table);check('direct history denied '+table,r.returncode!=0 and '42501' in r.stderr)
 # search_path: shadowed temporary relations cannot supply privileged facts.
 shadow=observe(core,prefix='CREATE TEMP TABLE operation_units(id uuid,org_id uuid,code text);INSERT INTO operation_units VALUES('+lit(unit)+','+lit(ORG)+",'SHADOW_SECRET');")
 check('temp relation shadowing ineffective',shadow.get('request',{}).get('receipt')==core['response'] and 'SHADOW_SECRET' not in json.dumps(shadow))
 check('RPC really READ ONLY',safe_read(progress).get('request',{}).get('status')=='confirmed')
 check('no read side effects before fault injection',fingerprint()==before)
 # Unprivileged caller cannot supply org/actor/role fields inside data.
 bad={**progress['data'],'actor_id':B};check('actor injection rejected',safe_read(progress,data=bad).get('error')=='22023')
 # A response oracle is still observable even though no complete foreign receipt is returned.
 for name,c,foreign_id in [('session',start,session_b),('progress',progress,entry_b),('photo',photograph,photo_b['data']['id'])]:
  absent=safe_read(c,operation=uid(),data={**c['data'],'id':uid()});hidden=safe_read(c,operation=uid(),data={**c['data'],'id':foreign_id})
  def public_shape(x):return {'error':x.get('error'),'status':x.get('request',{}).get('status')}
  check('foreign '+name+' existence indistinguishable',public_shape(absent)==public_shape(hidden),dict(absent=public_shape(absent),foreign=public_shape(hidden)),finding='ADV-01',severity='medium')
 # Original SQL accepts uppercase UUID text. Hash remains exact; identity comparison must be UUID-aware.
 upper=fixture('create_unit',dict(id=uid().upper(),code='upper_uuid',label='Uppercase UUID',symbol='u',dimension='custom',decimal_places=0))
 r=safe_read(upper);check('accepted uppercase UUID receipt recoverable',r.get('request',{}).get('status')=='confirmed',dict(writer_receipt=upper['response'],reader=r.get('request')),finding='ADV-02',severity='medium')
 # Relative dates are accepted by the original device writer (not by photo HTTP validator).
 relative_order,relative_part=setup_order(unit);fixture('publish',dict(id=relative_order,expected_version=2))
 relative=fixture('start',dict(id=uid(),work_order_id=relative_order,participant_id=relative_part,captured_at='now'),actor=A,runtime=True,device=True)
 r=safe_read(relative);check('accepted relative device date recoverable',r.get('request',{}).get('status')=='confirmed',dict(writer_capture=relative['response'].get('device_capture'),reader=r.get('request')),finding='ADV-03',severity='medium')
 # Absolute timezone-less text must not change meaning during inspection.
 zone_order,zone_part=setup_order(unit);fixture('publish',dict(id=zone_order,expected_version=2));naive=datetime.datetime.now(datetime.timezone.utc).replace(tzinfo=None).isoformat()
 zone=fixture('start',dict(id=uid(),work_order_id=zone_order,participant_id=zone_part,captured_at=naive),actor=A,runtime=True,device=True)
 r=observe(zone,prefix="SET LOCAL TIME ZONE 'America/Guayaquil';");check('historical capture independent of reader session timezone',r.get('request',{}).get('status')=='confirmed',dict(writer_capture=zone['response'].get('device_capture'),reader=r.get('request')),finding='ADV-03',severity='medium')
 # Legal deactivation is not an activation prerequisite. Existing writer is the independent oracle.
 removal_order,removal_part=setup_order(unit);fixture('bind_participant_crew',dict(id=removal_part,expected_version=2,crew_id=crew));removal=dict(action='set_participant',actor=OWNER,runtime=False,operation=uid(),data=dict(id=removal_order,expected_version=3,participant_id=removal_part,personal_id=PERSON,active=False))
 sql(f"UPDATE personal SET vigente=false WHERE id='{PERSON}'")
 r=safe_read(removal);original=writer('set_participant',removal['data'],rollback=True)
 contrad=[x for x in r.get('prerequisites',[]) if x.get('resource')=='personal' and x.get('status')=='unsatisfied']
 check('deactivation does not require active personal',not ('response' in original and contrad),dict(original_writer_accepted='response' in original,prerequisites=contrad),finding='ADV-04',severity='medium')
 close=dict(action='set_crew_member',actor=OWNER,runtime=False,operation=uid(),data=dict(id=crew,expected_version=2,personal_id=PERSON,active=False))
 rr=safe_read(close);original=writer('set_crew_member',close['data'],rollback=True);contrad=[x for x in rr.get('prerequisites',[]) if x.get('resource')=='personal' and x.get('status')=='unsatisfied']
 check('membership close does not require active personal',not ('response' in original and contrad),dict(original_writer_accepted='response' in original,prerequisites=contrad),finding='ADV-04',severity='medium')
 sql(f"UPDATE personal SET vigente=true WHERE id='{PERSON}'")
 # Unbinding an inactive draft participant is allowed by original SQL.
 unbind=dict(action='bind_participant_crew',actor=OWNER,runtime=False,operation=uid(),data=dict(id=removal_part,expected_version=3,crew_id=None))
 sql(f"UPDATE work_order_participants SET active=false WHERE id='{removal_part}'")
 rr=safe_read(unbind);original=writer('bind_participant_crew',unbind['data'],rollback=True);contrad=[x for x in rr.get('prerequisites',[]) if x.get('resource')=='participant' and x.get('status')=='unsatisfied']
 check('unbind does not require active participant',not ('response' in original and contrad),dict(original_writer_accepted='response' in original,prerequisites=contrad),finding='ADV-04',severity='medium');sql(f"UPDATE work_order_participants SET active=true WHERE id='{removal_part}'")
 # Fault injection: SQL protected ledger corruption, not an unprivileged exploit.
 bad=json.loads(json.dumps(progress['response']));bad['progress']['version']='1'
 with corrupt_receipt(progress,bad):
  rr=safe_read(progress);check('string progress version never confirms',rr.get('request',{}).get('status')!='confirmed',rr.get('request'),finding='ADV-05',severity='medium',origin='privileged corruption of synthetic ledger')
 bad=json.loads(json.dumps(progress['response']));bad['session']['participant_id']=part_b
 with corrupt_receipt(progress,bad):
  rr=safe_read(progress);check('contradictory immutable participant never confirms',rr.get('request',{}).get('status')!='confirmed',rr.get('request'),finding='ADV-05',severity='medium',origin='privileged corruption of synthetic ledger')
 bad=json.loads(json.dumps(progress['response']));bad['session']['actor_id']=B
 with corrupt_receipt(progress,bad):check('wrong receipt actor rejected',safe_read(progress).get('request',{}).get('status')=='evidence_incomplete',origin='privileged corruption of synthetic ledger')
 bad=json.loads(json.dumps(progress['response']));bad['progress']['session_id']=session_b
 with corrupt_receipt(progress,bad):check('wrong progress parent rejected',safe_read(progress).get('request',{}).get('status')=='evidence_incomplete',origin='privileged corruption of synthetic ledger')
 # Partial/contradictory device fields: not just hashes or session_version.
 for field,value in [('action','pause'),('received_at','infinity')]:
  row=json.loads(sql('SELECT to_jsonb(x) FROM work_device_events x WHERE operation_id='+lit(device['operation'])))
  sql('UPDATE work_device_events SET '+field+'='+lit(value)+' WHERE operation_id='+lit(device['operation']))
  rr=safe_read(device);check('device contradiction '+field+' rejected',rr.get('request',{}).get('status')=='evidence_incomplete',rr.get('request'),origin='privileged corruption of synthetic device evidence')
  sql('UPDATE work_device_events SET '+field+'='+lit(row[field])+' WHERE operation_id='+lit(device['operation']))
 # Orphan object with no photo metadata/request: uncertain upload is a real possible pipeline state.
 orphan_data={**photograph['data'],'id':uid(),'sha256':'c'*64};orphan_path=ORG+'/'+entry+'/'+orphan_data['id']+'/'+'c'*64+'.png'
 orphan={**photograph,'operation':uid(),'data':orphan_data}
 absent=safe_read(orphan);sql("INSERT INTO storage.objects(bucket_id,name) VALUES('operations-evidence',"+lit(orphan_path)+')');rr=safe_read(orphan)
 check('orphan upload distinguishable from no stored object',rr.get('entities')!=absent.get('entities') or rr.get('warnings')!=absent.get('warnings'),dict(absent=dict(request=absent.get('request'),entities=absent.get('entities'),warnings=absent.get('warnings')),orphan=dict(request=rr.get('request'),entities=rr.get('entities'),warnings=rr.get('warnings'))),finding='ADV-06',severity='medium')
 sql('DELETE FROM storage.objects WHERE name='+lit(orphan_path))
 # Audit contradictions are visible evidence and should not silently disappear.
 event=json.loads(sql('SELECT to_jsonb(x) FROM operations_events x WHERE operation_id='+lit(progress['operation'])))
 sql("UPDATE operations_events SET action='execution:finish' WHERE operation_id="+lit(progress['operation']))
 rr=safe_read(progress);check('contradictory event reported',rr.get('request',{}).get('status')!='confirmed' or bool(rr.get('warnings')),dict(status=rr.get('request',{}).get('status'),warnings=rr.get('warnings')),finding='ADV-07',severity='low',origin='privileged corruption of synthetic audit event')
 sql('UPDATE operations_events SET action='+lit(event['action'])+' WHERE operation_id='+lit(progress['operation']))
 # Sanitized parser errors: valid actor, deliberately malformed caller-controlled clock.
 rr=safe_read(device,data={**device['data'],'captured_at':'NOT_A_TIMESTAMP'})
 check('invalid timestamp has sanitized invalid_request',rr.get('error')=='22023' and 'ERROR:  22023: invalid_request' in rr.get('detail',''),rr,finding='ADV-08',severity='low')
 # Catalog verification is independent of the implementation's own 127 assertions.
 catalog=json.loads(sql("SELECT jsonb_agg(jsonb_build_object('name',proname,'owner',pg_get_userbyid(proowner),'definer',prosecdef,'volatility',provolatile,'config',proconfig)) FROM pg_proc WHERE oid IN ('public.read_operations_reconciliation(uuid,uuid,boolean,uuid,text,jsonb)'::regprocedure,'public.operations_reconciliation_receipt_valid(uuid,uuid,uuid,text,jsonb,jsonb)'::regprocedure,'public.operations_reconciliation_entity(uuid,text,uuid)'::regprocedure,'public.operations_reconciliation_prerequisites(uuid,uuid,text,jsonb)'::regprocedure)"))
 check('catalog owner and SECURITY DEFINER boundary',len(catalog)==4 and all(x['owner']=='postgres' and x['definer']==(x['name']=='read_operations_reconciliation') for x in catalog),catalog)
 check('all routines STABLE and empty search_path',all(x['volatility']=='s' and x['config']==['search_path=""'] for x in catalog))
 public_grants=sql("SELECT count(*) FROM pg_proc p CROSS JOIN LATERAL aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a WHERE p.oid='public.read_operations_reconciliation(uuid,uuid,boolean,uuid,text,jsonb)'::regprocedure AND a.grantee=0")
 check('PUBLIC has no effective explicit RPC grant',public_grants=='0')
 sql('CREATE ROLE audit_inherited INHERIT;GRANT authenticated TO audit_inherited')
 denied=run('SET ROLE audit_inherited;SELECT '+query(core));check('inherited authenticated role still denied',denied.returncode!=0 and '42501' in denied.stderr)
 closed=sql("SELECT count(*) FROM pg_class c WHERE c.relnamespace='public'::regnamespace AND c.relname IN ('operations_requests','operations_events') AND c.relrowsecurity AND NOT EXISTS(SELECT 1 FROM pg_policy p WHERE p.polrelid=c.oid)")
 check('history RLS remains active without policies',closed=='2')
 # Deterministic inter-session gate: force a revocation commit between two calls in one statement.
 # The gate is test-only. It introduces no locks into the audited routines.
 gate=874326019
 reader=subprocess.Popen(['docker','exec','-i',C,'psql','-X','-qAt','-U','postgres','-v','ON_ERROR_STOP=1'],stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True)
 reader.stdin.write(f"SELECT pg_advisory_lock({gate});SELECT 'GATE_READY';\n");reader.stdin.flush()
 while reader.stdout.readline().strip()!='GATE_READY':pass
 revoker=subprocess.Popen(['docker','exec','-i',C,'psql','-X','-qAt','-U','postgres','-v','ON_ERROR_STOP=1'],stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True)
 revoker.stdin.write(f"SELECT pg_advisory_lock({gate});UPDATE org_members SET is_active=false WHERE org_id='{ORG}' AND user_id='{A}';SELECT pg_advisory_unlock({gate});\n");revoker.stdin.close()
 statement="BEGIN READ ONLY;SET LOCAL ROLE service_role;WITH first AS MATERIALIZED(SELECT "+query(progress)+" AS value),released AS MATERIALIZED(SELECT value,pg_advisory_unlock("+str(gate)+") AS gate FROM first),delayed AS MATERIALIZED(SELECT value,pg_sleep(1.5) FROM released) SELECT jsonb_build_array(value,"+query(progress)+") FROM delayed;ROLLBACK;\n"
 reader.stdin.write(statement);reader.stdin.close();text=reader.stdout.read();reader.wait(timeout=8);revoker.wait(timeout=8)
 try:pair=json.loads(text);snapshot_ok=reader.returncode==0 and pair[0]==pair[1] and pair[0]['request']['status']=='confirmed'
 except Exception:snapshot_ok=False
 check('same statement keeps one authorization and entity snapshot',snapshot_ok,dict(output=text[:300],reader_error=reader.stderr.read()[:300]))
 check('new statement sees the concurrently committed revocation',safe_read(progress).get('error')=='42501')
 sql(f"UPDATE org_members SET is_active=true WHERE org_id='{ORG}' AND user_id='{A}'")
 # Revocation of canonical role and SQL grants takes effect on the next statement.
 sql(f"UPDATE org_members SET role='viewer' WHERE org_id='{ORG}' AND user_id='{A}'");check('viewer role denied',safe_read(progress).get('error')=='42501');sql(f"UPDATE org_members SET role='tracker' WHERE org_id='{ORG}' AND user_id='{A}'")
 sql(f"UPDATE org_members SET role='admin' WHERE org_id='{ORG}' AND user_id='{A}'");check('runtime role no longer tracker denied',safe_read(progress).get('error')=='42501');check('same actor web admin allowed own execution',safe_read(progress,runtime=False).get('request',{}).get('status')=='confirmed');sql(f"UPDATE org_members SET role='tracker' WHERE org_id='{ORG}' AND user_id='{A}'")
 sig='public.read_operations_reconciliation(uuid,uuid,boolean,uuid,text,jsonb)';sql('REVOKE EXECUTE ON FUNCTION '+sig+' FROM service_role');check('effective RPC grant revocation',safe_read(progress).get('error')=='42501');sql('GRANT EXECUTE ON FUNCTION '+sig+' TO service_role')
 # Concurrent uncommitted revocation is not visible; after commit it must be denied.
 holder=subprocess.Popen(['docker','exec','-i',C,'psql','-X','-qAt','-U','postgres','-v','ON_ERROR_STOP=1'],stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True)
 holder.stdin.write(f"BEGIN;UPDATE org_members SET is_active=false WHERE org_id='{ORG}' AND user_id='{A}';SELECT 'LOCKED';SELECT pg_sleep(1.5);COMMIT;\n");holder.stdin.close();assert holder.stdout.readline().strip()=='LOCKED'
 probe=run("SET statement_timeout='600ms';BEGIN READ ONLY;SET LOCAL ROLE service_role;SELECT "+query(progress)+';ROLLBACK;')
 check('authorization reader does not acquire explicit member row lock',probe.returncode==0,probe.stderr)
 holder.wait(timeout=6);check('committed revocation enforced on next statement',safe_read(progress).get('error')=='42501');sql(f"UPDATE org_members SET is_active=true WHERE org_id='{ORG}' AND user_id='{A}'")
 # A view dependency is tracked and must make the whole rollback atomic.
 pre_rollback=fingerprint();sql('CREATE VIEW public.audit_reconciliation_view AS SELECT '+query(core)+' AS evidence')
 result=run((PKG/'rollback.sql').read_text());check('tracked dependency blocks rollback atomically',result.returncode!=0 and sql("SELECT to_regprocedure('public.read_operations_reconciliation(uuid,uuid,boolean,uuid,text,jsonb)') IS NOT NULL")=='t',result.stderr[:500]);sql('DROP VIEW audit_reconciliation_view')
 # PL/pgSQL calls in string bodies do not establish a pg_depend relationship.
 sql('CREATE FUNCTION public.audit_future_consumer() RETURNS jsonb LANGUAGE plpgsql AS $body$BEGIN RETURN '+query(core)+';END $body$;')
 assert json.loads(sql('SELECT audit_future_consumer()'))['request']['status']=='confirmed'
 result=run((PKG/'rollback.sql').read_text());after=run('SELECT audit_future_consumer()')
 check('rollback detects untracked PLpgSQL consumer',result.returncode!=0,dict(rollback_succeeded=result.returncode==0,consumer_broken=after.returncode!=0,error=after.stderr[:650]),finding='ADV-09',severity='low',origin='future operational dependency, not present in current delivery')
 check('rollback does not delete business history',fingerprint()==pre_rollback)
 sql(MIG.read_text());check('reinstall restores future consumer and prior receipt',json.loads(sql('SELECT audit_future_consumer()'))['request']['receipt']==core['response']);sql('DROP FUNCTION audit_future_consumer()')
 return dict(probes=len(probes),passed=sum(p['passed'] for p in probes),failed=sum(not p['passed'] for p in probes),details=probes,postgres_version=sql('SHOW server_version'),implementation_sha256=hashlib.sha256(MIG.read_bytes()).hexdigest(),no_remote_sql=True,implementation_modified=False,storage_test_scope='synthetic catalog only',decision='NO-GO' if any(not p['passed'] for p in probes) else 'GO')

files=[MIG,PKG/'rollback.sql',PKG/'validate.sql',PKG/'run-local.py',PKG/'local-results.json',ROOT/'docs/changes/2026-12-21-fix02g4a-preview.md']
before={str(f.relative_to(ROOT)):hashlib.sha256(f.read_bytes()).hexdigest() for f in files};assert before[str(MIG.relative_to(ROOT))]==EXPECTED
try:
 r=subprocess.run(['docker','run','-d','--name',C,'--pull','never','--network','none','--memory','512m','--cpus','1','--pids-limit','128','--tmpfs','/var/lib/postgresql/data:rw','--label','geofield.task=fix02g4b','-e','POSTGRES_HOST_AUTH_METHOD=trust','postgres:17-alpine'],text=True,capture_output=True,timeout=30)
 if r.returncode:raise RuntimeError(r.stderr)
 created=True
 for _ in range(40):
  if subprocess.run(['docker','exec',C,'pg_isready','-U','postgres'],capture_output=True).returncode==0:break
  time.sleep(.25)
 for f in ['operations-stage1a/local-bootstrap.sql','operations-stage1a/applied.sql','operations-stage1b/local-bootstrap.sql','operations-stage1b/proposed.sql','operations-stage1b-conflicts/proposed.sql','operations-stage1c/applied.sql','operations-stage1d/local-storage-bootstrap.sql','operations-stage1d/applied.sql','operations-stage1e-crews/applied.sql']:sql((ROOT/'supabase/preview-releases'/f).read_text())
 result=audit();after={str(f.relative_to(ROOT)):hashlib.sha256(f.read_bytes()).hexdigest() for f in files};assert before==after;result['implementation_files_unchanged']=before
 BASE.joinpath('adversarial-results.json').write_text(json.dumps(result,indent=2),encoding='utf-8');print(json.dumps({k:v for k,v in result.items() if k not in ['details','implementation_files_unchanged']},indent=2))
finally:
 if created:subprocess.run(['docker','rm','-f',C],capture_output=True,check=True,timeout=15)
raise SystemExit(1 if result['failed'] else 0)
