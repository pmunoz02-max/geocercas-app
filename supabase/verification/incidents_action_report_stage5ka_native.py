from pathlib import Path
import os,subprocess,sys,json,uuid
repo=Path(__file__).resolve().parents[2];root=Path(sys.argv[1]).resolve();env=os.environ.copy();env['PGPASSWORD']=(root/'local-test.password').read_text().strip();env['PGCLIENTENCODING']='UTF8';env['PGCONNECT_TIMEOUT']='3';checks=[]
def run(sql,db):
 return subprocess.run([str(root/'pgsql/bin/psql.exe'),'-X','-qAt','-h','127.0.0.1','-p','5432','-U','postgres','-d',db,'-v','ON_ERROR_STOP=1','-v','VERBOSITY=verbose'],input=sql,env=env,text=True,encoding='utf-8',capture_output=True,timeout=25,creationflags=subprocess.CREATE_NO_WINDOW)
def good(sql,db):
 r=run(sql,db)
 if r.returncode:raise RuntimeError(r.stderr)
 return r.stdout.strip()
def check(name,value):
 checks.append({'name':name,'passed':bool(value)})
 if not value:raise AssertionError(name)
def bad(name,sql,code):
 r=run(sql,db);check(name,r.returncode!=0 and code in r.stderr)
def uid(n):return f'10000000-0000-4000-8000-{n:012d}'
def lit(v):return "'"+str(v).replace("'","''")+"'"
org,other,owner,tracker,foreign,incident,incident2,person=[uid(n) for n in range(1,9)]
def query(filters=None,after=None,actor=owner,organization=org):
 return f"SELECT read_incident_action_report('{organization}','{actor}',{lit(json.dumps(filters or {}))}::jsonb,{lit(after)+'::uuid' if after else 'NULL'});"
