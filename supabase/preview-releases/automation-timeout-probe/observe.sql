BEGIN READ ONLY;SET LOCAL statement_timeout='15s';SET LOCAL search_path='';
SELECT jsonb_build_object('queried_at',clock_timestamp(),
 'window',(SELECT jsonb_build_object('opened_at',opened_at,'target_slot',target_slot,'deadline',deadline) FROM operation_automation_trigger_private.timeout_probe_config WHERE singleton),
 'marker_rows',(SELECT count(*) FROM operation_automation_trigger_private.timeout_probe_marker),
 'jobs',(SELECT jsonb_agg(jsonb_build_object('id',j.jobid,'name',j.jobname,'active',j.active) ORDER BY j.jobid) FROM cron.job j JOIN operation_automation_trigger_private.timeout_probe_config c ON j.jobid IN(c.probe_job_id,c.stop_job_id)),
 'probe_runs',(SELECT coalesce(jsonb_agg(jsonb_build_object('run_id',r.runid,'status',r.status,'started_at',r.start_time,'finished_at',r.end_time,
 'statement_timeout',coalesce(r.return_message LIKE '%canceling statement due to statement timeout%',false),'elapsed_ms',extract(epoch FROM r.end_time-r.start_time)*1000) ORDER BY r.runid),'[]') FROM cron.job_run_details r JOIN operation_automation_trigger_private.timeout_probe_config c ON r.jobid=c.probe_job_id AND r.start_time>=c.opened_at),
 'business_scheduler',operation_automation_trigger_private.scheduler_state(),
 'business_ticks',(SELECT count(*) FROM operation_automation_trigger_private.ticks),
 'running_cycles',(SELECT count(*) FROM public.operation_automation_cycles WHERE status='running')) AS observation;
ROLLBACK;
