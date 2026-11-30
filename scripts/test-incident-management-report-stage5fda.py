"""5F-D-A isolated PostgreSQL17 read-only report checks. No remote connection."""
import argparse,ast,hashlib,json,pathlib,subprocess,time
p=argparse.ArgumentParser();p.add_argument('--report',required=True);args=p.parse_args()
root=pathlib.Path(__file__).resolve().parents[1];name='geofield-report5fda-pg17';checks=[];started=False
source=root/'supabase/preview-releases/incidents-stage5fda/20261130165734_incidents_management_report_stage5fda_preview.sql';sql=source.read_text(encoding='utf8')
rollback=(source.parent/'ROLLBACK_REVIEW.sql').read_text(encoding='utf8')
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
def read(actor=4,org=1,before=None,before_id=None,role='service_role'):
 stamp='NULL' if before is None else "'"+before+"'";iid='NULL' if before_id is None else "'"+before_id+"'"
 return f"SET ROLE {role};SELECT public.read_incident_management_report('{u(org)}','{u(actor)}',{stamp},{iid});"
def obj(s):return json.loads(q(s))
def save(version,priority,op):
 body={'id':u(1000),'expected_version':version,'expected_incident_version':1,'priority':priority,'responsible_id':u(60),'reason':'Synthetic report test'}
 return f"SET ROLE service_role;SELECT public.save_incident_triage('{u(1)}','{u(4)}','{u(op)}','{json.dumps(body)}');"
