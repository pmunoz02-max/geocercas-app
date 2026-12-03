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
