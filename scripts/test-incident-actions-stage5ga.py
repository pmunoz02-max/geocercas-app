"""Closed corrective-action foundation on PostgreSQL17 with synthetic data, no network."""
import argparse, ast, hashlib, json, pathlib, subprocess, time
p=argparse.ArgumentParser();p.add_argument('--report',required=True);args=p.parse_args()
root=pathlib.Path(__file__).resolve().parents[1]
release=root/'supabase/preview-releases/incidents-stage5ga'
source=next(release.glob('*_incidents_corrective_actions_stage5ga_preview.sql'))
name='geofield-actions5ga-pg17'; checks=[]; started=False
def cmd(a,**kw):return subprocess.run(a,text=True,encoding='utf8',capture_output=True,timeout=45,**kw)
def raw(s):return cmd(['docker','exec','-i',name,'psql','-U','postgres','-X','-qAt','-v','ON_ERROR_STOP=1','-v','VERBOSITY=verbose'],input=s)
def q(s,fail=None):
 r=raw(s)
 assert (r.returncode!=0 and fail in r.stderr) if fail else r.returncode==0,(s,r.stderr)
 return r.stdout.strip()
def ck(label,s,expected='t',fail=None):
 v=q(s,fail)
 if not fail:assert v==expected,(label,v)
 checks.append(label)
def u(n):return f'00000000-0000-4000-8000-{n:012d}'
def insert(n=100,extra='',org=1,incident=20):
 return f"INSERT INTO public.incident_corrective_actions(id,org_id,incident_id,title,created_by,updated_by{', '+extra.split('=',1)[0] if extra else ''}) VALUES('{u(n)}','{u(org)}','{u(incident)}','Repair tire','{u(3)}','{u(3)}'{', '+extra.split('=',1)[1] if extra else ''});"
