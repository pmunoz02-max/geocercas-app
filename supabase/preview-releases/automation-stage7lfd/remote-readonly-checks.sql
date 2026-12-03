-- Run only after exact installation is authorized/applied in Preview. No activation.
BEGIN READ ONLY; SET LOCAL statement_timeout='15s'; SET LOCAL search_path='';
DO $$ DECLARE j record;r text;BEGIN
 IF current_database()<>'postgres' OR session_user<>'postgres' OR current_user<>'postgres'
 THEN RAISE EXCEPTION 'scheduler_check_identity' USING ERRCODE='42501'; END IF;
 IF operation_automation_trigger_private.scheduler_state()<>'{"installed":true,"active":false,"verified":true}'::jsonb
 THEN RAISE EXCEPTION 'scheduler_inactive_metadata_required' USING ERRCODE='55000'; END IF;
 SELECT * INTO STRICT j FROM cron.job WHERE jobname='geofield-preview-materialize-v1';
 IF EXISTS(SELECT 1 FROM cron.job_run_details WHERE jobid=j.jobid)
 OR EXISTS(SELECT 1 FROM operation_automation_trigger_private.control WHERE enabled)
 OR EXISTS(SELECT 1 FROM operation_automation_trigger_private.organizations WHERE admitted)
 OR EXISTS(SELECT 1 FROM public.operation_automation_settings WHERE periodic_enabled)
 OR EXISTS(SELECT 1 FROM public.operation_automation_cycles WHERE status='running')
 THEN RAISE EXCEPTION 'scheduler_unexpected_activity' USING ERRCODE='55000'; END IF;
 FOREACH r IN ARRAY ARRAY['anon','authenticated','service_role'] LOOP
  IF has_schema_privilege(r,'operation_automation_trigger_private','USAGE')
  OR has_function_privilege(r,'operation_automation_trigger_private.scheduler_state()','EXECUTE')
  OR has_function_privilege(r,'operation_automation_trigger_private.run_tick()','EXECUTE')
  OR has_function_privilege(r,'cron.schedule_in_database(text,text,text,text,text,boolean)','EXECUTE')
  OR has_table_privilege(r,'cron.job','INSERT,UPDATE,DELETE,TRUNCATE')
  THEN RAISE EXCEPTION 'scheduler_api_access_changed' USING ERRCODE='55000'; END IF;
 END LOOP;
 IF md5(replace(pg_get_functiondef('operation_automation_trigger_private.run_tick()'::regprocedure),chr(13)||chr(10),chr(10)))<>'718250f1a53f95de6b176a1f495d10e6'
 OR md5(replace(pg_get_functiondef('operation_automation_trigger_private.scheduler_state()'::regprocedure),chr(13)||chr(10),chr(10)))<>'48619eb481b5a0e6131188091f4c9b6d'
 THEN RAISE EXCEPTION 'scheduler_definition_mismatch' USING ERRCODE='55000'; END IF;
END $$;
SELECT jsonb_build_object('scheduler',operation_automation_trigger_private.scheduler_state(),
 'job_id',(SELECT jobid::text FROM cron.job WHERE jobname='geofield-preview-materialize-v1'),
 'cron_runs',(SELECT count(*) FROM cron.job_run_details WHERE jobid=(SELECT jobid FROM cron.job WHERE jobname='geofield-preview-materialize-v1')),
 'ticks',(SELECT count(*) FROM operation_automation_trigger_private.ticks),
 'runtime_identity_verified_in_preview',false,'runtime_timeouts_verified_in_preview',false,
 'note','Metadata only. Runtime proof requires a separately authorized scheduler pilot.');
ROLLBACK;
