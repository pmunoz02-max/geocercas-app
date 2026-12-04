"""Private local cron export validation and archive receipt. Never deletes source rows."""
import argparse, hashlib, importlib.util, json, re, zipfile
from datetime import datetime, timedelta, timezone
from pathlib import Path

EXPECTED="SET statement_timeout='15s'; SET lock_timeout='2s'; SET geofield.project_ref='mujwsfhkocsuuahlrssn'; SELECT operation_automation_trigger_private.run_tick();"
HOLDS={'6420','6443','6450','6460','6475','6478','6491'}
def sha(data):return hashlib.sha256(data).hexdigest()
def timestamp(value):
    t=datetime.fromisoformat(value.replace('Z','+00:00'))
    if t.utcoffset()!=timedelta(0):raise ValueError('utc_required')
    return t
def validate(v):
    if v.get('protocol')!='geofield-cron-retention-export-1' or v.get('project')!='mujwsfhkocsuuahlrssn' or v.get('purge_authorized') is not False or v.get('policy_applied') is not False or v.get('job_verified_inactive') is not True or v.get('proposed_days')!=90 or v.get('batch_limit')!=100:
        raise ValueError('export_scope')
    if not isinstance(v.get('has_more'),bool) or set(v.get('protected_run_ids',[]))!=HOLDS:
        raise ValueError('holds_or_page')
    at=timestamp(v['as_of']);cut=timestamp(v['cutoff'])
    if at-cut!=timedelta(days=90):raise ValueError('cutoff')
    raw=v['job_row_text'];job=json.loads(raw)
    if sha(raw.encode())!=v['job_fingerprint'] or job.get('jobname')!='geofield-preview-materialize-v1' or job.get('active') is not False or job.get('database')!='postgres' or job.get('username')!='postgres' or job.get('schedule')!='* * * * *' or job.get('command')!=EXPECTED or job.get('nodename')!='localhost':
        raise ValueError('job_identity')
    rows=v['rows']
    if not isinstance(rows,list) or len(rows)>100 or v['has_more'] and len(rows)!=100:raise ValueError('page_size')
    seen=set();previous=None
    for entry in rows:
        rid=entry['run_id'];text=entry['row_json_text'];row=json.loads(text)
        if not isinstance(rid,str) or not re.fullmatch('[1-9][0-9]{0,18}',rid) or rid in seen or rid in HOLDS or sha(text.encode())!=entry['row_fingerprint']:
            raise ValueError('row_identity_or_hash')
        seen.add(rid)
        if str(row['runid'])!=rid or str(row['jobid'])!=str(job['jobid']) or entry['job_id']!=str(job['jobid']) or row['command']!=job['command'] or row['database']!=job['database'] or row['username']!=job['username'] or row['status'] not in ('succeeded','failed') or entry['status']!=row['status']:
            raise ValueError('row_scope')
        start=timestamp(row['start_time']);end=timestamp(row['end_time'])
        if start>end or end>=cut or timestamp(entry['started_at'])!=start or timestamp(entry['finished_at'])!=end:
            raise ValueError('row_time')
        order=(end,int(rid))
        if previous is not None and order<=previous:raise ValueError('row_order')
        previous=order
    return v

def archive_module():
    p=Path(__file__).with_name('automation-evidence-archive.py')
    s=importlib.util.spec_from_file_location('evidence_archive',p)
    m=importlib.util.module_from_spec(s);s.loader.exec_module(m);return m

def create(source,output,receipt):
    source=Path(source).resolve();output=Path(output).resolve();receipt=Path(receipt).resolve()
    raw=source.read_bytes()
    if len(raw)>8*1024*1024:raise ValueError('export_size')
    v=validate(json.loads(raw));module=archive_module()
    if receipt.exists() or output.exists():raise FileExistsError('existing_output')
    if len({source,output,receipt})!=3:raise ValueError('path_collision')
    # Spec stays beside the archive; never overwrites an existing artifact.
    spec=output.with_suffix(output.suffix+'.spec.json')
    if spec in (source,output,receipt):raise ValueError('path_collision')
    definition={'project':v['project'],'environment':'preview','snapshot_at':v['as_of'],
      'scope':'Private bounded cron row export; not a full database backup or purge approval',
      'files':[{'name':'cron-export.json','source':str(source),'sha256':sha(raw)}]}
    with spec.open('x',encoding='utf-8') as f:json.dump(definition,f,indent=2)
    result=module.pack(spec,output)
    module.verify(output,result['sha256'])
    with zipfile.ZipFile(output) as z:validate(json.loads(z.read('cron-export.json')))
    record={'protocol':'geofield-cron-archive-receipt-1','project':v['project'],
      'recorded_at':datetime.now(timezone.utc).isoformat(),'snapshot_at':v['as_of'],'cutoff':v['cutoff'],
      'archive_file':output.name,'archive_sha256':result['sha256'],'export_sha256':sha(raw),
      'job_fingerprint':v['job_fingerprint'],'run_ids':[r['run_id'] for r in v['rows']],
      'row_fingerprints':[r['row_fingerprint'] for r in v['rows']],
      'archive_readback_verified':True,'empty_batch':not v['rows'],
      'database_recovery_verified':False,'purge_authorized':False,
      'database_role_at_export':v['database_role']}
    with receipt.open('x',encoding='utf-8') as f:json.dump(record,f,indent=2)
    return record

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('source');p.add_argument('output');p.add_argument('receipt')
    a=p.parse_args();r=create(a.source,a.output,a.receipt)
    print(json.dumps({'archive_sha256':r['archive_sha256'],'rows':len(r['run_ids']),'readback_verified':True,'purge_authorized':False}))
