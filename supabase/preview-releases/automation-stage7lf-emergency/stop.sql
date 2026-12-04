-- REVIEW ONLY: emergency pilot closure, all history retained.
BEGIN;SET LOCAL statement_timeout='15s';SET LOCAL lock_timeout='2s';SET LOCAL search_path='';
DO $manual$
DECLARE expected_pilot uuid;ctl operation_automation_trigger_private.control%ROWTYPE;
 policy public.operation_automation_settings%ROWTYPE;j record;
 org constant uuid:='5500b0ab-fa37-4232-89ae-31d70ccc56a9';actor constant uuid:='e0075bde-e518-4898-aabe-c34ecc3deb29';
BEGIN
 IF current_user<>'postgres' OR session_user<>'postgres' OR current_database()<>'postgres'
 THEN RAISE EXCEPTION 'emergency_stop_identity' USING ERRCODE='42501'; END IF;
 IF NOT pg_try_advisory_xact_lock(71060,1) THEN RAISE EXCEPTION 'emergency_runner_busy' USING ERRCODE='55P03'; END IF;
 SELECT (snapshot->>'pilot_id')::uuid INTO expected_pilot FROM operation_automation_trigger_private.events
 WHERE entity='control' AND version=12 AND snapshot->>'reason'='PILOTO 7L-F corte: preparar';
 SELECT * INTO ctl FROM operation_automation_trigger_private.control WHERE singleton AND pilot_id=expected_pilot FOR UPDATE;
 IF FOUND THEN
  IF ctl.enabled THEN UPDATE operation_automation_trigger_private.control SET enabled=false,version=version+1,reason='PILOTO 7L-F corte: cierre' WHERE singleton;END IF;
  UPDATE operation_automation_trigger_private.organizations SET admitted=false,version=version+1,reason='PILOTO 7L-F corte: cierre' WHERE org_id=org AND admitted;
  FOR j IN SELECT jobid FROM cron.job WHERE jobname='geofield-preview-materialize-v1' AND username='postgres' AND database=current_database() LOOP
   PERFORM cron.alter_job(j.jobid,active:=false);
  END LOOP;
  BEGIN
   PERFORM set_config('geofield.project_ref','mujwsfhkocsuuahlrssn',true);
   PERFORM set_config('geofield.trigger_org',org::text,true);PERFORM set_config('geofield.trigger_actor',actor::text,true);
   SELECT * INTO policy FROM public.operation_automation_settings WHERE org_id=org;
   IF policy.version=29 AND NOT policy.periodic_enabled AND policy.emergency_stop AND policy.delegated_actor_id=actor
    AND policy.change_reason='PILOTO 7L-F corte: cortar' THEN
    PERFORM public.write_operation_automation_settings(org,actor,'7f2e0000-0000-4000-8000-000000000004',
     '{"action":"clear_emergency","expected_version":"29","reason":"PILOTO 7L-F corte: limpiar sin habilitar"}'::jsonb);
   END IF;
   SELECT * INTO policy FROM public.operation_automation_settings WHERE org_id=org;
   IF policy.version=30 AND NOT policy.periodic_enabled AND NOT policy.emergency_stop AND policy.delegated_actor_id=actor
    AND policy.change_reason='PILOTO 7L-F corte: limpiar sin habilitar' THEN
    PERFORM public.write_operation_automation_settings(org,actor,'7f2e0000-0000-4000-8000-000000000005',
     '{"action":"configure","expected_version":"30","reason":"PILOTO 7L-F corte: retirar delegado","delegated_actor_id":null,"delegation_expires_at":null,"min_cycle_interval_seconds":300,"max_cycles_per_hour":1,"max_candidates_per_cycle":1,"max_materializations_per_utc_day":1}'::jsonb);
   END IF;
  EXCEPTION WHEN OTHERS THEN RAISE WARNING 'emergency_policy_cleanup_requires_review'; END;
 END IF;
 FOR j IN SELECT jobid FROM cron.job WHERE jobname='geofield-preview-emergency-stop-v1' AND username='postgres' AND database=current_database() LOOP
  PERFORM cron.alter_job(j.jobid,active:=false);
 END LOOP;
END;

$manual$;
COMMIT;
