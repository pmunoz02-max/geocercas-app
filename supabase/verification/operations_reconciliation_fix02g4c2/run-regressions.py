"""Execute the unchanged 70+39 suites with isolated output, then ADV-03/04 regressions.
Only cached no-network Docker PostgreSQL. Original source files are never rewritten.
"""
import ast,pathlib,hashlib,json,datetime,copy,uuid
ROOT=pathlib.Path(__file__).resolve().parents[3];OUT=pathlib.Path(__file__).resolve().parent
SOURCE=ROOT/'supabase/verification/operations_reconciliation_fix02g4c1/run-regressions.py'
originals=json.loads((OUT/'existing-test-checksums.json').read_text())
for f,h in originals.items():assert hashlib.sha256((ROOT/f).read_bytes()).hexdigest()==h
module=ast.parse(SOURCE.read_text());prefix=[]
for node in module.body:
 if isinstance(node,ast.Try):suite=node;break
 prefix.append(node)
g={'__file__':str(SOURCE),'__name__':'unchanged_4c1'}
exec(compile(ast.Module(body=prefix,type_ignores=[]),str(SOURCE),'exec'),g)
g['BASE']=OUT;g['C']='geofield-fix02g4c2-'+uuid.uuid4().hex[:10];g['ns']['C']=g['C']
newchecks=[]
def check(name,condition,evidence=None):
 newchecks.append(dict(name=name,passed=bool(condition),evidence=evidence));print(('PASS ' if condition else 'FAIL ')+name,flush=True)
