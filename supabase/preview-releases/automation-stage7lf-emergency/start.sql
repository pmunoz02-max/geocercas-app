-- REVIEW ONLY: Preview mujwsfhkocsuuahlrssn, Test Limite Org. Three minutes, zero effects.
-- Cut commits BEFORE the principal is activated. Does not test interrupting an in-flight transaction.
BEGIN ISOLATION LEVEL SERIALIZABLE;
SET LOCAL statement_timeout='15s';SET LOCAL lock_timeout='2s';SET LOCAL search_path='';
SET LOCAL geofield.project_ref='mujwsfhkocsuuahlrssn';
DO $start$
DECLARE org constant uuid:='5500b0ab-fa37-4232-89ae-31d70ccc56a9';actor constant uuid:='e0075bde-e518-4898-aabe-c34ecc3deb29';
 prior_pilot constant uuid:='85a08c33-5107-437f-bb48-3b2711ad30ba';
 main_id bigint;watch_id bigint;opened timestamptz:=clock_timestamp();deadline timestamptz;pilot uuid;watch_command text;
 policy public.operation_automation_settings%ROWTYPE;ctl operation_automation_trigger_private.control%ROWTYPE;
 adm operation_automation_trigger_private.organizations%ROWTYPE;
BEGIN
 IF current_user<>'postgres' OR session_user<>'postgres' OR current_database()<>'postgres' THEN RAISE EXCEPTION 'emergency_start_identity' USING ERRCODE='42501';END IF;
 IF NOT pg_try_advisory_xact_lock(71060,1) THEN RAISE EXCEPTION 'emergency_runner_busy' USING ERRCODE='55P03';END IF;
 IF operation_automation_trigger_private.scheduler_state()<>'{"installed":true,"active":false,"verified":true}'::jsonb
 OR md5(replace(pg_get_functiondef('operation_automation_trigger_private.run_tick()'::regprocedure),chr(13)||chr(10),chr(10)))<>'718250f1a53f95de6b176a1f495d10e6'
 OR md5(replace(pg_get_functiondef('public.write_operation_automation_settings(uuid,uuid,uuid,jsonb)'::regprocedure),chr(13)||chr(10),chr(10)))<>'a074d7c62e0e28040d6d86da770283db'
 THEN RAISE EXCEPTION 'emergency_dependencies_changed' USING ERRCODE='55000';END IF;
 LOCK TABLE operation_automation_trigger_private.control,operation_automation_trigger_private.organizations IN SHARE ROW EXCLUSIVE MODE;
 SELECT * INTO STRICT ctl FROM operation_automation_trigger_private.control WHERE singleton FOR UPDATE;
 SELECT * INTO STRICT adm FROM operation_automation_trigger_private.organizations WHERE org_id=org FOR UPDATE;
 IF ctl.version<>11 OR ctl.enabled OR ctl.pilot_id<>prior_pilot OR ctl.max_pilot_cycles<>1 OR ctl.max_pilot_materializations<>0
 OR adm.version<>11 OR adm.admitted OR adm.blocked OR adm.consecutive_failures<>0
 OR (SELECT count(*) FROM operation_automation_trigger_private.organizations)<>1
 OR (SELECT count(*) FROM operation_automation_trigger_private.ticks WHERE pilot_id=prior_pilot)<>2
 OR NOT EXISTS(SELECT 1 FROM operation_automation_trigger_private.ticks WHERE pilot_id=prior_pilot AND status='retry_later' AND result_code='transient_lock' AND materializations=0)
 OR NOT EXISTS(SELECT 1 FROM operation_automation_trigger_private.ticks WHERE pilot_id=prior_pilot AND status='completed' AND materializations=0)
 OR EXISTS(SELECT 1 FROM public.operation_automation_cycles WHERE status='running')
 OR EXISTS(SELECT 1 FROM public.operation_automation_settings WHERE periodic_enabled OR delegated_actor_id IS NOT NULL)
 OR EXISTS(SELECT 1 FROM public.operation_automation_recurrences WHERE org_id=org AND status='active')
 OR EXISTS(SELECT 1 FROM cron.job WHERE jobname='geofield-preview-emergency-stop-v1')
 OR EXISTS(SELECT 1 FROM cron.job WHERE jobname LIKE 'geofield-preview-%' AND active)
 OR EXISTS(SELECT 1 FROM cron.job_run_details WHERE end_time IS NULL AND jobid IN(SELECT jobid FROM cron.job WHERE jobname LIKE 'geofield-preview-%'))
 THEN RAISE EXCEPTION 'emergency_preflight_changed' USING ERRCODE='55000';END IF;
 PERFORM set_config('geofield.trigger_org',org::text,true);PERFORM set_config('geofield.trigger_actor',actor::text,true);
 PERFORM operation_automation_private.require_automation_settings_owner(org,actor);
 SELECT * INTO STRICT policy FROM public.operation_automation_settings WHERE org_id=org FOR UPDATE;
 IF policy.version<>26 OR policy.emergency_stop OR policy.min_cycle_interval_seconds<>300 OR policy.max_cycles_per_hour<>1
 OR policy.max_candidates_per_cycle<>1 OR policy.max_materializations_per_utc_day<>1
 OR EXISTS(SELECT 1 FROM public.operation_automation_settings_operations WHERE org_id=org AND operation_id::text LIKE '7f2e0000-%')
 THEN RAISE EXCEPTION 'emergency_policy_changed' USING ERRCODE='55000';END IF;
 SELECT jobid INTO STRICT main_id FROM cron.job WHERE jobname='geofield-preview-materialize-v1';deadline:=opened+interval '3 minutes';
 UPDATE operation_automation_trigger_private.control SET version=12,pilot_expires_at=deadline,max_pilot_cycles=1,max_pilot_materializations=0,
  reason='PILOTO 7L-F corte: preparar' WHERE singleton RETURNING pilot_id INTO pilot;
 UPDATE operation_automation_trigger_private.organizations SET version=12,pilot_expires_at=deadline,max_pilot_cycles=1,max_pilot_materializations=0,
  reason='PILOTO 7L-F corte: preparar' WHERE org_id=org;
 PERFORM public.write_operation_automation_settings(org,actor,'7f2e0000-0000-4000-8000-000000000001',jsonb_build_object(
  'action','configure','expected_version','26','reason','PILOTO 7L-F corte: delegar','delegated_actor_id',actor,
  'delegation_expires_at',to_char(deadline AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
  'min_cycle_interval_seconds',300,'max_cycles_per_hour',1,'max_candidates_per_cycle',1,'max_materializations_per_utc_day',1));
 PERFORM public.write_operation_automation_settings(org,actor,'7f2e0000-0000-4000-8000-000000000002',
  '{"action":"enable","expected_version":"27","reason":"PILOTO 7L-F corte: habilitar antes de cortar"}'::jsonb);
 PERFORM public.write_operation_automation_settings(org,actor,'7f2e0000-0000-4000-8000-000000000003',
  '{"action":"emergency_stop","expected_version":"28","reason":"PILOTO 7L-F corte: cortar"}'::jsonb);
 IF NOT EXISTS(SELECT 1 FROM public.operation_automation_settings WHERE org_id=org AND version=29 AND emergency_stop AND NOT periodic_enabled)
 THEN RAISE EXCEPTION 'emergency_cut_postcondition' USING ERRCODE='55000';END IF;
 UPDATE operation_automation_trigger_private.control SET enabled=true,version=13,reason='PILOTO 7L-F corte: observar' WHERE singleton;
 UPDATE operation_automation_trigger_private.organizations SET admitted=true,version=13,reason='PILOTO 7L-F corte: observar' WHERE org_id=org;
 watch_command:='SET statement_timeout=''10s'';SET lock_timeout=''2s'';SET geofield.project_ref=''mujwsfhkocsuuahlrssn'';DO $watch$ DECLARE n int;v bigint; BEGIN '
  ||'IF NOT pg_try_advisory_xact_lock(71060,1) THEN RETURN;END IF; '
  ||'SELECT count(*) INTO n FROM operation_automation_trigger_private.ticks WHERE pilot_id='||quote_literal(pilot)||'::uuid; '
  ||'SELECT version INTO v FROM operation_automation_trigger_private.control WHERE pilot_id='||quote_literal(pilot)||'::uuid; '
  ||'IF clock_timestamp()>='||quote_literal(deadline)||'::timestamptz OR n>=2 OR EXISTS(SELECT 1 FROM operation_automation_trigger_private.ticks WHERE pilot_id='
  ||quote_literal(pilot)||'::uuid AND (status<>''skipped'' OR result_code<>''policy_disabled'' OR accepted_cycles<>0 OR materializations<>0)) '
  ||'OR EXISTS(SELECT 1 FROM cron.job_run_details WHERE jobid='||main_id||' AND start_time>='||quote_literal(opened)||'::timestamptz AND status=''failed'') THEN '
  ||$cleanup$DECLARE expected_pilot uuid;ctl operation_automation_trigger_private.control%ROWTYPE;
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
$cleanup$
  ||' ELSIF n=1 AND v=13 AND NOT EXISTS(SELECT 1 FROM cron.job_run_details WHERE jobid='||main_id||' AND end_time IS NULL) THEN '
  ||'PERFORM cron.alter_job('||main_id||',active:=false);END IF;END $watch$;';
 watch_id:=cron.schedule_in_database('geofield-preview-emergency-stop-v1','5 seconds',watch_command,current_database(),NULL,false);
 IF NOT EXISTS(SELECT 1 FROM cron.job WHERE jobid=watch_id AND NOT active AND database=current_database() AND username='postgres'
  AND schedule='5 seconds' AND command=watch_command AND nodename='localhost' AND nodeport=current_setting('port')::integer)
 THEN RAISE EXCEPTION 'emergency_jobs_postcondition' USING ERRCODE='55000';END IF;
 PERFORM cron.alter_job(watch_id,active:=true);PERFORM cron.alter_job(main_id,active:=true);
 RAISE NOTICE 'emergency_start pilot=% opened=% deadline=%',pilot,opened,deadline;
END $start$;
COMMIT;
