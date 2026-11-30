"""5F-A SQL integration checks: isolated PostgreSQL17, network none, synthetic data."""
import argparse, ast, concurrent.futures, hashlib, json, pathlib, subprocess, time
p=argparse.ArgumentParser();p.add_argument('--report',required=True);args=p.parse_args()
root=pathlib.Path(__file__).resolve().parents[1];name='geofield-triage5fa-pg17';checks=[];started=False
sql=(root/'supabase/preview-releases/incidents-stage5fa/20261130162058_incidents_triage_stage5fa_preview.sql').read_text(encoding='utf8')
rollback=(root/'supabase/preview-releases/incidents-stage5fa/ROLLBACK_REVIEW.sql').read_text(encoding='utf8')
def cmd(a,**kw):return subprocess.run(a,text=True,encoding='utf8',capture_output=True,**kw)
def raw(s):return cmd(['docker','exec','-i',name,'psql','-U','postgres','-X','-qAt','-v','ON_ERROR_STOP=1','-v','VERBOSITY=verbose'],input=s)
def q(s,fail=None):
 r=raw(s);assert (r.returncode!=0 and fail in r.stderr) if fail else r.returncode==0,(s,r.stdout,r.stderr)
 return r.stdout.strip()
def ck(label,s,expected='t',fail=None):
 value=q(s,fail)
 if not fail:assert value==expected,(label,value)
 checks.append(label)
def u(n):return f'00000000-0000-4000-8000-{n:012d}'
def body(version=0,priority='high',responsible=30,incident=20,iv=1):
 return dict(id=u(incident),expected_version=version,expected_incident_version=iv,priority=priority,responsible_id=u(responsible) if responsible else None,reason='Synthetic management decision')
def save(data=None,op=100,actor=4,org=1,role='service_role'):
 return f"SET ROLE {role};SELECT public.save_incident_triage('{u(org)}','{u(actor)}','{u(op)}','{json.dumps(data or body())}'::jsonb);"
def read(actor=4,incident=20,org=1,cursor=None):
 return f"SET ROLE service_role;SELECT public.read_incident_triage('{u(org)}','{u(actor)}','{u(incident)}',{'NULL' if cursor is None else cursor});"
