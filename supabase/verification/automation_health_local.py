"""Rollback-only tests against the existing network=none synthetic fixture."""
from pathlib import Path
import subprocess, json, sys
repo=Path(__file__).resolve().parents[2]
container='geofield-stage7lf-pilot-local'
assert subprocess.check_output(['docker','inspect','--format','{{.HostConfig.NetworkMode}}',container],text=True).strip()=='none'
migration=(repo/'supabase/migrations/20261204123156_automation_trigger_observability_preview.sql').read_text(encoding='utf-8').replace('COMMIT;','')
org='10000000-0000-4000-8000-000000000001'
owner='20000000-0000-4000-8000-000000000001'
admin='20000000-0000-4000-8000-000000000002'
tracker='20000000-0000-4000-8000-000000000003'
claims="SET LOCAL request.jwt.claims='{\"role\":\"service_role\"}';"
checks=[]
def call(actor=owner,organization=org):
 return f"select public.read_operation_automation_health('{organization}','{actor}');"
def run(name,query,code=None,validate=None):
 p=subprocess.run(['docker','exec','-i',container,'psql','-X','-qAt','-U','supabase_admin','-d','postgres','-v','ON_ERROR_STOP=1','-v','VERBOSITY=verbose'],input='SET ROLE postgres;'+migration+'\nRESET ROLE;'+query+'\nROLLBACK;',text=True,capture_output=True)
 ok=code in p.stderr if code else p.returncode==0
 if ok and validate:ok=validate(json.loads(p.stdout.strip().splitlines()[-1]))
 checks.append({'name':name,'passed':bool(ok)})
 if not ok:raise AssertionError(name+' '+p.stdout+' '+p.stderr)
run('owner reads closed state with no false stale alarm',claims+call(),validate=lambda x:not x['state']['scheduler_active'] and 'activity_overdue' not in x['signals'] and not x['continuous_monitoring'])
run('current admin allowed',claims+call(admin))
run('missing server claims denied',call(),code='42501')
run('tracker denied',claims+call(tracker),code='42501')
run('foreign org denied',claims+call(organization='10000000-0000-4000-8000-000000000099'),code='42501')
run('revoked member denied',f"update public.memberships set revoked_at=now() where user_id='{owner}';"+claims+call(),code='42501')
for role in ['anon','authenticated']:
 run(role+' cannot invoke RPC',f'SET LOCAL ROLE {role};'+claims+call(),code='42501')
run('service role may call only through scoped gate','SET LOCAL ROLE service_role;'+claims+call())
run('bounded sanitized response',claims+call(),validate=lambda x:len(x['runs'])<=50 and x['tick_reconciliation_limit']==50 and not any(k in json.dumps(x) for k in ['return_message','lease_token','SELECT operation_automation','command']))
run('receipts reconcile synthetic fixture',claims+call(),validate=lambda x:x['receipt_discrepancies']==0 and x['ticks_inspected']>0)
run('function declared stable', "select jsonb_build_object('ok',provolatile='s') from pg_proc where oid='public.read_operation_automation_health(uuid,uuid)'::regprocedure;",validate=lambda x:x['ok'])
fixture="""insert into cron.job_run_details(runid,jobid,database,username,command,status,start_time,end_time)
 select (select coalesce(max(runid),0)+1 from cron.job_run_details),jobid,'postgres','postgres','PRIVATE RAW MESSAGE','failed',now()-interval '1 minute',now()
 from cron.job where jobname='geofield-preview-materialize-v1';"""
run('infrastructure failure visible without domain tick',fixture+claims+call(),validate=lambda x:'infrastructure_failure_in_window' in x['signals'] and 'PRIVATE RAW MESSAGE' not in json.dumps(x))
run('unrelated infrastructure excluded',"insert into cron.job_run_details(runid,jobid,database,username,command,status,start_time,end_time) values((select coalesce(max(runid),0)+1 from cron.job_run_details),999999,'postgres','postgres','UNRELATED','failed',now(),now());"+claims+call(),validate=lambda x:'UNRELATED' not in json.dumps(x))
run('repeat reads do not alter ticks events or cycles',claims+"""
create temporary table baseline as select
 (select count(*) from operation_automation_trigger_private.ticks) as ticks,
 (select count(*) from operation_automation_trigger_private.events) as events,
 (select count(*) from public.operation_automation_cycles) as cycles;
"""+call()+call()+"""select jsonb_build_object('ok',
 ticks=(select count(*) from operation_automation_trigger_private.ticks)
 and events=(select count(*) from operation_automation_trigger_private.events)
 and cycles=(select count(*) from public.operation_automation_cycles)) from baseline;""",validate=lambda x:x['ok'])
run('private table grants remain closed',"select jsonb_build_object('ok',not has_table_privilege('service_role','operation_automation_trigger_private.ticks','SELECT') and not has_function_privilege('authenticated','public.read_operation_automation_health(uuid,uuid)','EXECUTE'));",validate=lambda x:x['ok'])
out=Path(sys.argv[1]);out.write_text(json.dumps({'checks':checks,'remote_applied':False},indent=2),encoding='utf-8')
print(json.dumps({'passed':len(checks),'output':str(out)}))
