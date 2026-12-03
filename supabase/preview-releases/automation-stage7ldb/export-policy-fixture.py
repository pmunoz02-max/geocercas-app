from pathlib import Path
import sys,json,uuid
folder=Path(__file__).resolve().parent;base=folder.parent/'automation-stage7ja/local-test.py'
ns={'__file__':str(base),'__name__':'bootstrap'}
exec(compile(base.read_text(encoding='utf-8').split('checks=[')[0].replace('geofield-stage7ja-local','geofield-stage7la-local'),str(base),'exec'),ns)
good,org,owner,job,prefix,repo=[ns[k] for k in ['good','org','owner','job','prefix','repo']]
for name in ['20261201144105_automation_stage7ib_preview.sql','20261201164139_automation_stage7jb_preview.sql','20261201171027_automation_stage7jea_preview.sql','20261201175152_automation_stage7jfa_preview.sql','20261201191409_automation_stage7ka_preview.sql','20261202165704_automation_stage7la_preview.sql','20261202171533_automation_stage7lb_preview.sql','20261203023502_automation_stage7lda_preview.sql','20261203030152_automation_stage7ldb_preview.sql']:
 good((repo/'supabase/migrations'/name).read_text(encoding='utf-8'))
q='''BEGIN;SET LOCAL request.jwt.claims='{"role":"service_role"}';
CREATE TEMP TABLE settings_receipts(v jsonb);CREATE TEMP TABLE cycle_receipts(v jsonb);CREATE TEMP TABLE cycle_ids(id uuid);
DO $$DECLARE org uuid:='ORG';actor uuid:='ACTOR';job uuid:='JOB';r jsonb;c jsonb;rid uuid;d timestamp;child uuid;BEGIN
 INSERT INTO settings_receipts VALUES(public.write_operation_automation_settings(org,actor,gen_random_uuid(),'{"action":"initialize","reason":"Local fixture"}'));
 INSERT INTO settings_receipts VALUES(public.write_operation_automation_settings(org,actor,gen_random_uuid(),jsonb_build_object('action','configure','reason','Local fixture delegate','expected_version','1','delegated_actor_id',actor,'delegation_expires_at',to_char((clock_timestamp()+interval '1 hour') at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'min_cycle_interval_seconds',300,'max_cycles_per_hour',1,'max_candidates_per_cycle',1,'max_materializations_per_utc_day',1)));
 INSERT INTO settings_receipts VALUES(public.write_operation_automation_settings(org,actor,gen_random_uuid(),'{"action":"enable","reason":"Local fixture enable","expected_version":"2"}'));
 d:=date_trunc('second',clock_timestamp() at time zone 'UTC'+interval '2 hours');
 r:=public.write_operation_automation_recurrence(org,actor,gen_random_uuid(),jsonb_build_object('action','create','template_job_id',job,'cadence','daily','iso_weekday',null,'time_zone','UTC','local_time',to_char(d,'HH24:MI:SS'),'starts_on',d::date::text,'ends_on',d::date::text,'window_minutes',60,'dst_policy','skip_gap_once_earlier','missed_policy','skip'));
 rid:=(r->'recurrence'->>'id')::uuid;
 PERFORM public.write_operation_automation_recurrence(org,actor,gen_random_uuid(),jsonb_build_object('action','activate','recurrence_id',rid,'expected_version','1'));
 r:=public.write_operation_automation_delegated_cycle(org,actor,gen_random_uuid(),3,'{"action":"acquire"}');INSERT INTO cycle_receipts VALUES(r);c:=r->'receipt'->'cycle';INSERT INTO cycle_ids VALUES((c->>'id')::uuid);
 SELECT operation_id INTO child FROM operation_automation_cycle_items WHERE cycle_id=(c->>'id')::uuid;
 INSERT INTO cycle_receipts VALUES(public.write_operation_automation_delegated_cycle(org,actor,child,3,jsonb_build_object('action','materialize','cycle_id',c->'id','expected_version',c->'version','lease_token',c->'lease_token')));
 INSERT INTO cycle_receipts VALUES(public.write_operation_automation_delegated_cycle(org,actor,gen_random_uuid(),3,jsonb_build_object('action','complete','cycle_id',c->'id','expected_version',c->'version','lease_token',c->'lease_token')));
END $$;
SELECT jsonb_build_object('settings_receipts',(select jsonb_agg(v) from settings_receipts),'settings_detail',public.read_operation_automation_settings('ORG','ACTOR',null),'cycle_receipts',(select jsonb_agg(v) from cycle_receipts),'cycle_detail',public.read_operation_automation_delegated_cycle('ORG','ACTOR',(select id from cycle_ids),null));
ROLLBACK;'''.replace('ORG',org).replace('ACTOR',owner).replace('JOB',job)
fixture=json.loads(good(q));p=repo/'src/test/fixtures/automation-policy/postgres.json';p.parent.mkdir(parents=True,exist_ok=True);p.write_text(json.dumps(fixture,indent=2),encoding='utf-8');print(p)
