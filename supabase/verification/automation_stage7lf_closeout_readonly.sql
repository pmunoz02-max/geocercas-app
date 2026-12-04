-- 7L-F closeout: read-only reconciliation, no activation or history changes.
BEGIN READ ONLY;
SET LOCAL statement_timeout='15s';
SET LOCAL search_path='';
SELECT jsonb_build_object(
 'queried_at',clock_timestamp(),
 'entry_permissions',(SELECT jsonb_agg(jsonb_build_object('role',r,'can_run_tick',has_function_privilege(r,'operation_automation_trigger_private.run_tick()','EXECUTE'))) FROM unnest(ARRAY['anon','authenticated','service_role'])r),
 'private_tables',(SELECT jsonb_agg(jsonb_build_object('name',c.relname,'rls',c.relrowsecurity,
  'anon_select',has_table_privilege('anon',c.oid,'SELECT'),'authenticated_select',has_table_privilege('authenticated',c.oid,'SELECT'),'service_select',has_table_privilege('service_role',c.oid,'SELECT')) ORDER BY c.relname)
  FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='operation_automation_trigger_private' AND c.relkind='r'),
 'tick_reconciliation',(SELECT jsonb_agg(jsonb_build_object('id',t.id,'status',t.status,'accepted',t.accepted_cycles,'materializations',t.materializations,
  'cycle_status',c.status,'items',(SELECT count(*) FROM public.operation_automation_cycle_items i WHERE i.org_id=t.org_id AND i.cycle_id=t.cycle_id),
  'effect_receipts',(SELECT count(*) FROM public.operation_automation_cycle_operations o WHERE o.org_id=t.org_id AND o.cycle_id=t.cycle_id AND o.occurrence_id IS NOT NULL),
  'delegated_binding',EXISTS(SELECT 1 FROM public.operation_automation_delegated_cycles d WHERE d.org_id=t.org_id AND d.cycle_id=t.cycle_id)) ORDER BY t.slot_at)
  FROM operation_automation_trigger_private.ticks t LEFT JOIN public.operation_automation_cycles c ON c.org_id=t.org_id AND c.id=t.cycle_id),
 'candidate_schedule',(SELECT jsonb_build_object('rule_status',r.status,'rule_version',r.version,'schedule_status',s.status,'schedule_version',s.version,'dispatched_job_id',s.dispatched_job_id)
  FROM public.operation_automation_recurrences r JOIN public.operation_automation_occurrences o ON o.org_id=r.org_id AND o.recurrence_id=r.id
  JOIN public.operation_automation_schedules s ON s.org_id=o.org_id AND s.id=o.schedule_id
  WHERE r.org_id='5500b0ab-fa37-4232-89ae-31d70ccc56a9' AND r.operation_id='7f1c0000-0000-4000-8000-000000000001'),
 'principal_runs',(SELECT jsonb_build_object('count',count(*),'failed',count(*) FILTER(WHERE status='failed'),'unfinished',count(*) FILTER(WHERE end_time IS NULL),
  'first',min(start_time),'last',max(end_time)) FROM cron.job_run_details WHERE jobid=(SELECT jobid FROM cron.job WHERE jobname='geofield-preview-materialize-v1')),
 'cron_history_all',(SELECT jsonb_build_object('rows',count(*),'oldest',min(start_time),'newest',max(start_time)) FROM cron.job_run_details)
);
ROLLBACK;
