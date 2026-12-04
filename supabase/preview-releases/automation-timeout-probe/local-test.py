from pathlib import Path
import subprocess,json,time,sys
folder=Path(__file__).resolve().parent;container='geofield-stage7lf-pilot-local'
assert subprocess.check_output(['docker','inspect','--format','{{.HostConfig.NetworkMode}}',container],text=True).strip()=='none'
def sql(q):
    return subprocess.run(['docker','exec','-i',container,'psql','-X','-qAt','-U','postgres','-d','postgres','-v','ON_ERROR_STOP=1'],input=q,text=True,encoding='utf-8',capture_output=True,timeout=35)
def good(q):
    r=sql(q)
    if r.returncode:raise RuntimeError(r.stderr)
    return r.stdout.strip()
checks=[]
def check(name,ok):
    checks.append(dict(name=name,passed=bool(ok)))
    if not ok:raise AssertionError(name)
baseline_query="""select jsonb_build_object(
 'ticks',(select count(*) from operation_automation_trigger_private.ticks),
 'cycles',(select count(*) from operation_automation_cycles),
 'settings',(select md5(coalesce(string_agg(to_jsonb(s)::text,'' order by org_id),'')) from operation_automation_settings s),
 'control',(select md5(coalesce(string_agg(to_jsonb(c)::text,''),'')) from operation_automation_trigger_private.control c),
 'main',(select to_jsonb(j) from cron.job j where jobname='geofield-preview-materialize-v1'))"""
baseline=good(baseline_query);started=False
try:
    good((folder/'start.sql').read_text());started=True
    check('both test jobs installed active without business activation',good("select count(*)=2 and bool_and(active) from cron.job where jobname in('geofield-preview-timeout-probe-v1','geofield-preview-timeout-stop-v1')")=='t')
    check('business baseline unchanged after install',good(baseline_query)==baseline)
    check('both probe tables have RLS',good("select count(*)=2 and bool_and(relrowsecurity) from pg_class where relnamespace='operation_automation_trigger_private'::regnamespace and relname in('timeout_probe_config','timeout_probe_marker') and relkind='r'")=='t')
    for role in ['anon','authenticated','service_role']:
        check(role+' has no private schema or table access',good(f"select not has_schema_privilege('{role}','operation_automation_trigger_private','USAGE') and not has_table_privilege('{role}','operation_automation_trigger_private.timeout_probe_marker','SELECT')")=='t')
    check('replay start rejected instead of duplicate activation',sql((folder/'start.sql').read_text()).returncode!=0)
    limit=time.monotonic()+100;observation=None
    while time.monotonic()<limit:
        observation=json.loads(good((folder/'observe.sql').read_text()))
        if observation['probe_runs'] and all(not j['active'] for j in observation['jobs']):break
        print(json.dumps({'waiting_local_probe':True,'runs':len(observation['probe_runs'])}),flush=True)
        time.sleep(10)
    runs=observation['probe_runs']
    check('one actual pg_cron attempt',len(runs)==1)
    check('statement timeout observed as infrastructure failure',runs[0]['status']=='failed' and runs[0]['statement_timeout'])
    check('actual timeout elapsed near fifteen seconds',14000<=float(runs[0]['elapsed_ms'])<=25000)
    check('transactional marker rolled back',observation['marker_rows']==0)
    check('automatic stop disables both test jobs',len(observation['jobs'])==2 and all(not j['active'] for j in observation['jobs']))
    check('business data and scheduler unchanged',good(baseline_query)==baseline)
    good((folder/'stop.sql').read_text());good((folder/'stop.sql').read_text())
    check('recovery stop idempotent',True)
    out={'checks':checks,'observation':observation,'environment':'local isolated pg_cron','remote_applied':False}
    Path(sys.argv[1]).write_text(json.dumps(out,indent=2),encoding='utf-8')
    print(json.dumps({'passed':len(checks),'marker_rows':observation['marker_rows'],'elapsed_ms':runs[0]['elapsed_ms']}),flush=True)
finally:
    if started:good((folder/'stop.sql').read_text())
