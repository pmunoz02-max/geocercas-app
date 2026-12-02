from pathlib import Path
import subprocess,json
repo=Path(__file__).resolve().parents[3]
q="""BEGIN;
SET LOCAL request.jwt.claims='{"role":"service_role"}';
CREATE TEMP TABLE fixture_cycle(id uuid);
DO $$ DECLARE org uuid:='10000000-0000-4000-8000-000000000001'; actor uuid:='20000000-0000-4000-8000-000000000001';
 template uuid; due timestamp; rid uuid; c jsonb; item record; n integer;
BEGIN
 SELECT id INTO template FROM operation_automation_jobs WHERE org_id=org LIMIT 1;
 FOR n IN 1..2 LOOP
  due:=date_trunc('second',clock_timestamp() AT TIME ZONE 'UTC'+interval '2 hours'+n*interval '5 minutes');
  c:=public.write_operation_automation_recurrence(org,actor,gen_random_uuid(),jsonb_build_object('action','create','template_job_id',template,'cadence','daily','iso_weekday',NULL,'time_zone','UTC','local_time',to_char(due,'HH24:MI:SS'),'starts_on',due::date::text,'ends_on',due::date::text,'window_minutes',60,'dst_policy','skip_gap_once_earlier','missed_policy','skip'));
  rid:=(c->'recurrence'->>'id')::uuid;
  PERFORM public.write_operation_automation_recurrence(org,actor,gen_random_uuid(),jsonb_build_object('action','activate','recurrence_id',rid,'expected_version','1'));
 END LOOP;
 c:=public.write_operation_automation_cycle(org,actor,gen_random_uuid(),'{"action":"acquire"}')->'cycle';
 INSERT INTO fixture_cycle VALUES((c->>'id')::uuid);
 FOR item IN SELECT * FROM operation_automation_cycle_items WHERE cycle_id=(c->>'id')::uuid ORDER BY ordinal LOOP
  PERFORM public.write_operation_automation_cycle(org,actor,item.operation_id,jsonb_build_object('action','materialize','cycle_id',c->>'id','expected_version',c->>'version','lease_token',c->>'lease_token'));
 END LOOP;
 PERFORM public.write_operation_automation_cycle(org,actor,gen_random_uuid(),jsonb_build_object('action','complete','cycle_id',c->>'id','expected_version',c->>'version','lease_token',c->>'lease_token'));
END $$;
SELECT jsonb_build_object('detail',public.read_operation_automation_cycle(c.org_id,c.created_by,c.id,NULL),'receipts',(select jsonb_agg(receipt order by recorded_at) from operation_automation_cycle_operations where cycle_id=c.id)) FROM operation_automation_cycles c JOIN fixture_cycle f USING(id);
ROLLBACK;"""
assert subprocess.check_output(['docker','inspect','--format','{{.HostConfig.NetworkMode}}','geofield-stage7la-local'],text=True).strip()=='none'
r=subprocess.run(['docker','exec','-i','geofield-stage7la-local','psql','-X','-qAt','-U','postgres','-v','ON_ERROR_STOP=1'],input=q,text=True,capture_output=True,check=True,timeout=40)
p=repo/'src/test/fixtures/automation-cycles/postgres.json';p.parent.mkdir(parents=True,exist_ok=True)
p.write_text(json.dumps(json.loads(r.stdout),indent=2),encoding='utf-8');print(p)
