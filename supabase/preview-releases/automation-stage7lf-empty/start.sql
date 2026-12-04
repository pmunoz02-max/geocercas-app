-- REVIEW ONLY: ONLY Preview mujwsfhkocsuuahlrssn, Test Limite Org.
-- One empty coordinator cycle, ZERO materializations, no dispatch or report generation.
BEGIN ISOLATION LEVEL SERIALIZABLE;
SET LOCAL statement_timeout='15s';SET LOCAL lock_timeout='2s';SET LOCAL search_path='';
SET LOCAL geofield.project_ref='mujwsfhkocsuuahlrssn';
DO $start$
DECLARE org constant uuid:='5500b0ab-fa37-4232-89ae-31d70ccc56a9';actor constant uuid:='e0075bde-e518-4898-aabe-c34ecc3deb29';
 main_id bigint;watch_id bigint;opened timestamptz:=clock_timestamp();deadline timestamptz;watch_command text;
 policy public.operation_automation_settings%ROWTYPE;
BEGIN
 IF current_user<>'postgres' OR session_user<>'postgres' OR current_database()<>'postgres'
 THEN RAISE EXCEPTION 'empty_page_start_identity' USING ERRCODE='42501'; END IF;
 IF NOT pg_try_advisory_xact_lock(71060,1) THEN RAISE EXCEPTION 'empty_page_runner_busy' USING ERRCODE='55P03'; END IF;
 IF operation_automation_trigger_private.scheduler_state()<>'{"installed":true,"active":false,"verified":true}'::jsonb
 OR md5(replace(pg_get_functiondef('operation_automation_trigger_private.run_tick()'::regprocedure),chr(13)||chr(10),chr(10)))<>'718250f1a53f95de6b176a1f495d10e6'
 OR md5(replace(pg_get_functiondef('public.write_operation_automation_settings(uuid,uuid,uuid,jsonb)'::regprocedure),chr(13)||chr(10),chr(10)))<>'a074d7c62e0e28040d6d86da770283db'
 THEN RAISE EXCEPTION 'empty_page_dependencies_changed' USING ERRCODE='55000'; END IF;
 LOCK TABLE operation_automation_trigger_private.control,operation_automation_trigger_private.organizations IN SHARE ROW EXCLUSIVE MODE;
 IF EXISTS(SELECT 1 FROM operation_automation_trigger_private.control)
 OR EXISTS(SELECT 1 FROM operation_automation_trigger_private.organizations)
 OR EXISTS(SELECT 1 FROM operation_automation_trigger_private.ticks)
 OR EXISTS(SELECT 1 FROM public.operation_automation_cycles WHERE status='running')
 OR EXISTS(SELECT 1 FROM public.operation_automation_settings WHERE periodic_enabled OR delegated_actor_id IS NOT NULL)
 OR EXISTS(SELECT 1 FROM public.operation_automation_recurrences WHERE org_id=org AND status='active')
 OR EXISTS(SELECT 1 FROM cron.job WHERE jobname='geofield-preview-empty-page-stop-v1')
 OR EXISTS(SELECT 1 FROM cron.job WHERE jobname='geofield-preview-materialize-pilot-stop-v1' AND active)
 THEN RAISE EXCEPTION 'empty_page_preflight_changed' USING ERRCODE='55000'; END IF;
 PERFORM set_config('geofield.trigger_org',org::text,true);PERFORM set_config('geofield.trigger_actor',actor::text,true);
 PERFORM operation_automation_private.require_automation_settings_owner(org,actor);
 SELECT * INTO STRICT policy FROM public.operation_automation_settings WHERE org_id=org FOR UPDATE;
 IF policy.version<>14 OR policy.emergency_stop OR policy.min_cycle_interval_seconds<>300 OR policy.max_cycles_per_hour<>1
 OR policy.max_candidates_per_cycle<>1 OR policy.max_materializations_per_utc_day<>1
 OR EXISTS(SELECT 1 FROM public.operation_automation_delegated_cycles WHERE org_id=org AND admitted_at>opened-interval '1 hour')
 OR EXISTS(SELECT 1 FROM public.operation_automation_settings_operations WHERE org_id=org AND operation_id IN
  ('7f0e0000-0000-4000-8000-000000000001','7f0e0000-0000-4000-8000-000000000002','7f0e0000-0000-4000-8000-000000000003','7f0e0000-0000-4000-8000-000000000004'))
 THEN RAISE EXCEPTION 'empty_page_policy_changed' USING ERRCODE='55000'; END IF;
 SELECT jobid INTO STRICT main_id FROM cron.job WHERE jobname='geofield-preview-materialize-v1';
 deadline:=opened+interval '3 minutes';
 INSERT INTO operation_automation_trigger_private.control(pilot_expires_at,max_pilot_cycles,max_pilot_materializations,reason)
 VALUES(deadline,1,0,'PILOTO 7L-F pagina vacia: preparar');
 INSERT INTO operation_automation_trigger_private.organizations(org_id,pilot_expires_at,max_pilot_cycles,max_pilot_materializations,reason)
 VALUES(org,deadline,1,0,'PILOTO 7L-F pagina vacia: preparar');
 PERFORM public.write_operation_automation_settings(org,actor,'7f0e0000-0000-4000-8000-000000000001',jsonb_build_object(
  'action','configure','expected_version','14','reason','PILOTO 7L-F pagina vacia: delegar','delegated_actor_id',actor,
  'delegation_expires_at',to_char(deadline AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
  'min_cycle_interval_seconds',300,'max_cycles_per_hour',1,'max_candidates_per_cycle',1,'max_materializations_per_utc_day',1));
 PERFORM public.write_operation_automation_settings(org,actor,'7f0e0000-0000-4000-8000-000000000002',
  '{"action":"enable","expected_version":"15","reason":"PILOTO 7L-F pagina vacia: habilitar"}'::jsonb);
 UPDATE operation_automation_trigger_private.control SET enabled=true,version=2,reason='PILOTO 7L-F pagina vacia: habilitar' WHERE singleton;
 UPDATE operation_automation_trigger_private.organizations SET admitted=true,version=2,reason='PILOTO 7L-F pagina vacia: habilitar' WHERE org_id=org;
 watch_command:='SET statement_timeout=''10s''; SET lock_timeout=''2s''; SET geofield.project_ref=''mujwsfhkocsuuahlrssn''; DO $watch$ BEGIN IF clock_timestamp()>='
  ||quote_literal(deadline)||'::timestamptz OR EXISTS(SELECT 1 FROM cron.job_run_details WHERE jobid='||main_id||' AND start_time>='
  ||quote_literal(opened)||'::timestamptz AND end_time IS NOT NULL) THEN '
  ||$cleanup$DECLARE expected_pilot uuid;ctl operation_automation_trigger_private.control%ROWTYPE;
 policy public.operation_automation_settings%ROWTYPE;j record;
 org constant uuid:='5500b0ab-fa37-4232-89ae-31d70ccc56a9';
 actor constant uuid:='e0075bde-e518-4898-aabe-c34ecc3deb29';
BEGIN
 IF current_user<>'postgres' OR session_user<>'postgres' OR current_database()<>'postgres'
 THEN RAISE EXCEPTION 'empty_page_stop_identity' USING ERRCODE='42501'; END IF;
 IF NOT pg_try_advisory_xact_lock(71060,1) THEN RAISE EXCEPTION 'empty_page_runner_busy' USING ERRCODE='55P03'; END IF;
 SELECT (snapshot->>'pilot_id')::uuid INTO expected_pilot FROM operation_automation_trigger_private.events
 WHERE entity='control' AND version=1 AND snapshot->>'reason'='PILOTO 7L-F pagina vacia: preparar';
 SELECT * INTO ctl FROM operation_automation_trigger_private.control WHERE singleton AND pilot_id=expected_pilot FOR UPDATE;
 IF FOUND THEN
  -- Domain gates and scheduler stop independently of any later membership failure.
  IF ctl.enabled THEN UPDATE operation_automation_trigger_private.control SET enabled=false,version=version+1,
   reason='PILOTO 7L-F pagina vacia: cierre' WHERE singleton; END IF;
  UPDATE operation_automation_trigger_private.organizations SET admitted=false,version=version+1,
   reason='PILOTO 7L-F pagina vacia: cierre' WHERE org_id=org AND admitted;
  FOR j IN SELECT jobid FROM cron.job WHERE jobname='geofield-preview-materialize-v1' AND username='postgres' AND database=current_database() LOOP
   PERFORM cron.alter_job(j.jobid,active:=false);
  END LOOP;
  BEGIN
   PERFORM set_config('geofield.project_ref','mujwsfhkocsuuahlrssn',true);
   PERFORM set_config('geofield.trigger_org',org::text,true);PERFORM set_config('geofield.trigger_actor',actor::text,true);
   SELECT * INTO policy FROM public.operation_automation_settings WHERE org_id=org;
   IF policy.version=16 AND policy.periodic_enabled AND policy.delegated_actor_id=actor
    AND policy.change_reason='PILOTO 7L-F pagina vacia: habilitar' THEN
    PERFORM public.write_operation_automation_settings(org,actor,'7f0e0000-0000-4000-8000-000000000003',
     '{"action":"disable","expected_version":"16","reason":"PILOTO 7L-F pagina vacia: cierre"}'::jsonb);
   END IF;
   SELECT * INTO policy FROM public.operation_automation_settings WHERE org_id=org;
   IF policy.version=17 AND NOT policy.periodic_enabled AND policy.delegated_actor_id=actor
    AND policy.change_reason='PILOTO 7L-F pagina vacia: cierre' THEN
    PERFORM public.write_operation_automation_settings(org,actor,'7f0e0000-0000-4000-8000-000000000004',
     '{"action":"configure","expected_version":"17","reason":"PILOTO 7L-F pagina vacia: retirar delegado","delegated_actor_id":null,"delegation_expires_at":null,"min_cycle_interval_seconds":300,"max_cycles_per_hour":1,"max_candidates_per_cycle":1,"max_materializations_per_utc_day":1}'::jsonb);
   END IF;
  EXCEPTION WHEN OTHERS THEN
   -- Preserve the durable global/organization stop. Never bypass owner authorization.
   RAISE WARNING 'empty_page_policy_cleanup_requires_review';
  END;
 END IF;
 FOR j IN SELECT jobid FROM cron.job WHERE jobname='geofield-preview-empty-page-stop-v1' AND username='postgres' AND database=current_database() LOOP
  PERFORM cron.alter_job(j.jobid,active:=false);
 END LOOP;
END;
$cleanup$||' END IF; END $watch$;';
 watch_id:=cron.schedule_in_database('geofield-preview-empty-page-stop-v1','5 seconds',watch_command,current_database(),NULL,false);
 IF NOT EXISTS(SELECT 1 FROM cron.job WHERE jobid=watch_id AND NOT active AND database=current_database() AND username='postgres'
  AND schedule='5 seconds' AND command=watch_command AND nodename='localhost' AND nodeport=current_setting('port')::integer)
 THEN RAISE EXCEPTION 'empty_page_stop_postcondition' USING ERRCODE='55000'; END IF;
 PERFORM cron.alter_job(watch_id,active:=true);PERFORM cron.alter_job(main_id,active:=true);
 RAISE NOTICE 'empty_page_window start=% deadline=% main_id=% watch_id=%',opened,deadline,main_id,watch_id;
END $start$;
COMMIT;
