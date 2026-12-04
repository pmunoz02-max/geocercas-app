-- REVIEW ONLY: ONLY Preview mujwsfhkocsuuahlrssn, Test Limite Org.
-- One accepted cycle, at most ONE pending schedule, no dispatch/report generation.
-- Three minutes. New single-date rule due ten minutes after server start; cancel at closure.
BEGIN ISOLATION LEVEL SERIALIZABLE;
SET LOCAL statement_timeout='15s';SET LOCAL lock_timeout='2s';SET LOCAL search_path='';
SET LOCAL geofield.project_ref='mujwsfhkocsuuahlrssn';
DO $start$
DECLARE org constant uuid:='5500b0ab-fa37-4232-89ae-31d70ccc56a9';actor constant uuid:='e0075bde-e518-4898-aabe-c34ecc3deb29';
 template constant uuid:='42a0dfd8-455b-45d3-a17b-04dfdb6b8a41';
 prior_pilot constant uuid:='1dba4391-3d5a-43d4-8c76-e28004d743bf';
 main_id bigint;watch_id bigint;opened timestamptz:=clock_timestamp();deadline timestamptz;due_local timestamp;watch_command text;receipt jsonb;rid uuid;
 policy public.operation_automation_settings%ROWTYPE;ctl operation_automation_trigger_private.control%ROWTYPE;
 adm operation_automation_trigger_private.organizations%ROWTYPE;selection jsonb;
