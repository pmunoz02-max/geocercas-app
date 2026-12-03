-- REVIEW ONLY 7L-F-D. ONLY Preview mujwsfhkocsuuahlrssn.
-- Creates the reserved job INACTIVE atomically; never calls the runner.
BEGIN ISOLATION LEVEL SERIALIZABLE;
SET LOCAL lock_timeout='2s'; SET LOCAL statement_timeout='15s';
SET LOCAL search_path='';
DO $$ BEGIN
 IF current_user<>'postgres' OR session_user<>'postgres' OR current_database()<>'postgres'
 THEN RAISE EXCEPTION 'scheduler_install_identity' USING ERRCODE='42501'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_extension WHERE extname='pg_cron' AND extversion='1.6.4')
 OR current_setting('server_version_num')::integer NOT BETWEEN 170000 AND 179999
 OR current_setting('cron.database_name',true) IS DISTINCT FROM current_database()
 OR current_setting('cron.host',true) IS DISTINCT FROM 'localhost'
 OR current_setting('cron.use_background_workers',true) IS DISTINCT FROM 'off'
 OR current_setting('cron.log_run',true) IS DISTINCT FROM 'on'
 THEN RAISE EXCEPTION 'scheduler_environment_changed' USING ERRCODE='55000'; END IF;
 IF to_regprocedure('cron.schedule_in_database(text,text,text,text,text,boolean)') IS NULL
 THEN RAISE EXCEPTION 'scheduler_inactive_create_unavailable' USING ERRCODE='55000'; END IF;
 IF md5(replace(pg_get_functiondef('operation_automation_trigger_private.run_tick()'::regprocedure),chr(13)||chr(10),chr(10)))<>'718250f1a53f95de6b176a1f495d10e6'
 OR md5(replace(pg_get_functiondef('public.read_operation_automation_trigger(uuid,uuid,text,uuid,timestamptz,timestamptz,integer)'::regprocedure),chr(13)||chr(10),chr(10)))<>'8b5885584509fd814305344d2174cc28'
 THEN RAISE EXCEPTION 'scheduler_dependencies_changed' USING ERRCODE='55000'; END IF;
 -- A replay may contain the exact D helper; reject any other definition.
 IF md5(replace(pg_get_functiondef('operation_automation_trigger_private.scheduler_state()'::regprocedure),chr(13)||chr(10),chr(10))) NOT IN ('ac63c7203adf5b77e8a633be7be12495','48619eb481b5a0e6131188091f4c9b6d')
 THEN RAISE EXCEPTION 'scheduler_reader_changed' USING ERRCODE='55000'; END IF;
END $$;
-- Serialize installers with run_tick; SERIALIZABLE rejects a concurrent catalog upsert.
DO $$ BEGIN
 IF NOT pg_try_advisory_xact_lock(71060,1) THEN RAISE EXCEPTION 'scheduler_runner_busy' USING ERRCODE='55P03'; END IF;
END $$;
LOCK TABLE cron.job IN ACCESS SHARE MODE;
LOCK TABLE operation_automation_trigger_private.control,operation_automation_trigger_private.organizations IN SHARE MODE;
DO $$ DECLARE j record;job_id bigint;
 expected text:='SET statement_timeout=''15s''; SET lock_timeout=''2s''; SET geofield.project_ref=''mujwsfhkocsuuahlrssn''; SELECT operation_automation_trigger_private.run_tick();';
BEGIN
 IF EXISTS(SELECT 1 FROM operation_automation_trigger_private.control WHERE enabled)
 OR EXISTS(SELECT 1 FROM operation_automation_trigger_private.organizations WHERE admitted)
 OR EXISTS(SELECT 1 FROM public.operation_automation_settings WHERE periodic_enabled)
 OR EXISTS(SELECT 1 FROM public.operation_automation_cycles WHERE status='running')
 THEN RAISE EXCEPTION 'scheduler_install_requires_disabled_controls' USING ERRCODE='55000'; END IF;
 IF (SELECT count(*) FROM cron.job WHERE jobname='geofield-preview-materialize-v1')>1
 THEN RAISE EXCEPTION 'scheduler_name_collision' USING ERRCODE='55000'; END IF;
 SELECT * INTO j FROM cron.job WHERE jobname='geofield-preview-materialize-v1';
 IF FOUND THEN
  IF j.active OR j.database<>current_database() OR j.username<>'postgres' OR j.schedule<>'* * * * *'
  OR j.command<>expected OR j.nodename<>'localhost' OR j.nodeport<>current_setting('port')::integer
  THEN RAISE EXCEPTION 'scheduler_existing_job_conflict' USING ERRCODE='55000'; END IF;
  job_id:=j.jobid;
 ELSE
  -- NULL username means the current installer (postgres), not impersonation.
  -- active=false is passed to the extension at creation, never enabled then disabled.
  job_id:=cron.schedule_in_database('geofield-preview-materialize-v1','* * * * *',expected,current_database(),NULL,false);
 END IF;
 IF EXISTS(SELECT 1 FROM cron.job_run_details WHERE jobid=job_id)
 THEN RAISE EXCEPTION 'scheduler_has_execution_history' USING ERRCODE='55000'; END IF;
 IF NOT EXISTS(SELECT 1 FROM cron.job WHERE jobid=job_id AND NOT active AND username='postgres'
  AND database=current_database() AND nodename='localhost' AND nodeport=current_setting('port')::integer
  AND command=expected AND schedule='* * * * *')
 THEN RAISE EXCEPTION 'scheduler_inactive_postcondition' USING ERRCODE='55000'; END IF;
END $$;
CREATE OR REPLACE FUNCTION operation_automation_trigger_private.scheduler_state() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path='' AS $$
DECLARE n integer:=0;a boolean:=false;v boolean:=false;
 expected text:='SET statement_timeout=''15s''; SET lock_timeout=''2s''; SET geofield.project_ref=''mujwsfhkocsuuahlrssn''; SELECT operation_automation_trigger_private.run_tick();';
BEGIN
 IF to_regclass('cron.job') IS NOT NULL THEN
  EXECUTE 'SELECT count(*),coalesce(bool_or(active),false),count(*)=1 AND coalesce(bool_and(database=current_database() AND username=''postgres'' AND schedule=''* * * * *'' AND command=$1 AND nodename=''localhost'' AND nodeport=current_setting(''port'')::integer),false) FROM cron.job WHERE jobname=''geofield-preview-materialize-v1'''
  INTO n,a,v USING expected;
  v:=v AND coalesce(current_setting('cron.database_name',true)=current_database(),false)
      AND coalesce(current_setting('cron.host',true)='localhost',false)
      AND coalesce(current_setting('cron.use_background_workers',true)='off',false)
      AND coalesce(current_setting('cron.log_run',true)='on',false)
      AND EXISTS(SELECT 1 FROM pg_extension WHERE extname='pg_cron' AND extversion='1.6.4');
 END IF;
 RETURN jsonb_build_object('installed',n>0,'active',a,'verified',v);
END $$;

DO $$ BEGIN
 IF operation_automation_trigger_private.scheduler_state()<>'{"installed":true,"active":false,"verified":true}'::jsonb
 THEN RAISE EXCEPTION 'scheduler_read_postcondition' USING ERRCODE='55000'; END IF;
END $$;
COMMIT;