def regressions():
 ns=g['ns'];sql=ns['sql'];lit=ns['lit'];js=ns['js'];uid=ns['uid'];fixture=ns['fixture'];read=ns['safe_read'];ORG=ns['ORG'];A=ns['A'];OWNER=ns['OWNER'];PERSON=ns['PERSON'];cases=ns['cases']
 unit=next(c['data']['id'] for c in cases if c['action']=='create_unit')
 def instant(s):return datetime.datetime.fromisoformat(s.replace('Z','+00:00')).astimezone(datetime.timezone.utc)
 def prep(org=ORG,actor=A):
  order=uid();part=uid();act=ns['ACT'] if org==ORG else '20000000-0000-4000-8000-000000000002';person=PERSON if org==ORG else '30000000-0000-4000-8000-000000000002';manager=OWNER if org==ORG else ns['FOREIGN'];unit_id=unit if org==ORG else other_unit
  fixture('save_order',dict(id=order,activity_id=act,unit_id=unit_id,title='4C2 temporal',target_quantity=10),actor=manager,org=org)
  fixture('set_participant',dict(id=order,expected_version=1,participant_id=part,personal_id=person,active=True),actor=manager,org=org)
  fixture('publish',dict(id=order,expected_version=2),actor=manager,org=org)
  sql('UPDATE work_orders SET created_at=clock_timestamp()-interval '+lit('29 days')+' WHERE id='+lit(order))
  return order,part
 def device(value,writer_zone='UTC',org=ORG,actor=A):
  order,part=prep(org,actor);data=dict(id=uid(),work_order_id=order,participant_id=part,captured_at=value);op=uid();runtime=actor==A
  args=','.join([lit(org),lit(actor),str(runtime).lower(),lit(op),lit('start'),js(data)])
  response=json.loads(sql('SET TIME ZONE '+lit(writer_zone)+';SELECT save_work_execution_device('+args+')'))
  return dict(org=org,actor=actor,runtime=runtime,operation=op,action='start',data=data,response=response)
 zones=['UTC','America/Guayaquil','Asia/Kathmandu','Pacific/Kiritimati','Pacific/Pago_Pago','America/New_York','Europe/Paris']
 now=datetime.datetime.now(datetime.timezone.utc)
 descriptors=[('relative now','now','UTC'),('yesterday across dates','yesterday','Pacific/Kiritimati'),('naive Guayaquil',now.astimezone(datetime.timezone(datetime.timedelta(hours=-5))).replace(tzinfo=None).isoformat(),'America/Guayaquil'),('old offset capture',(now-datetime.timedelta(days=28)).isoformat(),'Asia/Kathmandu')]
 created=[]
 for name,value,writer_zone in descriptors:
  c=device(value,writer_zone);created.append(c);expected=c['response']['device_capture']
  for zone in zones:
   r=ns['observe'](c,prefix='SET LOCAL TIME ZONE '+lit(zone)+';SET LOCAL DateStyle=SQL,DMY;')
   temporal=r.get('request',{}).get('temporal_evidence',{});capture=r.get('request',{}).get('receipt',{}).get('device_capture',{})
   good=r.get('request',{}).get('status')=='confirmed' and temporal.get('status')=='known' and instant(capture['captured_at'])==instant(expected['captured_at']) and instant(capture['received_at'])==instant(expected['received_at']) and capture['verified'] is False
   check(name+' preserves historical instant in '+zone,good,r.get('request'))
 # Original historical ledger can be decades old: synthetic ageing changes persisted instants,
 # not the original relative payload/hash. No clock-based admission is rerun by the reader.
 c=created[0];row=json.loads(sql('SELECT to_jsonb(x) FROM work_device_events x WHERE operation_id='+lit(c['operation'])))
 sql('UPDATE work_device_events SET captured_at=captured_at-interval '+lit('20 years')+',received_at=received_at-interval '+lit('20 years')+' WHERE operation_id='+lit(c['operation']))
 r=read(c);t=r.get('request',{}).get('temporal_evidence',{})
 check('synthetically aged persisted capture is not readmitted against current clock',r.get('request',{}).get('status')=='confirmed' and instant(t['captured_at']).year==instant(row['captured_at']).year-20)
 sql('UPDATE work_device_events SET captured_at='+lit(row['captured_at'])+',received_at='+lit(row['received_at'])+' WHERE operation_id='+lit(c['operation']))
 # Missing/nonfinite/conflicting evidence never yields a newly invented temporal interpretation.
 sql('DELETE FROM work_device_events WHERE operation_id='+lit(c['operation']))
 r=read(c);check('missing device evidence remains incomplete and temporal unknown',r['request']['status']=='evidence_incomplete' and r['request']['temporal_evidence']['status']=='unknown' and r['request']['temporal_evidence']['captured_at'] is None)
 sql('INSERT INTO work_device_events SELECT * FROM jsonb_populate_record(NULL::work_device_events,'+js(row)+')')
 sql('UPDATE work_device_events SET captured_at='+lit('infinity')+' WHERE operation_id='+lit(c['operation']))
 r=read(c);check('nonfinite persisted capture is temporal unknown',r['request']['status']=='evidence_incomplete' and r['request']['temporal_evidence']['status']=='unknown')
 sql('UPDATE work_device_events SET captured_at='+lit(row['captured_at'])+' WHERE operation_id='+lit(c['operation']))
 changed={**c['data'],'captured_at':now.isoformat()};r=read(c,data=changed)
 check('different original temporal text keeps exact D hash mismatch',r['request']['status']=='payload_mismatch' and r['request']['temporal_evidence']['status']=='unknown')
 r=read(c,data={k:v for k,v in c['data'].items() if k!='captured_at'})
 check('missing temporal payload cannot consume device evidence',r['request']['status']=='payload_mismatch' and r['request']['temporal_evidence']['status']=='unknown')
 # Scope independence: second organization and owner web execution use the same contract.
 other_unit=uid();fixture('create_unit',dict(id=other_unit,code='c2',label='Other org',symbol='o',dimension='custom',decimal_places=0),org=ns['ORG2'],actor=ns['FOREIGN'])
 c2=device('now','Asia/Kathmandu',org=ns['ORG2'],actor=ns['FOREIGN']);r=ns['observe'](c2,prefix="SET LOCAL TIME ZONE 'Pacific/Pago_Pago';")
 check('historical temporal evidence works in another org and role',r.get('request',{}).get('status')=='confirmed' and r['scope']['org_id']==ns['ORG2'])
 check('temporal evidence remains isolated from another actor',read(c2,org=ORG,actor=A).get('error')=='42501')
 # Photo timestamps also use immutable accepted evidence instead of parsing historical relative text.
 order,part=prep();sid=uid();fixture('start',dict(id=sid,work_order_id=order,participant_id=part),actor=A,runtime=True)
 entry=uid();fixture('record_progress',dict(id=entry,work_order_id=order,session_id=sid,expected_version=1,quantity=1),actor=A,runtime=True)
 photo_id=uid();desc=dict(id=photo_id,progress_id=entry,sha256='d'*64,mime_type='image/png',byte_size=8,attached_at='now',location=None)
 path=ORG+'/'+entry+'/'+photo_id+'/'+'d'*64+'.png';sql('INSERT INTO storage.objects(bucket_id,name) VALUES('+lit('operations-evidence')+','+lit(path)+')')
 photo=fixture('attach_photo',desc,actor=A,runtime=True)
 for zone in ['America/Guayaquil','Pacific/Kiritimati']:
  r=ns['observe'](photo,prefix='SET LOCAL TIME ZONE '+lit(zone)+';')
  check('historical relative photo timestamp in '+zone,r.get('request',{}).get('status')=='confirmed' and r['request']['receipt']==photo['response'] and r['request']['temporal_evidence']['status']=='known')
 # Removal/admission contracts: compare read prerequisites with original writer results in ROLLBACK.
 draft,part=ns['setup_order'](unit);crew=uid();fixture('save_crew',dict(id=crew,expected_version=0,name='4C2 intent',active=True));fixture('set_crew_member',dict(id=crew,expected_version=1,personal_id=PERSON,active=True));fixture('bind_participant_crew',dict(id=part,expected_version=2,crew_id=crew))
 def candidate(action,data):return dict(org=ORG,actor=OWNER,runtime=False,operation=uid(),action=action,data=data)
 def prereq(c):return read(c).get('prerequisites',[])
 def status(pr,condition=None,resource=None):
  found=[p['status'] for p in pr if (condition is None or p.get('condition')==condition) and (resource is None or p.get('resource')==resource)]
  return found[0] if found else None
 def accepted(c):return 'response' in ns['writer'](c['action'],c['data'],operation=c['operation'],rollback=True)
 removal=candidate('set_participant',dict(id=draft,expected_version=3,participant_id=part,personal_id=PERSON,active=False))
 closing=candidate('set_crew_member',dict(id=crew,expected_version=2,personal_id=PERSON,active=False))
 unbind=candidate('bind_participant_crew',dict(id=part,expected_version=3,crew_id=None))
 sql('UPDATE personal SET vigente=false,is_deleted=true WHERE id='+lit(PERSON));sql('UPDATE work_crews SET active=false WHERE id='+lit(crew));sql('UPDATE work_order_participants SET active=false WHERE id='+lit(part))
 for name,c in [('participant removal',removal),('membership close',closing),('unbind',unbind)]:
  pr=prereq(c);check(name+' matches original removal writer despite inactivity',accepted(c) and status(pr,resource='personal')!='unsatisfied' and status(pr,resource='participant')!='unsatisfied',pr)
 check('membership close requires actual open row',status(prereq(closing),'open_membership_present')=='satisfied')
 check('inactive crew allowed for membership close with evidence',status(prereq(closing),'crew_for_membership')=='satisfied')
 activation={**removal,'data':{**removal['data'],'active':True}}
 check('participant activation requires active personal evidence',not accepted(activation) and status(prereq(activation),resource='personal')=='unsatisfied')
 activation_crew={**closing,'data':{**closing['data'],'active':True}}
 pr=prereq(activation_crew);check('crew activation cannot reuse removal exemptions',not accepted(activation_crew) and status(pr,resource='personal')=='unsatisfied' and status(pr,'crew_for_membership')=='unsatisfied' and status(pr,'open_membership_absent')=='unsatisfied')
 binding={**unbind,'data':{**unbind['data'],'crew_id':crew}}
 pr=prereq(binding);check('link requires active participant crew and personal',not accepted(binding) and all(status(pr,resource=k)=='unsatisfied' for k in ['personal','participant','crew']))
 sql('UPDATE work_crew_memberships SET left_at=clock_timestamp() WHERE crew_id='+lit(crew)+' AND personal_id='+lit(PERSON)+' AND left_at IS NULL')
 check('missing open membership cannot satisfy close dependency',not accepted(closing) and status(prereq(closing),'open_membership_present')=='unsatisfied')
 pr=prereq(binding);check('link cannot infer membership from closed history',status(pr,'active_crew_membership')=='unsatisfied')
 check('unlink does not require an open membership',accepted(unbind))
 unknown={**closing,'data':{k:v for k,v in closing['data'].items() if k!='active'}}
 check('missing membership intent is unknown not satisfied',status(prereq(unknown),'membership_intent')=='unknown')
 unknown={**unbind,'data':{k:v for k,v in unbind['data'].items() if k!='crew_id'}}
 check('missing binding intent is unknown not assumed unlink',status(prereq(unknown),'binding_intent')=='unknown')
 missing={**removal,'data':{**removal['data'],'personal_id':uid(),'participant_id':uid()}}
 check('participant removal still requires actual personal reference',not accepted(missing) and status(prereq(missing),resource='personal')=='unsatisfied')
 foreign={**removal,'data':{**removal['data'],'personal_id':'30000000-0000-4000-8000-000000000002','participant_id':uid()}}
 check('foreign organization reference does not satisfy removal',not accepted(foreign) and status(prereq(foreign),resource='personal')=='unsatisfied')
 # Restore live context for final immutable receipt checks; source SQL remains unchanged.
 sql('UPDATE personal SET vigente=true,is_deleted=false WHERE id='+lit(PERSON));sql('UPDATE work_order_participants SET active=true WHERE id='+lit(part))
 before=ns['fingerprint']()
 for c in created+[c2,photo]:read(c)
 check('temporal reads conserve persisted payload hashes dates and original receipts',before==ns['fingerprint']())
 for f,h in originals.items():check('existing suite unchanged '+f,hashlib.sha256((ROOT/f).read_bytes()).hexdigest()==h)
 result=dict(checks=len(newchecks),passed=sum(x['passed'] for x in newchecks),failed=sum(not x['passed'] for x in newchecks),details=newchecks,migration_sha256=hashlib.sha256(ns['MIG'].read_bytes()).hexdigest(),remote_sql_executed=False)
 (OUT/'new-regression-results.json').write_text(json.dumps(result,indent=2));print(json.dumps({k:v for k,v in result.items() if k!='details'},indent=2))
g['run_additional']=regressions
# Execute all original 70 and 39 assertions unchanged; substitute output directory/container only.
suite.body.append(ast.Expr(value=ast.Call(func=ast.Name(id='run_additional',ctx=ast.Load()),args=[],keywords=[])))
exec(compile(ast.fix_missing_locations(ast.Module(body=[suite],type_ignores=[])),str(SOURCE),'exec'),g)
raise SystemExit(1 if g['summary']['failed'] or any(not x['passed'] for x in newchecks) else 0)
