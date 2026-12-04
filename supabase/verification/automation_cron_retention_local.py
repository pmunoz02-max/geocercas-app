"""Tests only synthetic rows in rollback transactions in an isolated local fixture."""
from pathlib import Path
import subprocess,json,sys
root=Path(__file__).resolve().parents[2]
container='geofield-stage7lf-pilot-local'
assert subprocess.check_output(['docker','inspect','--format','{{.HostConfig.NetworkMode}}',container],text=True).strip()=='none'
query=(root/'supabase/verification/automation_cron_retention_candidates_readonly.sql').read_text()
query=query[query.index('WITH parameters'):query.index('\nROLLBACK;')]
checks=[]
def run(name,setup,validate):
    # Freeze fixture creation and candidate cutoff to one transaction instant.
    statement=('BEGIN;SET LOCAL timezone=\'UTC\';'+setup+'\n'+query+'\nROLLBACK;').replace('statement_timestamp()','transaction_timestamp()')
    r=subprocess.run(['docker','exec','-i',container,'psql','-X','-qAt','-U','supabase_admin','-d','postgres','-v','ON_ERROR_STOP=1'],input=statement,text=True,capture_output=True,timeout=30)
    if r.returncode:raise RuntimeError(r.stderr)
    result=json.loads(r.stdout.strip().splitlines()[-1])
    ok=bool(validate(result));checks.append(dict(name=name,passed=ok))
    if not ok:raise AssertionError(name+' '+json.dumps(result))
    return result
def rows(extra='',count=1,days=91,offset=100000):
    return f"""INSERT INTO cron.job_run_details(runid,jobid,database,username,command,status,start_time,end_time)
 SELECT {offset}+g,j.jobid,j.database,j.username,j.command,'succeeded',
 statement_timestamp()-interval '{days} days'-interval '1 minute',statement_timestamp()-interval '{days} days'
 FROM cron.job j CROSS JOIN generate_series(1,{count})g WHERE j.jobname='geofield-preview-materialize-v1';{extra}"""
run('live fixture has no old candidates','',lambda x:x['candidates']==[] and not x['policy_applied'])
run('old completed synthetic row selected',rows(),lambda x:len(x['candidates'])==1 and len(x['candidates'][0]['row_fingerprint'])==64)
run('boundary exactly ninety days excluded',rows(days=90),lambda x:x['candidates']==[])
run('recent rows excluded',rows(days=89),lambda x:x['candidates']==[])
run('failed finished row eligible',rows("UPDATE cron.job_run_details SET status='failed' WHERE runid=100001;"),lambda x:len(x['candidates'])==1)
run('unfinished row excluded',rows("UPDATE cron.job_run_details SET end_time=NULL,status='running' WHERE runid=100001;"),lambda x:x['candidates']==[])
run('other identity excluded',rows("UPDATE cron.job_run_details SET command='select 42' WHERE runid=100001;"),lambda x:x['candidates']==[])
run('other user excluded',rows("UPDATE cron.job_run_details SET username='other' WHERE runid=100001;"),lambda x:x['candidates']==[])
run('unknown terminal status excluded',rows("UPDATE cron.job_run_details SET status='unknown' WHERE runid=100001;"),lambda x:x['candidates']==[])
run('reversed timestamps excluded',rows("UPDATE cron.job_run_details SET start_time=end_time+interval '1 minute' WHERE runid=100001;"),lambda x:x['candidates']==[])
run('bound and deterministic order',rows(count=105),lambda x:len(x['candidates'])==100 and x['has_more'] and x['candidates'][0]['run_id']=='100001' and x['candidates'][-1]['run_id']=='100100')
run('all seven pilot IDs remain protected',"""INSERT INTO cron.job_run_details(runid,jobid,database,username,command,status,start_time,end_time)
 SELECT g,j.jobid,j.database,j.username,j.command,'succeeded',statement_timestamp()-interval '100 days',statement_timestamp()-interval '99 days'
 FROM cron.job j CROSS JOIN unnest(ARRAY[6420,6443,6450,6460,6475,6478,6491])g WHERE jobname='geofield-preview-materialize-v1'
 ON CONFLICT(runid) DO UPDATE SET jobid=excluded.jobid,database=excluded.database,username=excluded.username,command=excluded.command,status=excluded.status,start_time=excluded.start_time,end_time=excluded.end_time;""",lambda x:x['protected_rows_present']==7 and not any(c['run_id'] in x['protected_run_ids'] for c in x['candidates']))
run('invalid current job identity blocks selection',rows("UPDATE cron.job SET command='select 42' WHERE jobname='geofield-preview-materialize-v1';"),lambda x:not x['job_verified_inactive'] and x['candidates']==[])
run('unrelated job excluded',rows("UPDATE cron.job_run_details SET jobid=999999 WHERE runid=100001;"),lambda x:x['candidates']==[])
run('nonfinite time excluded',rows("UPDATE cron.job_run_details SET start_time='-infinity' WHERE runid=100001;"),lambda x:x['candidates']==[])
hash_fixture=rows().replace('statement_timestamp()',"'2026-12-04T00:00:00Z'::timestamptz")
first=run('raw command not exposed',hash_fixture,lambda x:len(x['candidates'][0]['row_fingerprint'])==64 and 'command' not in x['candidates'][0])
second=run('changed row fingerprint',hash_fixture+"UPDATE cron.job_run_details SET return_message='changed' WHERE runid=100001;",lambda x:len(x['candidates'])==1)
checks.append(dict(name='full row hash detects changed internal message',passed=first['candidates'][0]['row_fingerprint']!=second['candidates'][0]['row_fingerprint']))
assert checks[-1]['passed']
Path(sys.argv[1]).write_text(json.dumps({'checks':checks,'remote_mutations':False},indent=2))
print(json.dumps({'passed':len(checks)}))
