-- REVIEW ONLY: clear the test cut WITHOUT enabling the delegated policy, then observe one more tick.
BEGIN ISOLATION LEVEL SERIALIZABLE;
SET LOCAL statement_timeout='15s';SET LOCAL lock_timeout='2s';SET LOCAL search_path='';
SET LOCAL geofield.project_ref='mujwsfhkocsuuahlrssn';
DO $clear$
DECLARE org constant uuid:='5500b0ab-fa37-4232-89ae-31d70ccc56a9';actor constant uuid:='e0075bde-e518-4898-aabe-c34ecc3deb29';
 expected_pilot uuid;ctl operation_automation_trigger_private.control%ROWTYPE;adm operation_automation_trigger_private.organizations%ROWTYPE;
 policy public.operation_automation_settings%ROWTYPE;main_id bigint;
BEGIN
 IF current_user<>'postgres' OR session_user<>'postgres' OR current_database()<>'postgres' THEN RAISE EXCEPTION 'emergency_clear_identity' USING ERRCODE='42501';END IF;
 IF NOT pg_try_advisory_xact_lock(71060,1) THEN RAISE EXCEPTION 'emergency_runner_busy' USING ERRCODE='55P03';END IF;
 SELECT (snapshot->>'pilot_id')::uuid INTO expected_pilot FROM operation_automation_trigger_private.events
  WHERE entity='control' AND version=12 AND snapshot->>'reason'='PILOTO 7L-F corte: preparar';
 SELECT * INTO STRICT ctl FROM operation_automation_trigger_private.control WHERE singleton FOR UPDATE;
 IF ctl.pilot_id IS DISTINCT FROM expected_pilot THEN RAISE EXCEPTION 'emergency_pilot_changed' USING ERRCODE='55000';END IF;
 PERFORM set_config('geofield.trigger_org',org::text,true);PERFORM set_config('geofield.trigger_actor',actor::text,true);
 PERFORM operation_automation_private.require_automation_settings_owner(org,actor);
 IF ctl.version IN(15,16) AND EXISTS(SELECT 1 FROM operation_automation_trigger_private.events WHERE entity='control' AND version=15
  AND snapshot->>'pilot_id'=expected_pilot::text AND snapshot->>'reason'='PILOTO 7L-F corte: observar sin habilitar') THEN
  RAISE NOTICE 'emergency_clear_already_requested_read_result';RETURN;
 END IF;
 SELECT * INTO STRICT adm FROM operation_automation_trigger_private.organizations WHERE org_id=org FOR UPDATE;
 SELECT * INTO STRICT policy FROM public.operation_automation_settings WHERE org_id=org FOR UPDATE;
 IF ctl.version<>13 OR NOT ctl.enabled OR ctl.max_pilot_cycles<>1 OR ctl.max_pilot_materializations<>0
 OR ctl.pilot_expires_at<=date_trunc('minute',clock_timestamp())+interval '75 seconds'
 OR adm.version<>13 OR NOT adm.admitted OR adm.blocked OR adm.consecutive_failures<>0
 OR policy.version<>29 OR policy.periodic_enabled OR NOT policy.emergency_stop OR policy.delegated_actor_id<>actor
 OR policy.change_reason<>'PILOTO 7L-F corte: cortar' OR policy.delegation_expires_at<=clock_timestamp()
 OR (SELECT count(*) FROM operation_automation_trigger_private.ticks WHERE pilot_id=expected_pilot)<>1
 OR NOT EXISTS(SELECT 1 FROM operation_automation_trigger_private.ticks WHERE pilot_id=expected_pilot AND status='skipped'
  AND result_code='policy_disabled' AND accepted_cycles=0 AND materializations=0 AND cycle_id IS NULL)
 OR EXISTS(SELECT 1 FROM public.operation_automation_cycles WHERE status='running')
 OR EXISTS(SELECT 1 FROM public.operation_automation_recurrences WHERE org_id=org AND status='active')
 OR EXISTS(SELECT 1 FROM cron.job_run_details WHERE end_time IS NULL AND jobid IN(SELECT jobid FROM cron.job WHERE jobname='geofield-preview-materialize-v1'))
 OR NOT EXISTS(SELECT 1 FROM cron.job WHERE jobname='geofield-preview-emergency-stop-v1' AND active)
 OR operation_automation_trigger_private.scheduler_state()<>'{"installed":true,"active":false,"verified":true}'::jsonb
 THEN RAISE EXCEPTION 'emergency_clear_state_or_window_changed' USING ERRCODE='55000';END IF;
 PERFORM public.write_operation_automation_settings(org,actor,'7f2e0000-0000-4000-8000-000000000004',
  '{"action":"clear_emergency","expected_version":"29","reason":"PILOTO 7L-F corte: limpiar sin habilitar"}'::jsonb);
 IF NOT EXISTS(SELECT 1 FROM public.operation_automation_settings WHERE org_id=org AND version=30 AND NOT periodic_enabled AND NOT emergency_stop)
 THEN RAISE EXCEPTION 'emergency_clear_postcondition' USING ERRCODE='55000';END IF;
 UPDATE operation_automation_trigger_private.control SET enabled=false,version=14,reason='PILOTO 7L-F corte: revisar' WHERE singleton;
 UPDATE operation_automation_trigger_private.control SET enabled=true,version=15,reason='PILOTO 7L-F corte: observar sin habilitar' WHERE singleton;
 SELECT jobid INTO STRICT main_id FROM cron.job WHERE jobname='geofield-preview-materialize-v1';
 PERFORM cron.alter_job(main_id,active:=true);
END $clear$;
COMMIT;
