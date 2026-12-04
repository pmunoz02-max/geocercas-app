-- Read-only recovery; do not replay activation after an uncertain response.
BEGIN READ ONLY;SET LOCAL statement_timeout='15s';SET LOCAL search_path='';
SELECT jsonb_build_object('queried_at',clock_timestamp(),'scheduler',operation_automation_trigger_private.scheduler_state(),
 'policy',(SELECT jsonb_build_object('version',version::text,'enabled',periodic_enabled,'emergency_stop',emergency_stop,'delegate',delegated_actor_id,'expires',delegation_expires_at,
  'min_interval',min_cycle_interval_seconds,'max_hour',max_cycles_per_hour,'max_candidates',max_candidates_per_cycle,'max_daily',max_materializations_per_utc_day)
  FROM public.operation_automation_settings WHERE org_id='5500b0ab-fa37-4232-89ae-31d70ccc56a9'),
 'control',(SELECT to_jsonb(c) FROM operation_automation_trigger_private.control c),
 'admission',(SELECT to_jsonb(o) FROM operation_automation_trigger_private.organizations o WHERE org_id='5500b0ab-fa37-4232-89ae-31d70ccc56a9'),
 'jobs',(SELECT jsonb_agg(jsonb_build_object('id',jobid,'name',jobname,'active',active,'command_md5',md5(command)) ORDER BY jobid) FROM cron.job
  WHERE jobname IN ('geofield-preview-materialize-v1','geofield-preview-recovery-stop-v1','geofield-preview-recovery-lock-v1')),
 'ticks',(SELECT coalesce(jsonb_agg(operation_automation_trigger_private.tick_document(t) ORDER BY slot_at),'[]') FROM operation_automation_trigger_private.ticks t),
 'cycles',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',c.id,'status',c.status,'items',(SELECT count(*) FROM public.operation_automation_cycle_items i WHERE i.org_id=c.org_id AND i.cycle_id=c.id))),'[]')
  FROM public.operation_automation_cycles c JOIN operation_automation_trigger_private.ticks t ON t.cycle_id=c.id AND t.org_id=c.org_id),
 'page_turns',(SELECT coalesce(jsonb_agg(jsonb_build_object('cycle_id',p.cycle_id,'examined_rule_ids',p.examined_rule_ids,'revision',p.revision)),'[]')
  FROM public.operation_automation_page_turns p JOIN operation_automation_trigger_private.ticks t ON t.cycle_id=p.cycle_id AND t.org_id=p.org_id),
 'unfinished_runs',(SELECT count(*) FROM cron.job_run_details WHERE end_time IS NULL AND jobid IN
  (SELECT jobid FROM cron.job WHERE jobname IN ('geofield-preview-materialize-v1','geofield-preview-recovery-stop-v1','geofield-preview-recovery-lock-v1'))));
ROLLBACK;