BEGIN
 IF current_user<>'postgres' OR session_user<>'postgres' OR current_database()<>'postgres'
 THEN RAISE EXCEPTION 'candidate_start_identity' USING ERRCODE='42501'; END IF;
 IF NOT pg_try_advisory_xact_lock(71060,1) THEN RAISE EXCEPTION 'candidate_runner_busy' USING ERRCODE='55P03'; END IF;
 IF operation_automation_trigger_private.scheduler_state()<>'{"installed":true,"active":false,"verified":true}'::jsonb
 OR md5(replace(pg_get_functiondef('operation_automation_trigger_private.run_tick()'::regprocedure),chr(13)||chr(10),chr(10)))<>'718250f1a53f95de6b176a1f495d10e6'
 OR md5(replace(pg_get_functiondef('public.write_operation_automation_settings(uuid,uuid,uuid,jsonb)'::regprocedure),chr(13)||chr(10),chr(10)))<>'a074d7c62e0e28040d6d86da770283db'
 THEN RAISE EXCEPTION 'candidate_dependencies_changed' USING ERRCODE='55000'; END IF;
 LOCK TABLE operation_automation_trigger_private.control,operation_automation_trigger_private.organizations IN SHARE ROW EXCLUSIVE MODE;
 SELECT * INTO STRICT ctl FROM operation_automation_trigger_private.control WHERE singleton FOR UPDATE;
 SELECT * INTO STRICT adm FROM operation_automation_trigger_private.organizations WHERE org_id=org FOR UPDATE;
 IF ctl.version<>3 OR ctl.enabled OR ctl.pilot_id<>prior_pilot OR ctl.max_pilot_cycles<>1 OR ctl.max_pilot_materializations<>0
 OR adm.version<>3 OR adm.admitted OR adm.blocked OR adm.consecutive_failures<>0
 OR (SELECT count(*) FROM operation_automation_trigger_private.organizations)<>1
 OR (SELECT count(*) FROM operation_automation_trigger_private.ticks WHERE pilot_id=prior_pilot)<>1
 OR NOT EXISTS(SELECT 1 FROM operation_automation_trigger_private.ticks WHERE pilot_id=prior_pilot AND org_id=org AND status='completed' AND accepted_cycles=1 AND materializations=0)
 OR EXISTS(SELECT 1 FROM public.operation_automation_cycles WHERE status='running')
 OR EXISTS(SELECT 1 FROM public.operation_automation_settings WHERE periodic_enabled OR delegated_actor_id IS NOT NULL)
 OR EXISTS(SELECT 1 FROM public.operation_automation_recurrences WHERE org_id=org AND status='active')
 OR EXISTS(SELECT 1 FROM cron.job WHERE jobname='geofield-preview-candidate-stop-v1')
 OR EXISTS(SELECT 1 FROM cron.job WHERE jobname IN ('geofield-preview-empty-page-stop-v1','geofield-preview-materialize-pilot-stop-v1') AND active)
 OR EXISTS(SELECT 1 FROM cron.job_run_details WHERE end_time IS NULL AND jobid IN (SELECT jobid FROM cron.job WHERE jobname LIKE 'geofield-preview-%'))
 THEN RAISE EXCEPTION 'candidate_preflight_changed' USING ERRCODE='55000'; END IF;
 PERFORM set_config('geofield.trigger_org',org::text,true);PERFORM set_config('geofield.trigger_actor',actor::text,true);
 PERFORM operation_automation_private.require_automation_settings_owner(org,actor);
 SELECT * INTO STRICT policy FROM public.operation_automation_settings WHERE org_id=org FOR UPDATE;
 IF policy.version<>18 OR policy.emergency_stop OR policy.min_cycle_interval_seconds<>300 OR policy.max_cycles_per_hour<>1
 OR policy.max_candidates_per_cycle<>1 OR policy.max_materializations_per_utc_day<>1
 OR EXISTS(SELECT 1 FROM public.operation_automation_delegated_cycles WHERE org_id=org AND admitted_at>opened-interval '1 hour')
 OR EXISTS(SELECT 1 FROM public.operation_automation_cycle_operations op JOIN public.operation_automation_delegated_cycles dc
  ON dc.org_id=op.org_id AND dc.cycle_id=op.cycle_id WHERE op.org_id=org AND op.occurrence_id IS NOT NULL
  AND op.recorded_at>=date_trunc('day',opened AT TIME ZONE 'UTC') AT TIME ZONE 'UTC'
  AND op.recorded_at<(date_trunc('day',opened AT TIME ZONE 'UTC')+interval '1 day') AT TIME ZONE 'UTC')
 OR EXISTS(SELECT 1 FROM public.operation_automation_settings_operations WHERE org_id=org AND operation_id::text LIKE '7f1c0000-%')
 OR EXISTS(SELECT 1 FROM public.operation_automation_recurrence_operations WHERE org_id=org AND operation_id::text LIKE '7f1c0000-%')
 OR EXISTS(SELECT 1 FROM public.operation_automation_schedule_operations WHERE org_id=org AND operation_id::text LIKE '7f1c0000-%')
 THEN RAISE EXCEPTION 'candidate_policy_or_hourly_quota_changed' USING ERRCODE='55000'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.operation_automation_jobs WHERE org_id=org AND id=template AND requested_by=actor AND request_sha256='a24d2771a86a88e2ab06dd62673afe203cf3c58bd071a1943d8d45c787e6878b')
 OR NOT operation_automation_private.sources_current(org,template)
 OR (SELECT count(*) FROM public.operation_automation_schedules WHERE org_id=org AND status='pending')>=100
 THEN RAISE EXCEPTION 'candidate_source_changed' USING ERRCODE='55000'; END IF;
 SELECT jobid INTO STRICT main_id FROM cron.job WHERE jobname='geofield-preview-materialize-v1';
 deadline:=opened+interval '3 minutes';due_local:=date_trunc('minute',opened+interval '10 minutes') AT TIME ZONE 'America/Guayaquil';
 receipt:=public.write_operation_automation_recurrence(org,actor,'7f1c0000-0000-4000-8000-000000000001',jsonb_build_object(
  'action','create','template_job_id',template,'cadence','daily','iso_weekday',NULL,'time_zone','America/Guayaquil',
  'local_time',to_char(due_local,'HH24:MI:SS'),'starts_on',due_local::date::text,'ends_on',due_local::date::text,
  'window_minutes',60,'dst_policy','skip_gap_once_earlier','missed_policy','skip'));
 rid:=(receipt#>>'{recurrence,id}')::uuid;
 PERFORM public.write_operation_automation_recurrence(org,actor,'7f1c0000-0000-4000-8000-000000000002',jsonb_build_object('action','activate','recurrence_id',rid,'expected_version','1'));
 selection:=public.read_operation_automation_occurrence_candidates(org,actor,NULL,1);
 IF jsonb_array_length(selection->'items')<>1 OR selection#>>'{items,0,recurrence_id}'<>rid::text
 THEN RAISE EXCEPTION 'candidate_selection_not_single' USING ERRCODE='55000'; END IF;
 -- Renew the closed pilot through existing versioned guards: history and former pilot stay intact.
 UPDATE operation_automation_trigger_private.control SET version=4,pilot_expires_at=deadline,max_pilot_cycles=1,max_pilot_materializations=1,
  reason='PILOTO 7L-F candidata: preparar' WHERE singleton;
 UPDATE operation_automation_trigger_private.organizations SET version=4,pilot_expires_at=deadline,max_pilot_cycles=1,max_pilot_materializations=1,
  reason='PILOTO 7L-F candidata: preparar' WHERE org_id=org;
 PERFORM public.write_operation_automation_settings(org,actor,'7f1c0000-0000-4000-8000-000000000011',jsonb_build_object(
  'action','configure','expected_version','18','reason','PILOTO 7L-F candidata: delegar','delegated_actor_id',actor,
  'delegation_expires_at',to_char(deadline AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
  'min_cycle_interval_seconds',300,'max_cycles_per_hour',1,'max_candidates_per_cycle',1,'max_materializations_per_utc_day',1));
 PERFORM public.write_operation_automation_settings(org,actor,'7f1c0000-0000-4000-8000-000000000012',
  '{"action":"enable","expected_version":"19","reason":"PILOTO 7L-F candidata: habilitar"}'::jsonb);
 UPDATE operation_automation_trigger_private.control SET enabled=true,version=5,reason='PILOTO 7L-F candidata: habilitar' WHERE singleton;
 UPDATE operation_automation_trigger_private.organizations SET admitted=true,version=5,reason='PILOTO 7L-F candidata: habilitar' WHERE org_id=org;
 watch_command:='SET statement_timeout=''10s''; SET lock_timeout=''2s''; SET geofield.project_ref=''mujwsfhkocsuuahlrssn''; DO $watch$ BEGIN IF clock_timestamp()>='
  ||quote_literal(deadline)||'::timestamptz OR EXISTS(SELECT 1 FROM cron.job_run_details WHERE jobid='||main_id||' AND start_time>='
  ||quote_literal(opened)||'::timestamptz AND end_time IS NOT NULL) THEN '
  ||$cleanup$DECLARE expected_pilot uuid;ctl operation_automation_trigger_private.control%ROWTYPE;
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
$cleanup$||' END IF; END $watch$;';
 watch_id:=cron.schedule_in_database('geofield-preview-candidate-stop-v1','5 seconds',watch_command,current_database(),NULL,false);
 IF NOT EXISTS(SELECT 1 FROM cron.job WHERE jobid=watch_id AND NOT active AND database=current_database() AND username='postgres'
  AND schedule='5 seconds' AND command=watch_command AND nodename='localhost' AND nodeport=current_setting('port')::integer)
 THEN RAISE EXCEPTION 'candidate_stop_postcondition' USING ERRCODE='55000'; END IF;
 PERFORM cron.alter_job(watch_id,active:=true);PERFORM cron.alter_job(main_id,active:=true);
 RAISE NOTICE 'candidate_window start=% deadline=% rule=% main_id=% watch_id=%',opened,deadline,rid,main_id,watch_id;
END $start$;
COMMIT;