def read(filters=None,after=None,actor=owner,organization=org):return json.loads(good('SET ROLE service_role;'+query(filters,after,actor,organization),db))
db='actions5ka_'+uuid.uuid4().hex[:10];created=False
try:
 assert Path(good('SHOW data_directory','postgres')).resolve()==(root/'data').resolve()
 assert good("SELECT host(inet_server_addr())='127.0.0.1' AND inet_server_port()=5432",'postgres')=='t'
 good('CREATE DATABASE '+db,'postgres');created=True
 good("""CREATE TABLE organizations(id uuid PRIMARY KEY,active boolean,suspended boolean);CREATE TABLE org_members(org_id uuid,user_id uuid,is_active boolean,role text);CREATE TABLE memberships(org_id uuid,user_id uuid,revoked_at timestamptz,role text);CREATE TABLE org_incident_settings(org_id uuid,enabled boolean);CREATE SCHEMA incident_catalog_private;CREATE SCHEMA incident_triage_private;
 CREATE FUNCTION incident_catalog_private.authorize_capture(p_org uuid,p_actor uuid,p_write boolean) RETURNS void LANGUAGE plpgsql SET search_path='' AS $$ DECLARE r text;BEGIN
 IF p_org IS NULL OR p_actor IS NULL OR p_write IS NULL THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501';END IF;
 PERFORM 1 FROM public.organizations WHERE id=p_org AND active AND NOT suspended FOR SHARE;IF NOT FOUND THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501';END IF;
 SELECT role INTO r FROM public.org_members WHERE org_id=p_org AND user_id=p_actor AND is_active FOR SHARE;IF NOT FOUND OR r NOT IN ('owner','admin','tracker') THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501';END IF;
 PERFORM 1 FROM public.memberships WHERE org_id=p_org AND user_id=p_actor AND revoked_at IS NULL AND ((r IN ('owner','admin') AND role IN ('owner','admin')) OR (r='tracker' AND role='tracker')) FOR SHARE;IF NOT FOUND THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501';END IF;
 IF p_write THEN PERFORM 1 FROM public.org_incident_settings WHERE org_id=p_org AND enabled FOR SHARE;IF NOT FOUND THEN RAISE EXCEPTION 'module_disabled' USING ERRCODE='42501';END IF;END IF;END $$;
 CREATE FUNCTION incident_triage_private.authorize_manager(p_org uuid,p_actor uuid,p_write boolean) RETURNS void LANGUAGE plpgsql SET search_path='' AS $$ DECLARE r text;BEGIN PERFORM incident_catalog_private.authorize_capture(p_org,p_actor,p_write);SELECT role INTO r FROM public.org_members WHERE org_id=p_org AND user_id=p_actor AND is_active;IF r NOT IN ('owner','admin') OR r IS NULL THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501';END IF;END $$;
 CREATE TABLE incidents(id uuid,org_id uuid,title text,status text,version bigint,PRIMARY KEY(org_id,id));
 CREATE TABLE incident_corrective_actions(id uuid PRIMARY KEY,org_id uuid,incident_id uuid,title text,status text,responsible_id uuid,responsible_snapshot jsonb,version bigint,due_at timestamptz,due_timezone text,finished_at timestamptz,created_at timestamptz DEFAULT now()-interval '2days',updated_at timestamptz DEFAULT now(),FOREIGN KEY(org_id,incident_id) REFERENCES incidents(org_id,id));
 ALTER TABLE incidents ENABLE ROW LEVEL SECURITY;ALTER TABLE incident_corrective_actions ENABLE ROW LEVEL SECURITY;REVOKE ALL ON incidents,incident_corrective_actions FROM PUBLIC,anon,authenticated,service_role;
 """,db)
 for o in [org,other]:good(f"INSERT INTO organizations VALUES('{o}',true,false);INSERT INTO org_incident_settings VALUES('{o}',false);",db)
 for o,a,r in [(org,owner,'owner'),(org,tracker,'tracker'),(other,foreign,'owner')]:good(f"INSERT INTO org_members VALUES('{o}','{a}',true,'{r}');INSERT INTO memberships VALUES('{o}','{a}',null,'{r}');",db)
 good(f"INSERT INTO incidents VALUES('{incident}','{org}','Incidencia 1','detected',1),('{incident2}','{org}','Incidencia 2','closed',2),('{uid(99)}','{other}','Foreign','detected',1);",db)
 sql=next((repo/'supabase/migrations').glob('*incidents_action_report_stage5ka_preview.sql')).read_text(encoding='utf-8');rollback=(repo/'supabase/verification/incidents_action_report_stage5ka_rollback.sql').read_text()
 good(sql,db);check('empty zero summary and unknown completion',read()['summary']['total']==0 and read()['summary']['completion_percent'] is None)
 for role in ['anon','authenticated']:bad(role+' denied execute','SET ROLE '+role+';'+query(),'42501')
 bad('tracker denied','SET ROLE service_role;'+query(actor=tracker),'42501');bad('foreign manager denied','SET ROLE service_role;'+query(actor=foreign),'42501')
 for change,restore,label in [("UPDATE org_members SET is_active=false WHERE user_id='"+owner+"'","UPDATE org_members SET is_active=true WHERE user_id='"+owner+"'",'inactive membership'),("UPDATE memberships SET revoked_at=now() WHERE user_id='"+owner+"'","UPDATE memberships SET revoked_at=null WHERE user_id='"+owner+"'",'revoked membership'),("UPDATE organizations SET suspended=true WHERE id='"+org+"'","UPDATE organizations SET suspended=false WHERE id='"+org+"'",'suspended organization')]:
  good(change,db);bad(label,'SET ROLE service_role;'+query(),'42501');good(restore,db)
 for f in [{'actor':owner},{'status':'bad'},{'status':False},{'unassigned_only':None},{'unassigned_only':'true'},{'incident_id':'bad'},{'responsible_id':True},{'due_scope':'invalid'},{'unassigned_only':True,'responsible_id':person}]:bad('invalid filter '+json.dumps(f),'SET ROLE service_role;'+query(f),'22023')
 bad('null filter denied','SET ROLE service_role;'+query().replace("'{}'::jsonb",'NULL'),'22023')
 bad('array filter denied','SET ROLE service_role;'+query().replace("'{}'::jsonb","'[]'::jsonb"),'22023')
 # Real PostgreSQL temporal semantics and source partitions, with both organizations.
 states=[('pending',"now()-interval '1day'",'NULL',None),('in_progress',"now()+interval '1day'",'NULL',person),('pending','NULL','NULL',None),('completed',"now()-interval '1day'","now()-interval '1day'",person),('completed',"now()-interval '1day'","now()-interval '12hours'",person),('completed','NULL',"now()-interval '12hours'",None),('cancelled','NULL',"now()-interval '12hours'",None)]
 for n,(state,due,finish,rid) in enumerate(states,100):
  rr=lit(rid)+'::uuid' if rid else 'NULL';snap=f"jsonb_build_object('id','{rid}','nombre','Persona','apellido',null)" if rid else 'NULL'
  good(f"INSERT INTO incident_corrective_actions(id,org_id,incident_id,title,status,responsible_id,responsible_snapshot,version,due_at,due_timezone,finished_at) VALUES('{uid(n)}','{org}','{incident if n<104 else incident2}','Action {n}','{state}',{rr},{snap},1,{due},{'NULL' if due=='NULL' else lit('UTC')},{finish});",db)
 good(f"INSERT INTO incident_corrective_actions(id,org_id,incident_id,title,status,version) VALUES('{uid(999)}','{other}','{uid(99)}','Foreign','pending',1);",db)
 baseline=good("SELECT md5(jsonb_build_object('incidents',(SELECT jsonb_agg(to_jsonb(i) ORDER BY id) FROM incidents i),'actions',(SELECT jsonb_agg(to_jsonb(a) ORDER BY id) FROM incident_corrective_actions a))::text)",db)
 v=read();s=v['summary'];check('global partitions and cancellation exclusion',s['total']==7 and s['open']==3 and s['completed']==3 and s['cancelled']==1 and s['completion_percent']==50 and s['completion_denominator']==6)
 check('deadline buckets',s['open_overdue']==1 and s['open_not_overdue']==1 and s['open_without_due']==1 and s['completed_on_time']==1 and s['completed_late']==1 and s['completed_without_due']==1)
 check('server reference and no hidden coordinate or notes fields',v['time_basis']=='server_statement_time' and v['as_of'].endswith('Z') and all('description' not in r and 'lat' not in r for r in v['items']))
 for f,n,label in [({'status':'completed'},3,'state'),({'incident_id':incident},4,'incident'),({'responsible_id':person},3,'responsible'),({'unassigned_only':True},4,'unassigned'),({'due_scope':'open_overdue'},1,'overdue'),({'due_scope':'open_without_due'},1,'open no due'),({'due_scope':'completed_late'},1,'completed late'),({'incident_id':uid(99)},0,'foreign hidden as missing')]:check(label+' filter',read(f)['summary']['total']==n)
 check('module disabled retains manager history read',v['summary']['total']==7)
 check('sources preserved by every read',baseline==good("SELECT md5(jsonb_build_object('incidents',(SELECT jsonb_agg(to_jsonb(i) ORDER BY id) FROM incidents i),'actions',(SELECT jsonb_agg(to_jsonb(a) ORDER BY id) FROM incident_corrective_actions a))::text)",db))
 good(rollback,db);check('rollback preserves rows',good('SELECT count(*) FROM incident_corrective_actions',db)=='8');good(sql,db);check('reapply reader',read()['summary']['total']==7)
 good(f"INSERT INTO incident_corrective_actions(id,org_id,incident_id,title,status,version) SELECT ('20000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'{org}','{incident}','Page row','pending',1 FROM generate_series(1,205)n;",db)
 one=read();two=read(after=one['next_id']);three=read(after=two['next_id']);check('global summary unchanged by page cursor',one['summary']['total']==two['summary']['total']==three['summary']['total']==212)
 ids=[r['id'] for p in [one,two,three] for r in p['items']];check('all pages exact and no duplicate',len(ids)==212 and len(set(ids))==212 and not three['has_more'] and three['next_id'] is None)
 good(f"INSERT INTO incident_corrective_actions(id,org_id,incident_id,title,status,version) SELECT ('30000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'{org}','{incident}','Limit row','pending',1 FROM generate_series(1,9789)n;",db)
 bad('over10000 rejects complete report','SET ROLE service_role;'+query(),'54000');check('narrow valid filter still available',read({'status':'completed'})['summary']['total']==3)
 good("DELETE FROM incident_corrective_actions WHERE id='30000000-0000-4000-8000-000000009789'",db);check('exact10000 accepted without truncating summary',read()['summary']['total']==10000)
 check('service only reader has safe settings',good("SELECT prosecdef AND proconfig @> ARRAY['search_path=\"\"','TimeZone=UTC','lock_timeout=2s','statement_timeout=15s'] FROM pg_proc WHERE proname='read_incident_action_report'",db)=='t')
 out={'passed':len(checks),'checks':checks};(repo.parents[1]/'outputs/GEOFIELD_INCIDENTS_STAGE5KA_NATIVE_RESULTS.json').write_text(json.dumps(out,indent=2));print(json.dumps({'passed':len(checks)}))
finally:
 if created:good('DROP DATABASE '+db+' WITH (FORCE)','postgres')
