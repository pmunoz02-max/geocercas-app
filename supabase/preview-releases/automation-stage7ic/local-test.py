# Reuse the 7I-B suite, preserving its fixtures and adding read-only regression checks.
from pathlib import Path
import sys
base=Path(__file__).resolve().parents[1]/'automation-stage7ib/local-test.py'
source=base.read_text(encoding='utf-8').replace("container='geofield-stage7ib-local'","container='geofield-stage7ic-local'")
marker="checks=[{'name':'rollback and reapply preserve 7I-A tables','passed':True}]"
source=source.replace(marker,"""
assert '25006' in sql(prefix.replace('begin;','begin read only;')+f"select public.read_operation_automation_schedule('{org}','{owner}','schedules',null,null);rollback;").stderr
good((repo/'supabase/preview-releases/automation-stage7ic/read-fix.sql').read_text(encoding='utf-8'))
"""+marker)
marker="fixtures=repo/'src/test/fixtures/automation-schedules';fixtures.mkdir(parents=True,exist_ok=True)"
source=source.replace(marker,"""
for mode,target_id in [('schedules',None),('schedule',sid),('operation',operation)]:
 result=sql(read(mode,target_id).replace('begin;','begin read only;'))
 assert result.returncode==0,result.stderr
 checks.append({'name':'PostgREST read-only '+mode,'passed':True})
assert '42501' in sql(read(actor=tracker).replace('begin;','begin read only;')).stderr
checks.append({'name':'PostgREST read-only tracker denied','passed':True})
fixtures=out/'fixtures';fixtures.mkdir(parents=True,exist_ok=True)
""")
source=source.replace('GEOFIELD_AUTOMATION_STAGE7IB_SQL_TESTS.json','GEOFIELD_AUTOMATION_STAGE7IC_SQL_TESTS.json')
exec(compile(source,str(base),'exec'),{'__file__':str(base),'__name__':'__main__'})
