from pathlib import Path
import subprocess,json,sys,importlib.util,tempfile,copy,zipfile
repo=Path(__file__).resolve().parents[2];container='geofield-stage7lf-pilot-local'
assert subprocess.check_output(['docker','inspect','--format','{{.HostConfig.NetworkMode}}',container],text=True).strip()=='none'
module_path=repo/'scripts/automation-cron-archive.py'
spec=importlib.util.spec_from_file_location('cron_archive',module_path)
m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
def sql(query):
    r=subprocess.run(['docker','exec','-i',container,'psql','-X','-qAt','-U','supabase_admin','-d','postgres','-v','ON_ERROR_STOP=1'],input=query,text=True,encoding='utf-8',capture_output=True,timeout=30)
    if r.returncode:raise RuntimeError(r.stderr)
    return r.stdout.strip()
query=(repo/'supabase/verification/automation_cron_retention_export_readonly.sql').read_text()
query=query[query.index('WITH parameters'):query.index('\nROLLBACK;')]
setup="""INSERT INTO cron.job_run_details(runid,jobid,database,username,command,status,return_message,start_time,end_time)
SELECT 100000+g,j.jobid,j.database,j.username,j.command,'failed','Synthetic only: apostrophe '' and Unicode é',
transaction_timestamp()-interval '92 days',transaction_timestamp()-interval '91 days'
FROM cron.job j CROSS JOIN generate_series(1,2)g WHERE jobname='geofield-preview-materialize-v1';"""
v=json.loads(sql('BEGIN;SET LOCAL timezone=\'UTC\';'+setup+query+'ROLLBACK;').splitlines()[-1])
checks=[]
def check(name,ok):
    checks.append(dict(name=name,passed=bool(ok)))
    if not ok:raise AssertionError(name)
check('synthetic aged export accepted',m.validate(v)==v and len(v['rows'])==2)
empty=copy.deepcopy(v);empty['rows']=[];empty['has_more']=False
check('empty batch valid but not recovery evidence',m.validate(empty)['rows']==[])
for name,mut in [
 ('foreign project',lambda x:x.update(project='other')),
 ('changed job identity',lambda x:x.update(job_fingerprint='0'*64)),
 ('changed row data',lambda x:x['rows'][0].update(row_json_text='{}')),
 ('purge authorization injected',lambda x:x.update(purge_authorized=True)),
 ('wrong cutoff',lambda x:x.update(cutoff=x['as_of'])),
 ('duplicate run',lambda x:x['rows'].append(copy.deepcopy(x['rows'][0]))),
 ('altered protected set',lambda x:x['protected_run_ids'].pop()),
 ('reversed order',lambda x:x['rows'].reverse()),
 ('invalid batch size',lambda x:x.update(batch_limit=101)),
 ('unsupported more flag',lambda x:x.update(has_more='yes'))]:
    changed=copy.deepcopy(v);mut(changed)
    try:m.validate(changed);ok=False
    except (ValueError,KeyError,TypeError):ok=True
    check(name+' rejected',ok)
with tempfile.TemporaryDirectory() as temp:
    folder=Path(temp);source=folder/'export.json';source.write_text(json.dumps(v),encoding='utf-8')
    receipt=m.create(source,folder/'rows.zip',folder/'receipt.json')
    check('receipt binds exact row ids and hashes',receipt['run_ids']==[r['run_id'] for r in v['rows']] and receipt['row_fingerprints']==[r['row_fingerprint'] for r in v['rows']])
    check('receipt is not a purge or recovery approval',not receipt['purge_authorized'] and not receipt['database_recovery_verified'])
    with zipfile.ZipFile(folder/'rows.zip') as z:restored=json.loads(z.read('cron-export.json'))
    m.validate(restored)
    # Recover archived synthetic rows into a temporary table with the actual cron row type.
    statements=['BEGIN;SET LOCAL timezone=\'UTC\';CREATE TEMP TABLE restored_cron (LIKE cron.job_run_details);']
    for r in restored['rows']:
        quoted="'"+r['row_json_text'].replace("'","''")+"'"
        statements.append('INSERT INTO restored_cron SELECT (json_populate_record(NULL::cron.job_run_details,'+quoted+'::json)).*;')
    statements.append("SELECT jsonb_agg(encode(sha256(convert_to(to_jsonb(r)::text,'UTF8')),'hex') ORDER BY end_time,runid) FROM restored_cron r;ROLLBACK;")
    recovered=json.loads(sql(''.join(statements)).splitlines()[-1])
    check('temporary database recovery matches every complete row hash',recovered==receipt['row_fingerprints'])
    try:m.create(source,folder/'rows.zip',folder/'receipt.json');ok=False
    except FileExistsError:ok=True
    check('existing archive and receipt cannot be overwritten',ok)
    original=source.read_bytes()
    check('source export preserved',json.loads(original)==v)
check('synthetic source inserts rolled back',sql('select count(*) from cron.job_run_details where runid in(100001,100002)')=='0')
Path(sys.argv[1]).write_text(json.dumps({'checks':checks,'synthetic_rows_recovered':2,'remote_recovery':False,'purge_performed':False},indent=2))
print(json.dumps({'passed':len(checks),'synthetic_rows_recovered':2}))
