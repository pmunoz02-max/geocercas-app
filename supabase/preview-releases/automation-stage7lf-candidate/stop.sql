-- REVIEW ONLY: one-candidate pilot closure. Preserve all history.
BEGIN;SET LOCAL statement_timeout='15s';SET LOCAL lock_timeout='2s';SET LOCAL search_path='';
DO $manual$
DECLARE expected_pilot uuid;ctl operation_automation_trigger_private.control%ROWTYPE;
 policy public.operation_automation_settings%ROWTYPE;j record;rid uuid;r public.operation_automation_recurrences%ROWTYPE;s record;
 org constant uuid:='5500b0ab-fa37-4232-89ae-31d70ccc56a9';actor constant uuid:='e0075bde-e518-4898-aabe-c34ecc3deb29';
 template constant uuid:='42a0dfd8-455b-45d3-a17b-04dfdb6b8a41';
BEGIN
 IF current_user<>'postgres' OR session_user<>'postgres' OR current_database()<>'postgres'
 THEN RAISE EXCEPTION 'candidate_stop_identity' USING ERRCODE='42501'; END IF;
 IF NOT pg_try_advisory_xact_lock(71060,1) THEN RAISE EXCEPTION 'candidate_runner_busy' USING ERRCODE='55P03'; END IF;
 SELECT (snapshot->>'pilot_id')::uuid INTO expected_pilot FROM operation_automation_trigger_private.events
 WHERE entity='control' AND version=4 AND snapshot->>'reason'='PILOTO 7L-F candidata: preparar';
 SELECT * INTO ctl FROM operation_automation_trigger_private.control WHERE singleton AND pilot_id=expected_pilot FOR UPDATE;
 IF FOUND THEN
  -- Stop domain gates and scheduler even if membership/configuration changed during the pilot.
  IF ctl.enabled THEN UPDATE operation_automation_trigger_private.control SET enabled=false,version=version+1,
   reason='PILOTO 7L-F candidata: cierre' WHERE singleton; END IF;
  UPDATE operation_automation_trigger_private.organizations SET admitted=false,version=version+1,
   reason='PILOTO 7L-F candidata: cierre' WHERE org_id=org AND admitted;
  FOR j IN SELECT jobid FROM cron.job WHERE jobname='geofield-preview-materialize-v1' AND username='postgres' AND database=current_database() LOOP
   PERFORM cron.alter_job(j.jobid,active:=false);
  END LOOP;
  PERFORM set_config('geofield.project_ref','mujwsfhkocsuuahlrssn',true);
  PERFORM set_config('geofield.trigger_org',org::text,true);PERFORM set_config('geofield.trigger_actor',actor::text,true);
  BEGIN
   SELECT recurrence_id INTO rid FROM public.operation_automation_recurrence_operations
    WHERE org_id=org AND actor_id=actor AND operation_id='7f1c0000-0000-4000-8000-000000000001';
   SELECT * INTO r FROM public.operation_automation_recurrences WHERE org_id=org AND id=rid FOR UPDATE;
   IF r.id IS NULL OR r.created_by<>actor OR r.template_job_id<>template OR r.operation_id<>'7f1c0000-0000-4000-8000-000000000001'
   THEN RAISE EXCEPTION 'candidate_rule_cleanup_conflict'; END IF;
   IF r.status='active' AND r.version=2 THEN
    PERFORM public.write_operation_automation_recurrence(org,actor,'7f1c0000-0000-4000-8000-000000000003',
     jsonb_build_object('action','pause','recurrence_id',rid,'expected_version','2'));
   ELSIF NOT (r.status='paused' AND r.version=3 AND EXISTS(SELECT 1 FROM public.operation_automation_recurrence_operations
     WHERE org_id=org AND recurrence_id=rid AND operation_id='7f1c0000-0000-4000-8000-000000000003' AND actor_id=actor)) THEN
    RAISE EXCEPTION 'candidate_rule_cleanup_conflict';
   END IF;
   IF (SELECT count(*) FROM public.operation_automation_occurrences WHERE org_id=org AND recurrence_id=rid)>1 THEN
    RAISE EXCEPTION 'candidate_schedule_cleanup_multiple'; END IF;
   FOR s IN SELECT sc.* FROM public.operation_automation_schedules sc JOIN public.operation_automation_occurrences oc
    ON oc.org_id=sc.org_id AND oc.schedule_id=sc.id WHERE oc.org_id=org AND oc.recurrence_id=rid FOR UPDATE OF sc LOOP
    IF s.status='pending' AND s.version=1 AND s.template_job_id=template AND s.scheduled_by=actor AND s.dispatched_job_id IS NULL THEN
     PERFORM public.write_operation_automation_schedule(org,actor,'7f1c0000-0000-4000-8000-000000000004',
      jsonb_build_object('action','cancel','schedule_id',s.id,'expected_version','1'));
    ELSIF NOT (s.status='cancelled' AND s.version=2 AND EXISTS(SELECT 1 FROM public.operation_automation_schedule_operations
     WHERE org_id=org AND schedule_id=s.id AND operation_id='7f1c0000-0000-4000-8000-000000000004' AND actor_id=actor)) THEN
     RAISE EXCEPTION 'candidate_schedule_cleanup_conflict';
    END IF;
   END LOOP;
  EXCEPTION WHEN OTHERS THEN RAISE WARNING 'candidate_rule_or_schedule_cleanup_requires_review'; END;
  BEGIN
   SELECT * INTO policy FROM public.operation_automation_settings WHERE org_id=org;
   IF policy.version=20 AND policy.periodic_enabled AND policy.delegated_actor_id=actor
    AND policy.change_reason='PILOTO 7L-F candidata: habilitar' THEN
    PERFORM public.write_operation_automation_settings(org,actor,'7f1c0000-0000-4000-8000-000000000013',
     '{"action":"disable","expected_version":"20","reason":"PILOTO 7L-F candidata: cierre"}'::jsonb);
   END IF;
   SELECT * INTO policy FROM public.operation_automation_settings WHERE org_id=org;
   IF policy.version=21 AND NOT policy.periodic_enabled AND policy.delegated_actor_id=actor
    AND policy.change_reason='PILOTO 7L-F candidata: cierre' THEN
    PERFORM public.write_operation_automation_settings(org,actor,'7f1c0000-0000-4000-8000-000000000014',
     '{"action":"configure","expected_version":"21","reason":"PILOTO 7L-F candidata: retirar delegado","delegated_actor_id":null,"delegation_expires_at":null,"min_cycle_interval_seconds":300,"max_cycles_per_hour":1,"max_candidates_per_cycle":1,"max_materializations_per_utc_day":1}'::jsonb);
   END IF;
  EXCEPTION WHEN OTHERS THEN RAISE WARNING 'candidate_policy_cleanup_requires_review'; END;
 END IF;
 FOR j IN SELECT jobid FROM cron.job WHERE jobname='geofield-preview-candidate-stop-v1' AND username='postgres' AND database=current_database() LOOP
  PERFORM cron.alter_job(j.jobid,active:=false);
 END LOOP;
END;

$manual$;
COMMIT;
