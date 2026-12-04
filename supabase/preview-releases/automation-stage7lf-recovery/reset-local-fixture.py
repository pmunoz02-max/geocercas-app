"""LOCAL ONLY: reconstruct the candidate snapshot after a failed test. Never deploy this file."""
from pathlib import Path
import json,subprocess,sys
c='geofield-stage7lf-pilot-local'
assert subprocess.check_output(['docker','inspect','--format','{{.HostConfig.NetworkMode}}',c],text=True).strip()=='none'
v=json.loads((Path(sys.argv[1])/'GEOFIELD_AUTOMATION_STAGE7LF_CANDIDATE_LOCAL_FINAL.json').read_text(encoding='utf-8'))
ctl=v['control'];adm=v['admission'];pid=ctl['pilot_id'];org=adm['org_id']
def lit(x):return "'"+str(x).replace("'","''")+"'"
tables=['public.operation_automation_settings','public.operation_automation_settings_events','public.operation_automation_settings_operations','operation_automation_trigger_private.control','operation_automation_trigger_private.organizations','operation_automation_trigger_private.events','operation_automation_trigger_private.ticks','operation_automation_trigger_private.position']
q='begin;'
q+="do $$begin if exists(select 1 from public.operation_automation_cycles where status='running') then raise exception 'local reset running cycle';end if;end$$;"
q+=''.join('alter table '+t+' disable trigger user;' for t in tables)
q+="delete from public.operation_automation_settings_operations where operation_id::text like '7f1f0000-%';delete from public.operation_automation_settings_events where version>22;"
q+="update public.operation_automation_settings set version=22,periodic_enabled=false,delegated_actor_id=null,delegation_expires_at=null,change_reason='PILOTO 7L-F candidata: retirar delegado',updated_at=(select recorded_at from public.operation_automation_settings_events where version=22);"
q+='delete from operation_automation_trigger_private.position;'
q+='delete from operation_automation_trigger_private.ticks where pilot_id not in('+','.join(lit(t['pilot_id'])+'::uuid' for t in v['ticks'])+');'
q+="delete from operation_automation_trigger_private.events where version>6;"
for table,row in [('control',ctl),('organizations',adm)]:
 q+='update operation_automation_trigger_private.'+table+' set '+','.join(k+'=j.'+k for k in row if k not in ['singleton','org_id','created_at'])+' from json_populate_record(null::operation_automation_trigger_private.'+table+','+lit(json.dumps(row))+'::json) j;'
q+="insert into operation_automation_trigger_private.position(singleton,revision,after_org_id,last_tick_id) select true,2,org_id,id from operation_automation_trigger_private.ticks where pilot_id="+lit(pid)+'::uuid;'
q+=''.join('alter table '+t+' enable trigger user;' for t in tables)
q+="do $$declare j record;begin for j in select jobid from cron.job where jobname in('geofield-preview-recovery-stop-v1','geofield-preview-recovery-lock-v1') loop perform cron.unschedule(j.jobid);end loop;end$$;commit;"
r=subprocess.run(['docker','exec','-i',c,'psql','-X','-qAt','-U','postgres','-d','postgres','-v','ON_ERROR_STOP=1'],input=q,text=True,capture_output=True)
if r.returncode:raise RuntimeError(r.stderr)
print('LOCAL fixture reconstructed from prior candidate snapshot; remote untouched')
