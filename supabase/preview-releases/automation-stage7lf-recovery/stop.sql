-- REVIEW ONLY: scoped recovery pilot closure. No history deletion.
BEGIN;SET LOCAL statement_timeout='15s';SET LOCAL lock_timeout='2s';SET LOCAL search_path='';
DO $manual$
DECLARE expected_pilot uuid;ctl operation_automation_trigger_private.control%ROWTYPE;
 policy public.operation_automation_settings%ROWTYPE;j record;
 org constant uuid:='5500b0ab-fa37-4232-89ae-31d70ccc56a9';
 actor constant uuid:='e0075bde-e518-4898-aabe-c34ecc3deb29';
BEGIN
 IF current_user<>'postgres' OR session_user<>'postgres' OR current_database()<>'postgres'
 THEN RAISE EXCEPTION 'recovery_stop_identity' USING ERRCODE='42501'; END IF;
 IF NOT pg_try_advisory_xact_lock(71060,1) THEN RAISE EXCEPTION 'recovery_runner_busy' USING ERRCODE='55P03'; END IF;
 SELECT (snapshot->>'pilot_id')::uuid INTO expected_pilot FROM operation_automation_trigger_private.events
 WHERE entity='control' AND version=7 AND snapshot->>'reason'='PILOTO 7L-F recuperacion: preparar';
 SELECT * INTO ctl FROM operation_automation_trigger_private.control WHERE singleton AND pilot_id=expected_pilot FOR UPDATE;
 IF FOUND THEN
  -- Domain gates and scheduler stop independently of any later membership failure.
  IF ctl.enabled THEN UPDATE operation_automation_trigger_private.control SET enabled=false,version=version+1,
   reason='PILOTO 7L-F recuperacion: cierre' WHERE singleton; END IF;
  UPDATE operation_automation_trigger_private.organizations SET admitted=false,version=version+1,
   reason='PILOTO 7L-F recuperacion: cierre' WHERE org_id=org AND admitted;
  FOR j IN SELECT jobid FROM cron.job WHERE jobname='geofield-preview-materialize-v1' AND username='postgres' AND database=current_database() LOOP
   PERFORM cron.alter_job(j.jobid,active:=false);
  END LOOP;
  BEGIN
   PERFORM set_config('geofield.project_ref','mujwsfhkocsuuahlrssn',true);
   PERFORM set_config('geofield.trigger_org',org::text,true);PERFORM set_config('geofield.trigger_actor',actor::text,true);
   SELECT * INTO policy FROM public.operation_automation_settings WHERE org_id=org;
   IF policy.version=24 AND policy.periodic_enabled AND policy.delegated_actor_id=actor
    AND policy.change_reason='PILOTO 7L-F recuperacion: habilitar' THEN
    PERFORM public.write_operation_automation_settings(org,actor,'7f1f0000-0000-4000-8000-000000000003',
     '{"action":"disable","expected_version":"24","reason":"PILOTO 7L-F recuperacion: cierre"}'::jsonb);
   END IF;
   SELECT * INTO policy FROM public.operation_automation_settings WHERE org_id=org;
   IF policy.version=25 AND NOT policy.periodic_enabled AND policy.delegated_actor_id=actor
    AND policy.change_reason='PILOTO 7L-F recuperacion: cierre' THEN
    PERFORM public.write_operation_automation_settings(org,actor,'7f1f0000-0000-4000-8000-000000000004',
     '{"action":"configure","expected_version":"25","reason":"PILOTO 7L-F recuperacion: retirar delegado","delegated_actor_id":null,"delegation_expires_at":null,"min_cycle_interval_seconds":300,"max_cycles_per_hour":1,"max_candidates_per_cycle":1,"max_materializations_per_utc_day":1}'::jsonb);
   END IF;
  EXCEPTION WHEN OTHERS THEN
   -- Preserve the durable global/organization stop. Never bypass owner authorization.
   RAISE WARNING 'recovery_policy_cleanup_requires_review';
  END;
 END IF;
 FOR j IN SELECT jobid FROM cron.job WHERE jobname IN ('geofield-preview-recovery-stop-v1','geofield-preview-recovery-lock-v1') AND username='postgres' AND database=current_database() LOOP
  PERFORM cron.alter_job(j.jobid,active:=false);
 END LOOP;
END;

$manual$;
COMMIT;
