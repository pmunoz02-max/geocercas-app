from pathlib import Path
import subprocess,json,sys,hashlib
folder=Path(__file__).resolve().parent;out=Path(sys.argv[1])
container='geofield-stage7la-local'
assert subprocess.check_output(['docker','inspect','--format','{{.HostConfig.NetworkMode}}',container],text=True).strip()=='none'
def good(q):
 p=subprocess.run(['docker','exec','-i',container,'psql','-X','-qAt','-U','postgres','-v','ON_ERROR_STOP=1'],input=q,text=True,capture_output=True,timeout=45)
 if p.returncode:raise RuntimeError(p.stderr)
 return p.stdout.strip()
fingerprint="select md5(string_agg(pg_get_functiondef(oid),'' order by oid)) from pg_proc where pronamespace in ('public'::regnamespace,'operation_automation_private'::regnamespace)"
prior=good(fingerprint)
assert good("select to_regclass('public.operation_automation_cycles') is not null and to_regnamespace('operation_automation_trigger_private') is null")=='t'
migration=(folder/'proposed.sql').read_text(encoding='utf-8')
read=(folder/'remote-readonly-checks.sql').read_text(encoding='utf-8').replace('BEGIN READ ONLY;','').replace('ROLLBACK;','')
good(migration.replace('COMMIT;','')+read+'ROLLBACK;')
assert good("select to_regnamespace('operation_automation_trigger_private') is null")=='t'
assert good(fingerprint)==prior
report={'stage':'7L-F-A','passed':4,'failed':0,'network':'none','checks':['compiled with prior actual migration tables','remote read-only verifier compiled and passed locally','transaction rollback removed proposed schema','prior public/private function definitions unchanged'],'postgres':good('show server_version'),'proposed_sha256':hashlib.sha256(migration.encode()).hexdigest(),'remote_applied':False}
(out/'GEOFIELD_AUTOMATION_STAGE7LFA_INTEGRATION.json').write_text(json.dumps(report,indent=2),encoding='utf-8')
print(json.dumps(report))
