-- Stop/recovery only, scoped to the two named Preview pilot jobs. No history deletion.
BEGIN;SET LOCAL statement_timeout='15s';SET LOCAL lock_timeout='2s';SET LOCAL search_path='';
DO $$ DECLARE j record;BEGIN
 IF current_user<>'postgres' OR session_user<>'postgres' OR current_database()<>'postgres'
 THEN RAISE EXCEPTION 'pilot_stop_identity' USING ERRCODE='42501'; END IF;
 FOR j IN SELECT jobid FROM cron.job WHERE jobname IN ('geofield-preview-materialize-v1','geofield-preview-materialize-pilot-stop-v1')
  AND username='postgres' AND database=current_database() ORDER BY jobid LOOP
  PERFORM cron.alter_job(j.jobid,active:=false);
 END LOOP;
END $$;
COMMIT;