def obj(s):return json.loads(q(s))
try:
 r=cmd(['docker','run','--rm','-d','--network','none','--name',name,'-e','POSTGRES_HOST_AUTH_METHOD=trust','postgres:17']);assert r.returncode==0,r.stderr;started=True
 for _ in range(40):
  if cmd(['docker','exec',name,'pg_isready','-U','postgres']).returncode==0:break
  time.sleep(.5)
 else:raise AssertionError('postgres unavailable')
 tree=ast.parse((root/'scripts/test-incident-capture-stage5db.py').read_text(encoding='utf8'))
 bootstrap=next(n.value for n in ast.walk(tree) if isinstance(n,ast.Constant) and isinstance(n.value,str) and n.value.startswith('CREATE ROLE anon;'))
 q(bootstrap)
 q('ALTER TABLE public.personal ADD COLUMN nombre text NOT NULL DEFAULT \'Synthetic\',ADD COLUMN apellido text,ADD COLUMN is_deleted boolean NOT NULL DEFAULT false,ADD COLUMN vigente boolean NOT NULL DEFAULT true,ADD COLUMN activo boolean,ADD COLUMN activo_bool boolean,ADD COLUMN fecha_inicio date,ADD COLUMN fecha_fin date,ADD UNIQUE(org_id,id);')
 for path in ['supabase/migrations/20261104194644_incident_core_preview.sql','supabase/migrations/20261104202018_incident_evidence_preview.sql','supabase/preview-releases/incidents-stage5a/20261130094958_incidents_catalog_foundation_stage5a_preview.sql','supabase/preview-releases/incidents-stage5b/20261130100339_incidents_catalog_api_stage5b_preview.sql','supabase/preview-releases/incidents-stage5da/20261130145240_incidents_catalog_selection_stage5da_preview.sql','supabase/preview-releases/incidents-stage5db/20261130150239_incidents_catalog_capture_stage5db_preview.sql']:
  q((root/path).read_text(encoding='utf8'))
 old_hash=q("SELECT md5(string_agg(pg_get_functiondef(oid),',' ORDER BY proname)) FROM pg_proc WHERE pronamespace='public'::regnamespace;")
 q('ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO PUBLIC,anon,authenticated,service_role;ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT EXECUTE ON FUNCTIONS TO PUBLIC,anon,authenticated,service_role;')
 q(sql);checks.append('SQL compiles against real legacy and catalog migrations with broad default grants')
 q(f"INSERT INTO public.organizations(id) VALUES('{u(1)}'),('{u(2)}');INSERT INTO auth.users SELECT ('00000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid FROM generate_series(3,8)n;INSERT INTO public.org_members VALUES('{u(1)}','{u(3)}','tracker',true),('{u(1)}','{u(4)}','owner',true),('{u(1)}','{u(5)}','tracker',true),('{u(2)}','{u(6)}','owner',true),('{u(1)}','{u(7)}','admin',true),('{u(1)}','{u(8)}','owner',true);INSERT INTO public.memberships SELECT org_id,user_id,role,NULL FROM public.org_members;INSERT INTO public.org_incident_settings(org_id,enabled,updated_by) VALUES('{u(1)}',true,'{u(4)}'),('{u(2)}',true,'{u(6)}');INSERT INTO public.geofences VALUES('{u(10)}','{u(1)}','Synthetic geofence',true),('{u(11)}','{u(2)}','Foreign geofence',true);INSERT INTO public.personal(id,org_id,user_id,nombre,apellido) VALUES('{u(30)}','{u(1)}','{u(5)}','Original','Person'),('{u(31)}','{u(1)}',NULL,'No login',NULL),('{u(32)}','{u(2)}',NULL,'Foreign',NULL),('{u(33)}','{u(1)}',NULL,'Inactive',NULL);")
 q(f"UPDATE public.personal SET vigente=false WHERE id='{u(33)}';INSERT INTO public.incidents(id,org_id,author_id,geofence_id,geofence_name_snapshot,title,category,severity,status,lat,lng,location_source,captured_at,observed_at) SELECT ('00000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'{u(1)}','{u(3)}','{u(10)}','Synthetic','Synthetic incident','other','unknown','detected',0,0,'manual',now(),now() FROM generate_series(20,25)n;")
 incident_hash=q('SELECT md5(jsonb_agg(to_jsonb(i) ORDER BY id)::text) FROM public.incidents i;')
 state=obj(read());assert state['state']['version']==0 and state['state']['priority']=='unassigned' and not state['events'];checks.append('legacy incident has virtual unset state with no backfill')
 result=obj(save());assert result['version']==1 and result['responsible_snapshot']=={'id':u(30),'nombre':'Original','apellido':'Person'};checks.append('manager assigns priority and same-org person with minimal server snapshot')
 ck('legacy severity author and version untouched','SELECT md5(jsonb_agg(to_jsonb(i) ORDER BY id)::text) FROM public.incidents i;',incident_hash)
 ck('atomic current audit and journal','SELECT (SELECT count(*)=1 FROM public.incident_triage) AND (SELECT count(*)=1 FROM public.incident_triage_events) AND (SELECT count(*)=1 FROM public.incident_triage_operations);')
 assert obj(save())==result;checks.append('identical replay returns original response without extra event')
 changed=body();changed['priority']='urgent';ck('same operation different payload conflict',save(changed),fail='operation_conflict')
 ck('stale independent management version rejected',save(op=101),fail='triage_version_conflict')
 ck('stale incident version rejected',save(body(version=1,iv=2),op=101),fail='incident_version_conflict')
 ck('no-op rejected without event',save(body(version=1),op=101),fail='triage_unchanged')
 for field,value in [('priority','critical'),('priority',None),('reason',' '),('reason',True),('expected_version',-1),('expected_version',1.5),('expected_version','1'),('expected_incident_version',0),('responsible_id',False),('unexpected','value')]:
  data=body(version=1,priority='urgent');data[field]=value;ck('invalid payload '+field+' '+str(value),save(data,op=101),fail='22')
 data=body(version=1);del data['responsible_id'];ck('missing field rejected',save(data,op=101),fail='invalid_request')
 ck('foreign responsible rejected',save(body(version=1,responsible=32),op=101),fail='responsible_unavailable')
 ck('inactive responsible rejected',save(body(version=1,responsible=33),op=101),fail='responsible_unavailable')
 for column,value in [('is_deleted','true'),('activo','false'),('activo_bool','false'),('fecha_inicio',"current_date+1"),('fecha_fin',"current_date-1")]:
  q(f"UPDATE public.personal SET {column}={value} WHERE id='{u(31)}';")
  ck('ineligible responsible '+column,save(body(version=1,responsible=31),op=101),fail='responsible_unavailable')
  q(f"UPDATE public.personal SET {column}={'false' if column=='is_deleted' else 'NULL'} WHERE id='{u(31)}';")
 q(f"UPDATE public.personal SET nombre='Renamed',vigente=false WHERE id='{u(30)}';")
 assert obj(save())==result;checks.append('replay survives responsible rename and inactivity')
 result=obj(save(body(version=1,priority='urgent'),op=101));assert result['responsible_snapshot']['nombre']=='Original';checks.append('priority-only change preserves historical assigned name after inactivity')
 result=obj(save(body(version=2,responsible=31),op=102));assert result['responsible_snapshot']['nombre']=='No login';checks.append('responsible can be same-org staff without login')
 result=obj(save(body(version=3,priority='unassigned',responsible=None),op=103));assert result['responsible_id'] is None and result['responsible_snapshot'] is None;checks.append('explicit unassignment and unset priority audited')
 history=obj(read());assert [e['version'] for e in history['events']]==[4,3,2,1] and history['events'][-1]['before_state']['version']==0;checks.append('audit contains before/after reason actor and descending versions')
 assert obj(read(actor=3))['state']['version']==4;checks.append('incident author can read management history')
 ck('assignee status does not grant incident access',read(actor=5),fail='42501')
 ck('foreign org denied',read(org=2,actor=6),fail='42501')
 ck('tracker cannot manage',save(body(incident=21),op=104,actor=3),fail='42501')
 q(f"UPDATE public.memberships SET revoked_at=now() WHERE user_id='{u(8)}';")
 ck('revoked membership cannot manage',save(body(incident=21),op=104,actor=8),fail='42501')
 q(f"UPDATE public.org_members SET is_active=false WHERE user_id='{u(8)}';UPDATE public.memberships SET revoked_at=NULL WHERE user_id='{u(8)}';")
 ck('inactive org membership denied',save(body(incident=21),op=104,actor=8),fail='42501')
 q(f"UPDATE public.org_incident_settings SET enabled=false WHERE org_id='{u(1)}';")
 ck('disabled module rejects writes',save(body(incident=21),op=104),fail='module_disabled')
 assert obj(read())['state']['version']==4;checks.append('disabled module preserves readable authorized history')
 q(f"UPDATE public.org_incident_settings SET enabled=true WHERE org_id='{u(1)}';UPDATE public.incidents SET status='closed' WHERE id='{u(21)}';")
 ck('closed incident cannot be reprioritized',save(body(incident=21),op=104),fail='incident_closed')
 q(f"UPDATE public.incidents SET status='detected' WHERE id='{u(21)}';")
 for table in ['incident_triage','incident_triage_events','incident_triage_operations']:
  ck(table+' closed RLS',f"SELECT relrowsecurity AND NOT EXISTS(SELECT FROM pg_policy WHERE polrelid=c.oid) FROM pg_class c WHERE oid='public.{table}'::regclass;")
  for role in ['anon','authenticated','service_role']:
   ck(role+' denied direct '+table,f'SET ROLE {role};SELECT * FROM public.{table};',fail='42501')
 for role in ['anon','authenticated']:
  ck(role+' cannot invoke manager RPC',save(role=role),fail='42501')
  ck(role+' cannot invoke reader',f"SET ROLE {role};SELECT public.read_incident_triage('{u(1)}','{u(4)}','{u(20)}');",fail='42501')
 ck('event edits blocked',"UPDATE public.incident_triage_events SET reason='tamper';",fail='triage_history_immutable')
 ck('journal deletions blocked','DELETE FROM public.incident_triage_operations;',fail='triage_history_immutable')
 for role in ['anon','authenticated','service_role']:
  for table in ['incident_triage','incident_triage_events','incident_triage_operations']:
   ck(role+' denied direct table '+table,f'SET ROLE {role};SELECT * FROM public.{table};',fail='42501')
  ck(role+' denied private helper',f"SET ROLE {role};SELECT incident_triage_private.authorize_manager('{u(1)}','{u(4)}',false);",fail='42501')
 ck('tracker cannot list responsible directory',f"SET ROLE service_role;SELECT public.list_incident_responsibles('{u(1)}','{u(3)}');",fail='42501')
 ck('invalid audit cursor rejected',read(cursor=0),fail='invalid_request')
 ck('used rollback refused',rollback,fail='rollback_refused_nonempty')
 with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
  responses=list(pool.map(raw,[save(body(incident=22,responsible=31),op=110),save(body(incident=22,responsible=31,priority='low'),op=111)]))
 assert sum(r.returncode==0 for r in responses)==1 and any('triage_version_conflict' in r.stderr for r in responses);checks.append('concurrent conflicting management edits produce one winner')
 with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool: responses=list(pool.map(raw,[save(body(incident=23,responsible=31),op=112)]*2))
 assert all(r.returncode==0 for r in responses) and responses[0].stdout==responses[1].stdout;checks.append('concurrent same command replays once')
 ck('no duplicate concurrent audit',f"SELECT count(*)=1 FROM public.incident_triage_events WHERE incident_id='{u(23)}';")
 def transition():return raw(f"BEGIN;UPDATE public.incidents SET version=2 WHERE id='{u(24)}';SELECT pg_sleep(.4);COMMIT;")
 with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
  f=pool.submit(transition);time.sleep(.15);r=raw(save(body(incident=24,responsible=31),op=113));a=f.result()
 assert a.returncode==0 and r.returncode!=0 and 'incident_version_conflict' in r.stderr;checks.append('incident row lock detects concurrent legacy version change')
 q(f"UPDATE public.incidents SET version=1 WHERE id='{u(24)}';")
 q(f"INSERT INTO public.personal(id,org_id,nombre) SELECT ('00000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'{u(1)}','Synthetic extra' FROM generate_series(200,305)n;")
 listing=lambda after='NULL':f"SET ROLE service_role;SELECT public.list_incident_responsibles('{u(1)}','{u(4)}',{after});"
 first=obj(listing());second=obj(listing("'"+first['next_id']+"'"));assert len(first['items'])==100 and first['has_more'] and not second['has_more'] and len({v['id'] for v in first['items']+second['items']})==107;checks.append('eligible staff pagination includes staff without login and no duplicates')
 assert all(set(v)=={'id','nombre','apellido'} for v in first['items']);checks.append('staff list exposes no email phone document or credentials')
 q(f"DO $$ DECLARE n integer; BEGIN FOR n IN 1..105 LOOP PERFORM public.save_incident_triage('{u(1)}','{u(4)}',('00000000-0000-4000-8000-'||lpad((400+n)::text,12,'0'))::uuid,jsonb_build_object('id','{u(25)}','expected_version',n-1,'expected_incident_version',1,'priority',CASE WHEN n%2=1 THEN 'low' ELSE 'high' END,'responsible_id',NULL,'reason','Synthetic audit page')); END LOOP; END $$;")
 page=obj(read(incident=25));assert len(page['events'])==100 and page['has_more'] and page['next_version']==6;checks.append('audit first page bounded at 100 newest versions')
 tail=obj(read(incident=25,cursor=page['next_version']));assert [e['version'] for e in tail['events']]==[5,4,3,2,1] and not tail['has_more'] and tail['state']['version']==105;checks.append('exclusive audit cursor returns remaining history without duplicates')
 ck('business conflicts do not trigger automatic serialization retries',save(body(incident=22,responsible=31),op=550),fail='PT409')
 ck('old incident data retained','SELECT md5(jsonb_agg(to_jsonb(i) ORDER BY id)::text) FROM public.incidents i;',incident_hash)
 ck('legacy RPC definitions unchanged',"SELECT md5(string_agg(pg_get_functiondef(oid),',' ORDER BY proname)) FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname NOT IN ('save_incident_triage','read_incident_triage','list_incident_responsibles');",old_hash)
 q('TRUNCATE public.incident_triage_events,public.incident_triage_operations,public.incident_triage;');q(rollback);q(sql);checks.append('empty guarded rollback and reapply succeed')
 result={'stage':'5F-A','environment':'isolated PostgreSQL17 network none synthetic data','passed':len(checks),'checks':checks,'sql_sha256':hashlib.sha256((root/'supabase/preview-releases/incidents-stage5fa/20261130162058_incidents_triage_stage5fa_preview.sql').read_bytes()).hexdigest(),'remote_sql_applied':False}
 path=pathlib.Path(args.report);path.parent.mkdir(parents=True,exist_ok=True);path.write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf8');print(json.dumps({'passed':len(checks),'sha256':result['sql_sha256']}))
finally:
 if started:cmd(['docker','stop',name])
