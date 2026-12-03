-- Separate rollback, not part of installation authorization. Never delete run history.
BEGIN ISOLATION LEVEL SERIALIZABLE; SET LOCAL lock_timeout='2s';SET LOCAL statement_timeout='15s';SET LOCAL search_path='';
DO $$ BEGIN
 IF current_user<>'postgres' OR session_user<>'postgres' OR current_database()<>'postgres'
 THEN RAISE EXCEPTION 'scheduler_rollback_identity' USING ERRCODE='42501'; END IF;
 IF NOT pg_try_advisory_xact_lock(71060,1) THEN RAISE EXCEPTION 'scheduler_runner_busy' USING ERRCODE='55P03'; END IF;
END $$;
LOCK TABLE cron.job IN ACCESS SHARE MODE;
LOCK TABLE operation_automation_trigger_private.control,operation_automation_trigger_private.organizations IN SHARE MODE;
DO $$ DECLARE j record;BEGIN
 IF EXISTS(SELECT 1 FROM operation_automation_trigger_private.control WHERE enabled)
 OR EXISTS(SELECT 1 FROM operation_automation_trigger_private.organizations WHERE admitted)
 OR EXISTS(SELECT 1 FROM public.operation_automation_settings WHERE periodic_enabled)
 OR EXISTS(SELECT 1 FROM public.operation_automation_cycles WHERE status='running')
 THEN RAISE EXCEPTION 'scheduler_rollback_requires_disabled_controls' USING ERRCODE='55000'; END IF;
 IF (SELECT count(*) FROM cron.job WHERE jobname='geofield-preview-materialize-v1')<>1
 OR operation_automation_trigger_private.scheduler_state()<>'{"installed":true,"active":false,"verified":true}'::jsonb
 OR md5(replace(pg_get_functiondef('operation_automation_trigger_private.scheduler_state()'::regprocedure),chr(13)||chr(10),chr(10)))<>'48619eb481b5a0e6131188091f4c9b6d'
 THEN RAISE EXCEPTION 'scheduler_rollback_conflict' USING ERRCODE='55000'; END IF;
 SELECT * INTO STRICT j FROM cron.job WHERE jobname='geofield-preview-materialize-v1';
 IF EXISTS(SELECT 1 FROM cron.job_run_details WHERE jobid=j.jobid)
 THEN RAISE EXCEPTION 'scheduler_rollback_history_requires_review' USING ERRCODE='55000'; END IF;
 IF NOT cron.unschedule(j.jobid) THEN RAISE EXCEPTION 'scheduler_rollback_failed'; END IF;
END $$;
CREATE OR REPLACE FUNCTION operation_automation_trigger_private.scheduler_state() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path='' AS $$
DECLARE n integer:=0;a boolean:=false;v boolean:=false;
 expected text:='SET statement_timeout=''15s''; SET lock_timeout=''2s''; SET geofield.project_ref=''mujwsfhkocsuuahlrssn''; SELECT operation_automation_trigger_private.run_tick();';
BEGIN
 IF to_regclass('cron.job') IS NOT NULL THEN
  EXECUTE 'SELECT count(*),coalesce(bool_or(active),false),count(*)=1 AND coalesce(bool_and(database=current_database() AND username=''postgres'' AND schedule=''* * * * *'' AND command=$1),false) FROM cron.job WHERE jobname=''geofield-preview-materialize-v1'''
  INTO n,a,v USING expected;
 END IF;
 RETURN jsonb_build_object('installed',n>0,'active',a,'verified',v);
END $$;
COMMIT;
