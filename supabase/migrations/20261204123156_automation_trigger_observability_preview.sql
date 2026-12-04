-- REVIEW ONLY. Preview mujwsfhkocsuuahlrssn. No scheduler or data mutations.
BEGIN;
SET LOCAL lock_timeout='2s'; SET LOCAL statement_timeout='15s';
DO $$ BEGIN
 IF md5(replace(pg_get_functiondef('public.read_operation_automation_trigger(uuid,uuid,text,uuid,timestamptz,timestamptz,integer)'::regprocedure),chr(13)||chr(10),chr(10)))<>'8b5885584509fd814305344d2174cc28'
 THEN RAISE EXCEPTION 'health_reader_dependency_changed' USING ERRCODE='55000'; END IF;
END $$;
CREATE FUNCTION public.read_operation_automation_health(p_org uuid,p_actor uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' SET timezone='UTC'
SET lock_timeout='2s' SET statement_timeout='15s' AS $$
DECLARE moment timestamptz:=statement_timestamp(); base jsonb; state jsonb;
 runs jsonb:='[]'; truncated boolean:=false; discrepancies integer; inspected integer;
 latest timestamptz; baseline timestamptz; signals jsonb:='[]';
BEGIN
 -- Same server-authenticated owner/admin gate as the existing trigger reader.
 PERFORM operation_automation_private.require_recurrence_reader(p_org,p_actor);
 base:=public.read_operation_automation_trigger(p_org,p_actor);
 state:=base->'state';
 IF to_regclass('cron.job_run_details') IS NOT NULL THEN
  -- Shared infrastructure: sanitized summary only, never command/return_message.
  EXECUTE $q$
   WITH recent AS (
    SELECT r.runid,r.status,r.start_time,r.end_time
    FROM cron.job_run_details r JOIN cron.job j USING(jobid)
    WHERE j.jobname='geofield-preview-materialize-v1'
      AND r.start_time >= $1-interval '24 hours' AND r.start_time <= $1
    ORDER BY r.runid DESC LIMIT 51
   ), page AS (SELECT * FROM recent ORDER BY runid DESC LIMIT 50)
   SELECT coalesce(jsonb_agg(jsonb_build_object('run_id',runid::text,
     'status',CASE WHEN status IN ('succeeded','failed','running','starting','connecting','sending') THEN status ELSE 'unknown' END,
     'started_at',start_time,'finished_at',end_time) ORDER BY runid DESC),'[]'),
     (SELECT count(*)>50 FROM recent)
   FROM page
  $q$ INTO runs,truncated USING moment;
 END IF;
 SELECT count(*),count(*) FILTER(WHERE t.status='completed' AND
   (c.id IS NULL OR c.status<>'completed' OR t.accepted_cycles<>1
    OR NOT EXISTS(SELECT 1 FROM public.operation_automation_delegated_cycles d WHERE d.org_id=t.org_id AND d.cycle_id=t.cycle_id)
    OR t.materializations<>(SELECT count(*) FROM public.operation_automation_cycle_operations o WHERE o.org_id=t.org_id AND o.cycle_id=t.cycle_id AND o.occurrence_id IS NOT NULL)))
 INTO inspected,discrepancies
 FROM (SELECT * FROM operation_automation_trigger_private.ticks WHERE org_id=p_org ORDER BY slot_at DESC LIMIT 50) t
 LEFT JOIN public.operation_automation_cycles c ON c.org_id=t.org_id AND c.id=t.cycle_id;
 SELECT max(finished_at) INTO latest FROM operation_automation_trigger_private.ticks WHERE org_id=p_org;
 SELECT greatest(c.updated_at,o.updated_at,s.updated_at) INTO baseline
 FROM operation_automation_trigger_private.control c
 JOIN operation_automation_trigger_private.organizations o ON o.org_id=p_org
 JOIN public.operation_automation_settings s ON s.org_id=p_org WHERE c.singleton;
 IF NOT (state->>'scheduler_verified')::boolean THEN signals:=signals||'"scheduler_metadata"'::jsonb; END IF;
 IF (state->>'blocked')::boolean OR (state->>'consecutive_failures')::integer>0
 OR state->'last_tick'->>'status'='needs_attention'
 THEN signals:=signals||'"functional_attention"'::jsonb; END IF;
 IF discrepancies>0 THEN signals:=signals||'"receipt_discrepancy"'::jsonb; END IF;
 IF EXISTS(SELECT 1 FROM jsonb_array_elements(runs) r WHERE r->>'status'='failed')
 THEN signals:=signals||'"infrastructure_failure_in_window"'::jsonb; END IF;
 IF EXISTS(SELECT 1 FROM jsonb_array_elements(runs) r WHERE r->>'finished_at' IS NULL AND (r->>'started_at')::timestamptz<moment-interval '3 minutes')
 THEN signals:=signals||'"infrastructure_unfinished"'::jsonb; END IF;
 IF (state->>'authorization_ready')::boolean AND baseline IS NOT NULL
 AND greatest(baseline,coalesce(latest,baseline))<moment-interval '3 minutes'
 THEN signals:=signals||'"activity_overdue"'::jsonb; END IF;
 IF (state->>'scheduler_active')::boolean AND
 ((state->>'global_expires_at')::timestamptz<moment-interval '1 minute'
 OR (state->>'admission_expires_at')::timestamptz<moment-interval '1 minute')
 THEN signals:=signals||'"expired_window_active_job"'::jsonb; END IF;
 RETURN jsonb_build_object('schema_version',1,'kind','automation_health','org_id',p_org,'user_id',p_actor,
  'queried_at',moment,'state',state,'signals',signals,'continuous_monitoring',false,
  'infrastructure_scope','shared_scheduler','window_start',moment-interval '24 hours',
  'runs',runs,'runs_truncated',truncated,'tick_reconciliation_limit',50,
  'ticks_inspected',inspected,'receipt_discrepancies',discrepancies,
  'dispatch_enabled',false,'report_execution_enabled',false);
END $$;
REVOKE ALL ON FUNCTION public.read_operation_automation_health(uuid,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.read_operation_automation_health(uuid,uuid) TO service_role;
NOTIFY pgrst,'reload schema';
COMMIT;
