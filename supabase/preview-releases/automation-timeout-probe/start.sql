-- REVIEW ONLY: bounded infrastructure timeout probe, ONLY Preview mujwsfhkocsuuahlrssn.
-- Deliberate pg_sleep cancellation; no business runner, delegation or domain writes.
BEGIN ISOLATION LEVEL SERIALIZABLE;
SET LOCAL statement_timeout='15s'; SET LOCAL lock_timeout='2s'; SET LOCAL search_path='';
DO $$ BEGIN
 IF current_user<>'postgres' OR session_user<>'postgres' OR current_database()<>'postgres'
 THEN RAISE EXCEPTION 'timeout_probe_identity' USING ERRCODE='42501'; END IF;
 IF NOT pg_try_advisory_xact_lock(71060,1) THEN RAISE EXCEPTION 'timeout_probe_busy' USING ERRCODE='55P03'; END IF;
 IF operation_automation_trigger_private.scheduler_state()<>'{"installed":true,"active":false,"verified":true}'::jsonb
 THEN RAISE EXCEPTION 'timeout_probe_scheduler_state' USING ERRCODE='55000'; END IF;
 LOCK TABLE operation_automation_trigger_private.control,operation_automation_trigger_private.organizations,public.operation_automation_settings IN SHARE MODE;
 IF EXISTS(SELECT 1 FROM operation_automation_trigger_private.control WHERE enabled)
 OR EXISTS(SELECT 1 FROM operation_automation_trigger_private.organizations WHERE admitted)
 OR EXISTS(SELECT 1 FROM public.operation_automation_settings WHERE periodic_enabled OR delegated_actor_id IS NOT NULL)
 OR EXISTS(SELECT 1 FROM public.operation_automation_cycles WHERE status='running')
 THEN RAISE EXCEPTION 'timeout_probe_requires_closed_controls' USING ERRCODE='55000'; END IF;
 IF to_regclass('operation_automation_trigger_private.timeout_probe_config') IS NOT NULL
 OR EXISTS(SELECT 1 FROM cron.job WHERE jobname IN ('geofield-preview-timeout-probe-v1','geofield-preview-timeout-stop-v1'))
 THEN RAISE EXCEPTION 'timeout_probe_exists_use_recovery' USING ERRCODE='55000'; END IF;
END $$;
CREATE TABLE operation_automation_trigger_private.timeout_probe_config (
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
 project_ref text NOT NULL CHECK(project_ref='mujwsfhkocsuuahlrssn'),
 probe_id uuid NOT NULL DEFAULT gen_random_uuid(),
 opened_at timestamptz NOT NULL,
 target_slot timestamptz NOT NULL,
 deadline timestamptz NOT NULL,
 probe_job_id bigint NOT NULL,stop_job_id bigint NOT NULL,
 probe_command_sha256 text NOT NULL,stop_command_sha256 text NOT NULL
);
CREATE TABLE operation_automation_trigger_private.timeout_probe_marker (
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
 attempted_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
ALTER TABLE operation_automation_trigger_private.timeout_probe_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE operation_automation_trigger_private.timeout_probe_marker ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE operation_automation_trigger_private.timeout_probe_config,operation_automation_trigger_private.timeout_probe_marker FROM PUBLIC,anon,authenticated,service_role;
DO $install$
DECLARE opened timestamptz:=clock_timestamp();slot timestamptz;deadline timestamptz;
 probe_command text;stop_command text;probe_id bigint;stop_id bigint;
BEGIN
 slot:=date_trunc('minute',opened)+interval '1 minute';deadline:=opened+interval '3 minutes';
 probe_command:=format($command$
SET statement_timeout='15s'; SET lock_timeout='2s';
DO $probe$
BEGIN
 IF current_user<>'postgres' OR session_user<>'postgres' OR current_database()<>'postgres'
 THEN RAISE EXCEPTION 'timeout_probe_execution_identity' USING ERRCODE='42501'; END IF;
 -- Exactly one eligible cron minute. A delayed start skips instead of retrying sleep.
 IF date_trunc('minute',clock_timestamp())=%L::timestamptz AND clock_timestamp()<%L::timestamptz
 THEN
  INSERT INTO operation_automation_trigger_private.timeout_probe_marker(singleton) VALUES(true);
  PERFORM pg_sleep(20);
 END IF;
END $probe$;
$command$,slot,slot+interval '25 seconds');
 probe_id:=cron.schedule_in_database('geofield-preview-timeout-probe-v1','* * * * *',probe_command,current_database(),NULL,false);
 stop_command:=format($command$
SET statement_timeout='5s'; SET lock_timeout='1s';
DO $stop$
BEGIN
 IF current_user<>'postgres' OR session_user<>'postgres' OR current_database()<>'postgres'
 THEN RAISE EXCEPTION 'timeout_probe_stop_identity' USING ERRCODE='42501'; END IF;
 IF clock_timestamp()>=%L::timestamptz OR EXISTS(SELECT 1 FROM cron.job_run_details WHERE jobid=%s AND start_time>=%L::timestamptz AND end_time IS NOT NULL)
 THEN
  PERFORM cron.alter_job(%s,active:=false);
  PERFORM cron.alter_job((SELECT jobid FROM cron.job WHERE jobname='geofield-preview-timeout-stop-v1' AND username='postgres' AND database=current_database()),active:=false);
 END IF;
END $stop$;
$command$,deadline,probe_id,opened,probe_id);
 stop_id:=cron.schedule_in_database('geofield-preview-timeout-stop-v1','5 seconds',stop_command,current_database(),NULL,false);
 INSERT INTO operation_automation_trigger_private.timeout_probe_config(project_ref,opened_at,target_slot,deadline,probe_job_id,stop_job_id,probe_command_sha256,stop_command_sha256)
 VALUES('mujwsfhkocsuuahlrssn',opened,slot,deadline,probe_id,stop_id,
 encode(sha256(convert_to(probe_command,'UTF8')),'hex'),encode(sha256(convert_to(stop_command,'UTF8')),'hex'));
 IF (SELECT count(*) FROM cron.job WHERE jobid IN(probe_id,stop_id) AND NOT active AND username='postgres' AND database=current_database() AND nodename='localhost' AND nodeport=current_setting('port')::integer)<>2
 THEN RAISE EXCEPTION 'timeout_probe_job_metadata' USING ERRCODE='55000'; END IF;
 PERFORM cron.alter_job(stop_id,active:=true);PERFORM cron.alter_job(probe_id,active:=true);
END $install$;
COMMIT;