try:
 r=cmd(['docker','run','--rm','-d','--network','none','--name',name,'-e','POSTGRES_HOST_AUTH_METHOD=trust','postgres:17']);assert r.returncode==0,r.stderr;started=True
 for _ in range(40):
  if cmd(['docker','exec',name,'pg_isready','-U','postgres']).returncode==0:break
  time.sleep(.5)
 else:raise AssertionError('postgres unavailable')
 tree=ast.parse((root/'scripts/test-incident-capture-stage5db.py').read_text(encoding='utf8'))
 q(next(n.value for n in ast.walk(tree) if isinstance(n,ast.Constant) and isinstance(n.value,str) and n.value.startswith('CREATE ROLE anon;')))
 q("ALTER TABLE public.personal ADD COLUMN nombre text, ADD COLUMN apellido text, ADD COLUMN vigente boolean DEFAULT true, ADD COLUMN activo boolean;")
 for path in ['supabase/migrations/20261104194644_incident_core_preview.sql','supabase/migrations/20261104202018_incident_evidence_preview.sql']:
  q((root/path).read_text(encoding='utf8'))
 old_rpc=q("SELECT md5(string_agg(pg_get_functiondef(oid),',' ORDER BY proname)) FROM pg_proc WHERE pronamespace='public'::regnamespace;")
 q('ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO PUBLIC,anon,authenticated,service_role;ALTER DEFAULT PRIVILEGES GRANT EXECUTE ON FUNCTIONS TO PUBLIC,anon,authenticated,service_role;')
 q(source.read_text(encoding='utf8'));checks.append('compiles against actual legacy core/evidence with broad default grants')
 rollback=(release/'ROLLBACK_REVIEW.sql').read_text(encoding='utf8')
 q(rollback);q(source.read_text(encoding='utf8'));checks.append('empty guarded rollback and reapply succeed')
 q(f"INSERT INTO public.organizations(id) VALUES('{u(1)}'),('{u(2)}');INSERT INTO auth.users VALUES('{u(3)}');INSERT INTO public.geofences(id,org_id,name) VALUES('{u(10)}','{u(1)}','Synthetic');INSERT INTO public.personal(id,org_id,nombre,apellido,vigente,activo) VALUES('{u(30)}','{u(1)}','Original','Person',true,true),('{u(31)}','{u(2)}','Foreign','Person',true,true),('{u(32)}','{u(1)}','Inactive','Person',false,true);")
 q(f"INSERT INTO public.incidents(id,org_id,author_id,geofence_id,geofence_name_snapshot,title,category,severity,status,lat,lng,location_source,captured_at,observed_at) VALUES('{u(20)}','{u(1)}','{u(3)}','{u(10)}','Synthetic','Legacy incident','other','unknown','detected',0,0,'manual',now(),now());")
 baseline=q('SELECT md5(jsonb_agg(to_jsonb(i) ORDER BY id)::text) FROM public.incidents i;')
 tables=['incident_corrective_actions','incident_corrective_action_events','incident_corrective_action_operations']
 for table in tables:
  ck(table+' RLS enabled and zero policies',f"SELECT relrowsecurity AND NOT EXISTS(SELECT FROM pg_policy WHERE polrelid=c.oid) FROM pg_class c WHERE oid='public.{table}'::regclass;")
  for role in ['anon','authenticated','service_role']:
   for priv in ['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER']:
    ck(f'{role} has no {priv} on {table}',f"SELECT NOT has_table_privilege('{role}','public.{table}','{priv}');")
   ck(f'{role} actual read denied {table}',f'SET ROLE {role};SELECT * FROM public.{table};',fail='42501')
 for role in ['anon','authenticated','service_role']:
  ck(role+' private functions inaccessible',f"SELECT NOT has_schema_privilege('{role}','incident_actions_private','USAGE') AND NOT EXISTS(SELECT FROM pg_proc WHERE pronamespace='incident_actions_private'::regnamespace AND has_function_privilege('{role}',oid,'EXECUTE'));")
 ck('wrong org incident rejected',insert(org=2),fail='23503')
 ck('initial terminal state rejected',insert(extra="status='completed'"),fail='invalid_initial_action')
 ck('initial version rejected',insert(extra='version=2'),fail='invalid_initial_action')
 ck('foreign responsible rejected',insert(extra=f"responsible_id='{u(31)}'"),fail='invalid_action_responsible')
 ck('inactive responsible rejected',insert(extra=f"responsible_id='{u(32)}'"),fail='invalid_action_responsible')
 q(insert(extra=f"responsible_id='{u(30)}'"))
 ck('server snapshot captures original name',f"SELECT responsible_snapshot->>'nombre'='Original' FROM public.incident_corrective_actions WHERE id='{u(100)}';")
 q(f"UPDATE public.personal SET nombre='Renamed',vigente=false WHERE id='{u(30)}';UPDATE public.incident_corrective_actions SET version=2,status='in_progress',responsible_snapshot='{{\"nombre\":\"Forged\"}}' WHERE id='{u(100)}';")
 ck('rename/inactivity does not rewrite snapshot',f"SELECT responsible_snapshot->>'nombre'='Original' FROM public.incident_corrective_actions WHERE id='{u(100)}';")
 for label,setter,error in [('version','version=2','action_version_conflict'),('identity',f"version=3,incident_id='{u(21)}'",'action_identity_immutable'),('regression',"version=3,status='pending'",'invalid_action_transition'),('timezone',"version=3,due_at=now(),due_timezone='Bad/Zone'",'invalid_due_timezone'),('infinite deadline',"version=3,due_at='infinity',due_timezone='UTC'",'23514'),('deadline without zone','version=3,due_at=now()','23514'),('empty resolution',"version=3,status='completed'",'23514')]:
  ck(label+' rejected',f"UPDATE public.incident_corrective_actions SET {setter} WHERE id='{u(100)}';",fail=error)
 q(f"UPDATE public.incident_corrective_actions SET version=3,due_at='2026-12-01T17:00:00Z',due_timezone='America/Guayaquil' WHERE id='{u(100)}';")
 ck('due UTC and zone retained',f"SELECT due_at='2026-12-01T17:00:00Z'::timestamptz AND due_timezone='America/Guayaquil' FROM public.incident_corrective_actions WHERE id='{u(100)}';")
 q(f"UPDATE public.incident_corrective_actions SET version=4,status='completed',resolution_note='Repair verified',finished_at='2000-01-01' WHERE id='{u(100)}';")
 ck('completion timestamp derived by server',f"SELECT finished_at=updated_at AND finished_at>=created_at FROM public.incident_corrective_actions WHERE id='{u(100)}';")
 ck('terminal edits refused',f"UPDATE public.incident_corrective_actions SET version=5,title='Changed' WHERE id='{u(100)}';",fail='action_terminal')
 ck('deletion refused',f"DELETE FROM public.incident_corrective_actions WHERE id='{u(100)}';",fail='action_delete_forbidden')
 q(insert(n=101));q(f"UPDATE public.incident_corrective_actions SET version=2,status='cancelled',resolution_note='No longer required' WHERE id='{u(101)}';")
 checks.append('pending action may be cancelled with explanation')
 q(f"INSERT INTO public.incident_corrective_action_events(org_id,incident_id,action_id,version,operation_id,actor_id,before_state,after_state,reason) VALUES('{u(1)}','{u(20)}','{u(100)}',4,'{u(200)}','{u(3)}','{{}}','{{}}','Synthetic test');INSERT INTO public.incident_corrective_action_operations(org_id,incident_id,action_id,operation_id,actor_id,request_hash,response) VALUES('{u(1)}','{u(20)}','{u(100)}','{u(200)}','{u(3)}',repeat('a',64),'{{}}');")
 for table in tables[1:]:
  ck(table+' update blocked',f'UPDATE public.{table} SET received_at=now();',fail='action_history_immutable')
  ck(table+' delete blocked',f'DELETE FROM public.{table};',fail='action_history_immutable')
 ck('populated rollback refused',rollback,fail='rollback_refused_nonempty')
 ck('legacy incident and status unchanged','SELECT md5(jsonb_agg(to_jsonb(i) ORDER BY id)::text) FROM public.incidents i;',baseline)
 ck('legacy functions unchanged',"SELECT md5(string_agg(pg_get_functiondef(oid),',' ORDER BY proname)) FROM pg_proc WHERE pronamespace='public'::regnamespace;",old_rpc)
 result={'stage':'5G-A','environment':'isolated PostgreSQL17 network none synthetic fixtures','passed':len(checks),'checks':checks,'sql_sha256':hashlib.sha256(source.read_bytes()).hexdigest(),'remote_sql_applied':False,'api_writer_implemented':False}
 pathlib.Path(args.report).write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf8');print(json.dumps({'passed':len(checks),'sha256':result['sql_sha256']}))
finally:
 if started:cmd(['docker','stop',name])
