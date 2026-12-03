-- Read-only recovery after a lost response. Never replay activation to recover.
BEGIN READ ONLY;SET LOCAL statement_timeout='15s';SET LOCAL search_path='';
SELECT jsonb_build_object('queried_at',clock_timestamp(),'scheduler',operation_automation_trigger_private.scheduler_state(),
 'jobs',(SELECT jsonb_agg(jsonb_build_object('job_id',jobid::text,'name',jobname,'active',active,'schedule',schedule,'username',username,'database',database,'command_md5',md5(command)) ORDER BY jobid)
  FROM cron.job WHERE jobname IN ('geofield-preview-materialize-v1','geofield-preview-materialize-pilot-stop-v1')),
 'runs',(SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.runid DESC),'[]') FROM (
  SELECT j.jobname,d.runid,d.status,d.start_time,d.end_time,d.return_message,extract(epoch FROM d.end_time-d.start_time) elapsed_seconds
  FROM cron.job_run_details d JOIN cron.job j USING(jobid)
  WHERE j.jobname IN ('geofield-preview-materialize-v1','geofield-preview-materialize-pilot-stop-v1') ORDER BY d.runid DESC LIMIT 50) x),
 'ticks',(SELECT count(*) FROM operation_automation_trigger_private.ticks),
 'global_control_rows',(SELECT count(*) FROM operation_automation_trigger_private.control),
 'admission_rows',(SELECT count(*) FROM operation_automation_trigger_private.organizations),
 'enabled_policies',(SELECT count(*) FROM public.operation_automation_settings WHERE periodic_enabled),
 'delegates',(SELECT count(*) FROM public.operation_automation_settings WHERE delegated_actor_id IS NOT NULL),
 'running_cycles',(SELECT count(*) FROM public.operation_automation_cycles WHERE status='running'));
ROLLBACK;
