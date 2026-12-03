-- REVIEW ONLY: first infrastructure pilot. ONLY Preview mujwsfhkocsuuahlrssn.
-- NO delegation, global control, organization admission, domain work or report generation.
BEGIN ISOLATION LEVEL SERIALIZABLE;
SET LOCAL statement_timeout='15s';SET LOCAL lock_timeout='2s';SET LOCAL search_path='';
DO $pilot$
DECLARE main_id bigint;stop_id bigint;opened timestamptz:=clock_timestamp();deadline timestamptz;
 stop_command text;
BEGIN
 IF current_user<>'postgres' OR session_user<>'postgres' OR current_database()<>'postgres'
 THEN RAISE EXCEPTION 'pilot_identity' USING ERRCODE='42501'; END IF;
 IF NOT pg_try_advisory_xact_lock(71060,1) THEN RAISE EXCEPTION 'pilot_busy' USING ERRCODE='55P03'; END IF;
 IF operation_automation_trigger_private.scheduler_state()<>'{"installed":true,"active":false,"verified":true}'::jsonb
 OR md5(replace(pg_get_functiondef('operation_automation_trigger_private.run_tick()'::regprocedure),chr(13)||chr(10),chr(10)))<>'718250f1a53f95de6b176a1f495d10e6'
 OR md5(replace(pg_get_functiondef('operation_automation_trigger_private.scheduler_state()'::regprocedure),chr(13)||chr(10),chr(10)))<>'48619eb481b5a0e6131188091f4c9b6d'
 THEN RAISE EXCEPTION 'pilot_installation_changed' USING ERRCODE='55000'; END IF;
 LOCK TABLE operation_automation_trigger_private.control,operation_automation_trigger_private.organizations IN SHARE MODE;
 IF EXISTS(SELECT 1 FROM operation_automation_trigger_private.control)
 OR EXISTS(SELECT 1 FROM operation_automation_trigger_private.organizations)
 OR EXISTS(SELECT 1 FROM operation_automation_trigger_private.ticks)
 OR EXISTS(SELECT 1 FROM public.operation_automation_settings WHERE periodic_enabled OR delegated_actor_id IS NOT NULL)
 OR EXISTS(SELECT 1 FROM public.operation_automation_cycles WHERE status='running')
 THEN RAISE EXCEPTION 'pilot_requires_empty_disabled_controls' USING ERRCODE='55000'; END IF;
 SELECT jobid INTO STRICT main_id FROM cron.job WHERE jobname='geofield-preview-materialize-v1';
 IF EXISTS(SELECT 1 FROM cron.job_run_details WHERE jobid=main_id)
 OR EXISTS(SELECT 1 FROM cron.job WHERE jobname='geofield-preview-materialize-pilot-stop-v1')
 THEN RAISE EXCEPTION 'pilot_already_started_use_recovery' USING ERRCODE='55000'; END IF;
 deadline:=opened+interval '3 minutes';
 -- The independent stop job owns its deadline in durable cron metadata.
 -- It disables both jobs after any finished attempt, or on/after the deadline.
 stop_command:=format($command$
SET statement_timeout='5s'; SET lock_timeout='1s';
DO $stop$
BEGIN
 IF current_user<>'postgres' OR session_user<>'postgres' OR current_database()<>'postgres'
 THEN RAISE EXCEPTION 'pilot_stop_identity' USING ERRCODE='42501'; END IF;
 IF clock_timestamp()>=%L::timestamptz OR EXISTS(
  SELECT 1 FROM cron.job_run_details WHERE jobid=%s AND start_time>=%L::timestamptz AND end_time IS NOT NULL
 ) THEN
  IF EXISTS(SELECT 1 FROM cron.job WHERE jobid=%s AND jobname='geofield-preview-materialize-v1' AND username='postgres' AND database=current_database())
  THEN PERFORM cron.alter_job(%s,active:=false); END IF;
  PERFORM cron.alter_job((SELECT jobid FROM cron.job WHERE jobname='geofield-preview-materialize-pilot-stop-v1' AND username='postgres' AND database=current_database()),active:=false);
 END IF;
END $stop$;
$command$,deadline,main_id,opened,main_id,main_id);
 stop_id:=cron.schedule_in_database('geofield-preview-materialize-pilot-stop-v1','5 seconds',stop_command,current_database(),NULL,false);
 IF NOT EXISTS(SELECT 1 FROM cron.job WHERE jobid=stop_id AND NOT active AND username='postgres' AND database=current_database()
  AND nodename='localhost' AND nodeport=current_setting('port')::integer AND schedule='5 seconds' AND command=stop_command)
 THEN RAISE EXCEPTION 'pilot_stop_postcondition' USING ERRCODE='55000'; END IF;
 PERFORM cron.alter_job(stop_id,active:=true);
 PERFORM cron.alter_job(main_id,active:=true);
 IF operation_automation_trigger_private.scheduler_state()<>'{"installed":true,"active":true,"verified":true}'::jsonb
 THEN RAISE EXCEPTION 'pilot_start_postcondition' USING ERRCODE='55000'; END IF;
 RAISE NOTICE 'pilot_window start=% deadline=% main_id=% stop_id=%',opened,deadline,main_id,stop_id;
END $pilot$;
COMMIT;
