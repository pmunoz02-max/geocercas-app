BEGIN READ ONLY;
SET LOCAL statement_timeout='15s';
SELECT jsonb_build_object(
 'queried_at',clock_timestamp(),
 'scheduler',operation_automation_trigger_private.scheduler_state(),
 'tables',(SELECT jsonb_agg(jsonb_build_object('schema',n.nspname,'table',c.relname,'rls',c.relrowsecurity,'bytes',pg_total_relation_size(c.oid)) ORDER BY c.relname) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='operation_automation_trigger_private' AND c.relkind='r'),
 'foreign_keys',(SELECT jsonb_agg(jsonb_build_object('name',conname,'from_table',conrelid::regclass::text,'to_table',confrelid::regclass::text,'definition',pg_get_constraintdef(oid)) ORDER BY conname) FROM pg_constraint WHERE contype='f' AND (connamespace='operation_automation_trigger_private'::regnamespace OR confrelid IN(SELECT oid FROM pg_class WHERE relnamespace='operation_automation_trigger_private'::regnamespace))),
 'guards',(SELECT jsonb_agg(jsonb_build_object('table',tgrelid::regclass::text,'name',tgname,'enabled',tgenabled,'definition',pg_get_triggerdef(oid)) ORDER BY tgrelid,tgname) FROM pg_trigger WHERE NOT tgisinternal AND tgrelid IN(SELECT oid FROM pg_class WHERE relnamespace='operation_automation_trigger_private'::regnamespace)),
 'principal_history',(SELECT jsonb_build_object('rows',count(*),'oldest',min(r.start_time),'newest',max(r.start_time),'unfinished',count(*) FILTER(WHERE r.end_time IS NULL)) FROM cron.job_run_details r JOIN cron.job j USING(jobid) WHERE j.jobname='geofield-preview-materialize-v1'),
 'all_cron_history',(SELECT jsonb_build_object('rows',count(*),'bytes',pg_total_relation_size('cron.job_run_details')) FROM cron.job_run_details),
 'journal',(SELECT jsonb_build_object('ticks',count(*),'oldest',min(slot_at),'newest',max(slot_at)) FROM operation_automation_trigger_private.ticks),
 'events',(SELECT jsonb_build_object('rows',count(*),'oldest',min(recorded_at),'newest',max(recorded_at)) FROM operation_automation_trigger_private.events)
) AS inventory;
ROLLBACK;
