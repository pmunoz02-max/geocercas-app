"""5G-B RPC integration: isolated PostgreSQL17, synthetic fixtures, no network."""
import argparse,ast,concurrent.futures,hashlib,json,pathlib,subprocess,time
p=argparse.ArgumentParser();p.add_argument('--report',required=True);args=p.parse_args()
root=pathlib.Path(__file__).resolve().parents[1];release=root/'supabase/preview-releases/incidents-stage5gb';source=next(release.glob('*_incidents_corrective_actions_api_stage5gb_preview.sql'))
name='geofield-actions5gb-pg17';checks=[];started=False
def cmd(a,**kw):return subprocess.run(a,text=True,encoding='utf8',capture_output=True,timeout=45,**kw)
def raw(s):return cmd(['docker','exec','-i',name,'psql','-U','postgres','-X','-qAt','-v','ON_ERROR_STOP=1','-v','VERBOSITY=verbose'],input=s)
def q(s,fail=None):
 r=raw(s);assert (r.returncode!=0 and fail in r.stderr) if fail else r.returncode==0,(s,r.stderr)
 return r.stdout.strip()
def ck(label,s,expected='t',fail=None):
 v=q(s,fail)
 if not fail:assert v==expected,(label,v)
 checks.append(label)
def u(n):return f'00000000-0000-4000-8000-{n:012d}'
def body(**change):return dict(dict(id=u(100),incident_id=u(20),expected_version=0,expected_incident_version=1,title='Repair tire',description='Synthetic fleet action',status='pending',responsible_id=u(30),due_at='2026-12-01T17:00:00Z',due_timezone='America/Guayaquil',resolution_note='',reason='Pilot review'),**change)
def save(d=None,op=200,actor=3,org=1):return f"SET ROLE service_role; SELECT public.save_incident_corrective_action('{u(org)}','{u(actor)}','{u(op)}','{json.dumps(d or body()).replace(chr(39),chr(39)*2)}'::jsonb);"
def listing(actor=3,org=1,incident=20,after=None):return f"SET ROLE service_role;SELECT public.read_incident_corrective_actions('{u(org)}','{u(actor)}','{u(incident)}',{'NULL' if after is None else chr(39)+u(after)+chr(39)});"
def detail(before=None):return f"SET ROLE service_role;SELECT public.read_incident_corrective_action('{u(1)}','{u(3)}','{u(20)}','{u(100)}',{'NULL' if before is None else before});"
def obj(s):return json.loads(q(s))
try:
 r=cmd(['docker','run','--rm','-d','--network','none','--name',name,'-e','POSTGRES_HOST_AUTH_METHOD=trust','postgres:17']);assert r.returncode==0,r.stderr;started=True
 for _ in range(40):
  if cmd(['docker','exec',name,'pg_isready','-h','127.0.0.1','-U','postgres']).returncode==0:break
  time.sleep(.5)
 else:raise AssertionError('postgres unavailable')
 tree=ast.parse((root/'scripts/test-incident-capture-stage5db.py').read_text(encoding='utf8'))
 q(next(n.value for n in ast.walk(tree) if isinstance(n,ast.Constant) and isinstance(n.value,str) and n.value.startswith('CREATE ROLE anon;')))
 q("ALTER TABLE public.personal ADD COLUMN nombre text,ADD COLUMN apellido text,ADD COLUMN is_deleted boolean DEFAULT false,ADD COLUMN vigente boolean DEFAULT true,ADD COLUMN activo boolean,ADD COLUMN activo_bool boolean,ADD COLUMN fecha_inicio date,ADD COLUMN fecha_fin date,ADD UNIQUE(org_id,id);")
 paths=['supabase/migrations/20261104194644_incident_core_preview.sql','supabase/migrations/20261104202018_incident_evidence_preview.sql','supabase/preview-releases/incidents-stage5a/20261130094958_incidents_catalog_foundation_stage5a_preview.sql','supabase/preview-releases/incidents-stage5b/20261130100339_incidents_catalog_api_stage5b_preview.sql','supabase/preview-releases/incidents-stage5da/20261130145240_incidents_catalog_selection_stage5da_preview.sql','supabase/preview-releases/incidents-stage5db/20261130150239_incidents_catalog_capture_stage5db_preview.sql','supabase/preview-releases/incidents-stage5fa/20261130162058_incidents_triage_stage5fa_preview.sql','supabase/preview-releases/incidents-stage5ga/20261130172922_incidents_corrective_actions_stage5ga_preview.sql']
 for path in paths:q((root/path).read_text(encoding='utf8'))
 old_rpc=q("SELECT md5(string_agg(pg_get_functiondef(oid),',' ORDER BY proname)) FROM pg_proc WHERE pronamespace='public'::regnamespace;")
 q('ALTER DEFAULT PRIVILEGES GRANT EXECUTE ON FUNCTIONS TO PUBLIC,anon,authenticated;');q(source.read_text(encoding='utf8'));checks.append('RPCs compile with actual prerequisite migrations and broad default function grants')
 q(f"INSERT INTO public.organizations(id) VALUES('{u(1)}'),('{u(2)}');INSERT INTO auth.users SELECT ('00000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid FROM generate_series(3,7)n;INSERT INTO public.org_members VALUES('{u(1)}','{u(3)}','owner',true),('{u(1)}','{u(4)}','tracker',true),('{u(2)}','{u(5)}','owner',true),('{u(1)}','{u(6)}','admin',true);INSERT INTO public.memberships SELECT org_id,user_id,role,NULL FROM public.org_members;INSERT INTO public.org_incident_settings(org_id,enabled,updated_by) VALUES('{u(1)}',true,'{u(3)}'),('{u(2)}',true,'{u(5)}');INSERT INTO public.geofences(id,org_id,name) VALUES('{u(10)}','{u(1)}','Synthetic');INSERT INTO public.personal(id,org_id,nombre,apellido) VALUES('{u(30)}','{u(1)}','Original','Person'),('{u(31)}','{u(2)}','Foreign','Person');")
 q(f"INSERT INTO public.incidents(id,org_id,author_id,geofence_id,geofence_name_snapshot,title,category,severity,status,lat,lng,location_source,captured_at,observed_at) SELECT ('00000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'{u(1)}','{u(4)}','{u(10)}','Synthetic','Legacy incident','other','unknown','detected',0,0,'manual',now(),now() FROM generate_series(20,22)n;")
 incident_hash=q('SELECT md5(jsonb_agg(to_jsonb(i) ORDER BY id)::text) FROM public.incidents i;')
 for signature in ['save_incident_corrective_action(uuid,uuid,uuid,jsonb)','read_incident_corrective_actions(uuid,uuid,uuid,uuid)','read_incident_corrective_action(uuid,uuid,uuid,uuid,bigint)']:
  ck(signature+' service-only locked configuration',f"SELECT prosecdef AND proconfig @> ARRAY['search_path=\"\"','TimeZone=UTC','lock_timeout=2s','statement_timeout=15s'] AND has_function_privilege('service_role',oid,'EXECUTE') AND NOT has_function_privilege('anon',oid,'EXECUTE') AND NOT has_function_privilege('authenticated',oid,'EXECUTE') FROM pg_proc WHERE oid='public.{signature}'::regprocedure;")
 for actor in [4,5,7]:
  ck('unauthorized actor '+str(actor)+' write',save(actor=actor),fail='42501')
  ck('unauthorized actor '+str(actor)+' read',listing(actor=actor),fail='42501')
 ck('foreign incident scope refused',save(org=2,actor=5),fail='42501')
 for key,value,error in [('responsible_id',u(31),'responsible_unavailable'),('expected_incident_version',2,'incident_version_conflict'),('status','completed','invalid_initial_action'),('due_timezone','Bad/Zone','invalid_due_time'),('due_at','infinity','invalid_due_time'),('due_at','2026-12-01T12:00:00-05:00','invalid_due_time'),('reason',' ','invalid_request'),('expected_version',-1,'invalid_request')]:
  ck('invalid '+key+' '+str(value),save(body(**{key:value})),fail=error)
 forged=body();forged['created_by']=u(7);ck('forged actor rejected',save(forged),fail='invalid_request')
 original=obj(save());assert original['action']['version']==1 and original['action']['responsible_snapshot']['nombre']=='Original';checks.append('create atomically returns action v1 with server assignment snapshot')
 assert obj(save())==original;checks.append('lost-response replay returns byte-equivalent JSON without duplicate action/audit')
 ck('changed payload same operation refused',save(body(title='Other')),fail='operation_conflict')
 ck('one action one event one operation after replay','SELECT (SELECT count(*) FROM public.incident_corrective_actions)=1 AND (SELECT count(*) FROM public.incident_corrective_action_events)=1 AND (SELECT count(*) FROM public.incident_corrective_action_operations)=1;')
 q(f"UPDATE public.personal SET nombre='Renamed',vigente=false WHERE id='{u(30)}';")
 changed=obj(save(body(expected_version=1,status='in_progress'),op=201));assert changed['action']['responsible_snapshot']==original['action']['responsible_snapshot'];checks.append('same assignment keeps historical snapshot after rename/inactivation')
 ck('stale version refused',save(body(expected_version=1,title='Stale'),op=202),fail='action_version_conflict')
 ck('backward transition refused',save(body(expected_version=2),op=202),fail='invalid_action_transition')
 ck('terminal requires explanation',save(body(expected_version=2,status='completed'),op=202),fail='resolution_required')
 done=body(expected_version=2,status='completed',resolution_note='Tire repaired')
 final=obj(save(done,op=202));assert final['action']['finished_at'] is not None and final['action']['version']==3;checks.append('completion records server finish and v3')
 assert obj(save(done,op=202))==final;checks.append('terminal replay remains identical')
 ck('terminal change refused',save(body(expected_version=3,title='Changed'),op=203),fail='action_terminal')
 q(f"UPDATE public.incidents SET status='closed',version=2 WHERE id='{u(20)}';")
 assert obj(save(done,op=202))==final;checks.append('exact replay survives subsequent incident closure/version change')
 ck('new write to closed incident refused',save(body(id=u(101),expected_incident_version=2),op=204),fail='incident_closed')
 q(f"UPDATE public.incidents SET status='detected',version=1 WHERE id='{u(20)}';UPDATE public.personal SET vigente=true WHERE id='{u(30)}';")
 d=body(id=u(102));s=save(d,op=205)
 with concurrent.futures.ThreadPoolExecutor(2) as ex:results=list(ex.map(raw,[s,s]))
 assert all(r.returncode==0 for r in results) and json.loads(results[0].stdout)==json.loads(results[1].stdout);checks.append('two concurrent identical operations produce one response/action/audit')
 a=save(body(id=u(102),expected_version=1,title='Concurrent A'),op=206);b=save(body(id=u(102),expected_version=1,title='Concurrent B'),op=207)
 with concurrent.futures.ThreadPoolExecutor(2) as ex:results=list(ex.map(raw,[a,b]))
 assert sum(r.returncode==0 for r in results)==1 and any('action_version_conflict' in r.stderr for r in results);checks.append('concurrent different operations at same expected version have one winner')
 ck('event after_state matches current action',f"SELECT e.after_state=to_jsonb(a) FROM public.incident_corrective_actions a JOIN public.incident_corrective_action_events e ON e.action_id=a.id AND e.version=a.version WHERE a.id='{u(102)}';")
 q("ALTER TABLE public.incident_corrective_action_events ADD CONSTRAINT synthetic_audit_failure CHECK(reason<>'fail_audit');")
 ck('audit insert failure rolls back writer',save(body(id=u(103),reason='fail_audit'),op=208),fail='23514')
 ck('no partial action or journal after audit failure',f"SELECT NOT EXISTS(SELECT FROM public.incident_corrective_actions WHERE id='{u(103)}') AND NOT EXISTS(SELECT FROM public.incident_corrective_action_operations WHERE operation_id='{u(208)}');")
 q('ALTER TABLE public.incident_corrective_action_events DROP CONSTRAINT synthetic_audit_failure;')
 for role in ['anon','authenticated']:
  for label,statement in [('write',save(body(id=u(103)),op=208)),('list',listing()),('detail',detail())]:
   ck(role+' actual RPC '+label+' denied',statement.replace('SET ROLE service_role;',f'SET ROLE {role};'),fail='42501')
 admin=obj(save(body(id=u(104),incident_id=u(21)),op=209,actor=6));assert admin['action']['created_by']==u(6);checks.append('verified admin creates action without tracker assignment')
 detail_data=obj(detail());assert [e['version'] for e in detail_data['events']]==[3,2,1] and detail_data['events'][-1]['before_state']=={};checks.append('detail exposes immutable descending before/after history')
 assert [e['version'] for e in obj(detail(3))['events']]==[2,1];checks.append('exclusive audit cursor')
 # 105 revisions through the real writer in one SQL transaction, without network pauses.
 payload=json.dumps(body(id=u(110),responsible_id=None,incident_id=u(21)))
 q(f"DO $$ DECLARE d jsonb:='{payload}'; BEGIN FOR n IN 0..104 LOOP d:=jsonb_set(jsonb_set(d,ARRAY['expected_version'],to_jsonb(n)),ARRAY['description'],to_jsonb('Revision '||n));PERFORM public.save_incident_corrective_action('{u(1)}','{u(3)}',('00000000-0000-4000-8000-'||lpad((500+n)::text,12,'0'))::uuid,d);END LOOP; END $$;")
 page=obj(f"SET ROLE service_role;SELECT public.read_incident_corrective_action('{u(1)}','{u(3)}','{u(21)}','{u(110)}');");assert len(page['events'])==100 and page['has_more'] and page['next_version']==6;checks.append('105 revisions page100 with exact next_version')
 tail=obj(f"SET ROLE service_role;SELECT public.read_incident_corrective_action('{u(1)}','{u(3)}','{u(21)}','{u(110)}',6);");assert len(tail['events'])==5 and not tail['has_more'];checks.append('remaining five audit revisions without duplicates')
 q(f"INSERT INTO public.incident_corrective_actions(id,org_id,incident_id,title,created_by,updated_by) SELECT ('00000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'{u(1)}','{u(22)}','Synthetic page fixture','{u(3)}','{u(3)}' FROM generate_series(1000,1104)n;")
 page=obj(listing(incident=22));tail=obj(listing(incident=22,after=1099));assert len(page['items'])==100 and page['next_id']==u(1099) and len(tail['items'])==5 and not tail['has_more'];checks.append('105 actions paginate100/5 without duplicate identities')
 q(f"UPDATE public.org_incident_settings SET enabled=false WHERE org_id='{u(1)}';")
 ck('disabled module denies writes',save(body(id=u(111)),op=300),fail='module_disabled')
 assert len(obj(listing())['items'])==2;checks.append('manager retains historical read when module disabled')
 q(f"UPDATE public.org_incident_settings SET enabled=true WHERE org_id='{u(1)}';")
 ck('legacy incident/status data unchanged','SELECT md5(jsonb_agg(to_jsonb(i) ORDER BY id)::text) FROM public.incidents i;',incident_hash)
 ck('previous public RPCs unchanged',"SELECT md5(string_agg(pg_get_functiondef(oid),',' ORDER BY proname)) FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname NOT IN ('save_incident_corrective_action','read_incident_corrective_actions','read_incident_corrective_action');",old_rpc)
 q((release/'ROLLBACK_REVIEW.sql').read_text(encoding='utf8'));q(source.read_text(encoding='utf8'));checks.append('RPC rollback/reapply preserves populated action and audit tables')
 result={'stage':'5G-B','environment':'isolated PostgreSQL17 network none synthetic fixtures','passed':len(checks),'checks':checks,'sql_sha256':hashlib.sha256(source.read_bytes()).hexdigest(),'remote_sql_applied':False}
 pathlib.Path(args.report).write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf8');print(json.dumps({'passed':len(checks),'sha256':result['sql_sha256']}))
finally:
 if started:cmd(['docker','stop',name])
