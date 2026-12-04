-- Recovery stop: only the exact two probe jobs, no dropping or history deletion.
BEGIN;SET LOCAL statement_timeout='15s';SET LOCAL lock_timeout='2s';SET LOCAL search_path='';
DO $$ DECLARE c record;j record;expected text;
BEGIN
 IF current_user<>'postgres' OR session_user<>'postgres' OR current_database()<>'postgres'
 THEN RAISE EXCEPTION 'timeout_probe_stop_identity' USING ERRCODE='42501'; END IF;
 SELECT * INTO STRICT c FROM operation_automation_trigger_private.timeout_probe_config WHERE singleton;
 FOR j IN SELECT * FROM cron.job WHERE jobid IN(c.probe_job_id,c.stop_job_id) ORDER BY jobid LOOP
  expected:=CASE WHEN j.jobid=c.probe_job_id THEN c.probe_command_sha256 ELSE c.stop_command_sha256 END;
  IF j.jobname IS DISTINCT FROM (CASE WHEN j.jobid=c.probe_job_id THEN 'geofield-preview-timeout-probe-v1' ELSE 'geofield-preview-timeout-stop-v1' END)
  OR j.username<>'postgres' OR j.database<>current_database() OR encode(sha256(convert_to(j.command,'UTF8')),'hex')<>expected
  THEN RAISE EXCEPTION 'timeout_probe_recovery_metadata_changed' USING ERRCODE='55000'; END IF;
  PERFORM cron.alter_job(j.jobid,active:=false);
 END LOOP;
END $$;COMMIT;