def hashes():return q("SELECT jsonb_build_object('incidents',(SELECT md5(jsonb_agg(to_jsonb(i) ORDER BY id)::text) FROM public.incidents i),'triage',(SELECT md5(jsonb_agg(to_jsonb(t) ORDER BY org_id,incident_id)::text) FROM public.incident_triage t),'events',(SELECT md5(jsonb_agg(to_jsonb(e) ORDER BY org_id,incident_id,version)::text) FROM public.incident_triage_events e),'operations',(SELECT md5(jsonb_agg(to_jsonb(o) ORDER BY org_id,actor_id,operation_id)::text) FROM public.incident_triage_operations o),'selections',(SELECT md5(jsonb_agg(to_jsonb(c) ORDER BY incident_id)::text) FROM public.incident_catalog_selections c));")
try:
 r=cmd(['docker','run','--rm','-d','--network','none','--name',name,'-e','POSTGRES_HOST_AUTH_METHOD=trust','postgres:17']);assert r.returncode==0,r.stderr;started=True
 for _ in range(40):
  if cmd(['docker','exec',name,'pg_isready','-U','postgres']).returncode==0:break
  time.sleep(.5)
 else:raise AssertionError('postgres unavailable')
 tree=ast.parse((root/'scripts/test-incident-capture-stage5db.py').read_text(encoding='utf8'));q(next(n.value for n in ast.walk(tree) if isinstance(n,ast.Constant) and isinstance(n.value,str) and n.value.startswith('CREATE ROLE anon;')))
 q("ALTER TABLE public.personal ADD COLUMN nombre text NOT NULL DEFAULT 'Synthetic',ADD COLUMN apellido text,ADD COLUMN is_deleted boolean NOT NULL DEFAULT false,ADD COLUMN vigente boolean NOT NULL DEFAULT true,ADD COLUMN activo boolean,ADD COLUMN activo_bool boolean,ADD COLUMN fecha_inicio date,ADD COLUMN fecha_fin date,ADD UNIQUE(org_id,id);")
 for path in ['supabase/migrations/20261104194644_incident_core_preview.sql','supabase/migrations/20261104202018_incident_evidence_preview.sql','supabase/preview-releases/incidents-stage5a/20261130094958_incidents_catalog_foundation_stage5a_preview.sql','supabase/preview-releases/incidents-stage5b/20261130100339_incidents_catalog_api_stage5b_preview.sql','supabase/preview-releases/incidents-stage5da/20261130145240_incidents_catalog_selection_stage5da_preview.sql','supabase/preview-releases/incidents-stage5db/20261130150239_incidents_catalog_capture_stage5db_preview.sql','supabase/preview-releases/incidents-stage5fa/20261130162058_incidents_triage_stage5fa_preview.sql']:q((root/path).read_text(encoding='utf8'))
 old_functions=q("SELECT md5(string_agg(pg_get_functiondef(oid),',' ORDER BY proname)) FROM pg_proc WHERE pronamespace='public'::regnamespace;")
 q('ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT EXECUTE ON FUNCTIONS TO PUBLIC,anon,authenticated;');q(sql);checks.append('compiles with real legacy/catalog/management SQL and broad default grants')
 q(f"INSERT INTO public.organizations(id) VALUES('{u(1)}'),('{u(2)}');INSERT INTO auth.users SELECT ('00000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid FROM generate_series(3,8)n;INSERT INTO public.org_members VALUES('{u(1)}','{u(3)}','tracker',true),('{u(1)}','{u(4)}','owner',true),('{u(1)}','{u(5)}','admin',true),('{u(2)}','{u(6)}','owner',true),('{u(1)}','{u(7)}','viewer',true),('{u(1)}','{u(8)}','owner',true);INSERT INTO public.memberships SELECT org_id,user_id,role,NULL FROM public.org_members;INSERT INTO public.org_incident_settings(org_id,enabled,updated_by) VALUES('{u(1)}',true,'{u(4)}'),('{u(2)}',true,'{u(6)}');INSERT INTO public.geofences VALUES('{u(50)}','{u(1)}','Synthetic',true),('{u(51)}','{u(2)}','Foreign',true);INSERT INTO public.personal(id,org_id,nombre,apellido) VALUES('{u(60)}','{u(1)}','Original','Person'),('{u(61)}','{u(2)}','Foreign','Person');")
 for org,fence,start,end in [(1,50,1000,1204),(2,51,2000,2001)]:
  q(f"INSERT INTO public.incidents(id,org_id,author_id,geofence_id,geofence_name_snapshot,title,category,severity,status,lat,lng,location_source,captured_at,observed_at,received_at) SELECT ('00000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'{u(org)}','{u(3)}','{u(fence)}','Synthetic','Synthetic incident','other','unknown','detected',0,0,'manual','2026-11-30T10:00:00Z','2026-11-30T10:00:00Z','2026-11-30T10:00:00Z' FROM generate_series({start},{end})n;")
 q(f"INSERT INTO public.incident_categories(id,org_id,code,label_es,created_by) VALUES('{u(70)}','{u(1)}','fleet','Original category','{u(4)}');INSERT INTO public.incident_subcategories(id,org_id,category_id,code,label_es,created_by) VALUES('{u(71)}','{u(1)}','{u(70)}','tires','Original child','{u(4)}');INSERT INTO public.incident_catalog_selections(incident_id,org_id,category_id,category_version,subcategory_id,subcategory_version) VALUES('{u(1000)}','{u(1)}','{u(70)}',1,'{u(71)}',1);")
 q(save(0,'high',90));q(f"UPDATE public.personal SET nombre='Renamed',vigente=false WHERE id='{u(60)}';UPDATE public.incident_categories SET label_es='Renamed category',active=false,version=2 WHERE id='{u(70)}';");q(save(1,'urgent',91));baseline=hashes()
 first=obj(read());assert len(first['items'])==100 and first['has_more'] and first['next']['before_id']==u(1105);checks.append('first page bounded to100 with exclusive receipt/id cursor')
 second=obj(read(before=first['next']['before'],before_id=first['next']['before_id']));third=obj(read(before=second['next']['before'],before_id=second['next']['before_id']));rows=first['items']+second['items']+third['items']
 assert len(rows)==205 and len({r['id'] for r in rows})==205 and [r['id'] for r in rows]==[u(n) for n in range(1204,999,-1)];checks.append('205 timestamp ties paginate completely in descending UUID order without duplicates')
 assert len(third['items'])==5 and not third['has_more'] and third['next'] is None;checks.append('last page has explicit end signal')
 empty=obj(read(before=third['items'][-1]['received_at'],before_id=third['items'][-1]['id']));assert empty['items']==[] and not empty['has_more'] and empty['next'] is None;checks.append('cursor past history returns empty bounded page')
 assert all(r['org_id']==u(1) for r in rows);checks.append('batch contains no foreign organization incident')
 unset=next(r for r in rows if r['id']==u(1204));assert unset['management']['priority']=='unassigned' and unset['management']['version']==0 and unset['management']['responsible_id'] is None and unset['catalog_selection'] is None;checks.append('unmanaged legacy record keeps explicit virtual unset state and no catalog')
 managed=next(r for r in rows if r['id']==u(1000));assert managed['management']['version']==2 and managed['management']['priority']=='urgent' and managed['management']['responsible_snapshot']['nombre']=='Original';checks.append('joins current priority once and preserves original inactive responsible snapshot')
 assert managed['catalog_selection']['category']['label_es']=='Original category' and managed['catalog_selection']['subcategory']['label_es']=='Original child';checks.append('joins immutable catalog labels after rename and deactivation')
 unset=next(r for r in rows if r['id']==u(1001));assert unset['management']['priority']=='unassigned' and unset['management']['version']==0 and unset['management']['responsible_id'] is None;checks.append('legacy incident has virtual unset management without inserted defaults')
 assert unset['catalog_selection'] is None;checks.append('legacy classification remains intact without invented catalog data')
 assert len([r for r in rows if r['id']==u(1000)])==1;checks.append('multiple audit events never multiply report rows')
 assert 'events' not in managed['management'] and not any(k in managed['management']['responsible_snapshot'] for k in ['email','telefono','documento']);checks.append('report excludes audit payloads and live personal directory details')
 assert first['kind']=='incident_management_report' and first['schema_version']==1 and first['org_id']==u(1) and first['user_id']==u(4) and first['manager'] is True and first['generated_at'];checks.append('report has identity and generation metadata')
 assert len(obj(read(actor=5))['items'])==100;checks.append('active admin can report organization history')
 ck('tracker cannot bulk read even own incidents',read(actor=3),fail='42501');ck('viewer cannot bulk read',read(actor=7),fail='42501');ck('foreign manager denied',read(actor=6),fail='42501')
 foreign=obj(read(actor=6,org=2));assert len(foreign['items'])==2 and all(r['org_id']==u(2) for r in foreign['items']);checks.append('foreign manager reads only its own organization')
 q(f"UPDATE public.memberships SET revoked_at=now() WHERE user_id='{u(8)}';");ck('revoked manager denied',read(actor=8),fail='42501');q(f"UPDATE public.memberships SET revoked_at=NULL WHERE user_id='{u(8)}';UPDATE public.org_members SET is_active=false WHERE user_id='{u(8)}';");ck('inactive canonical manager denied',read(actor=8),fail='42501')
 q(f"UPDATE public.org_incident_settings SET enabled=false WHERE org_id='{u(1)}';");disabled=obj(read());assert not disabled['enabled'] and len(disabled['items'])==100;checks.append('disabled module retains authorized historical reports')
 q(f"UPDATE public.organizations SET suspended=true WHERE id='{u(1)}';");ck('suspended organization denied',read(),fail='42501');q(f"UPDATE public.organizations SET suspended=false,active=false WHERE id='{u(1)}';");ck('inactive organization denied',read(),fail='42501');q(f"UPDATE public.organizations SET active=true WHERE id='{u(1)}';")
 q(f"UPDATE public.memberships SET revoked_at=now() WHERE user_id='{u(8)}';");ck('revoked manager denied',read(actor=8),fail='42501');q(f"UPDATE public.memberships SET revoked_at=NULL WHERE user_id='{u(8)}';UPDATE public.org_members SET is_active=false WHERE user_id='{u(8)}';");ck('inactive canonical manager denied',read(actor=8),fail='42501');q(f"UPDATE public.org_members SET is_active=true WHERE user_id='{u(8)}';")
 for before,iid in [('2026-11-30T10:00:00Z',None),(None,u(1000)),('infinity',u(1000)),('-infinity',u(1000))]:ck('invalid cursor pair '+str(before)+str(iid),read(before=before,before_id=iid),fail='invalid_cursor')
 for role in ['anon','authenticated']:ck(role+' cannot execute reader',read(role=role),fail='42501')
 ck('RPC closed search path and bounded timeouts',"SELECT prosecdef AND proconfig @> ARRAY['search_path=\"\"','TimeZone=UTC','lock_timeout=2s','statement_timeout=15s'] FROM pg_proc WHERE oid='public.read_incident_management_report(uuid,uuid,timestamptz,uuid)'::regprocedure;")
 ck('cursor index matches deterministic ordering',"SELECT pg_get_indexdef('public.incidents_management_report_cursor_idx'::regclass) LIKE '%(org_id, received_at DESC, id DESC)%';")
 assert hashes()==baseline;checks.append('all incident management audit journal and catalog data hashes unchanged by reads')
 ck('all preexisting RPC definitions unchanged',"SELECT md5(string_agg(pg_get_functiondef(oid),',' ORDER BY proname)) FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname<>'read_incident_management_report';",old_functions)
 q(rollback);assert hashes()==baseline;q(sql);assert len(obj(read())['items'])==100;checks.append('reader/index rollback and reapply retain populated history')
 result={'stage':'5F-D-A','environment':'isolated PostgreSQL17 network none synthetic data','passed':len(checks),'checks':checks,'fixture_incidents':207,'sql_sha256':hashlib.sha256(source.read_bytes()).hexdigest(),'remote_sql_applied':False}
 path=pathlib.Path(args.report);path.parent.mkdir(parents=True,exist_ok=True);path.write_text(json.dumps(result,indent=2),encoding='utf8');print(json.dumps({'passed':len(checks),'sha256':result['sql_sha256']}))
finally:
 if started:cmd(['docker','stop',name])
