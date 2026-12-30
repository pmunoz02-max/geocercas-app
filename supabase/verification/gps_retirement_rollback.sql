-- Safe removal BEFORE first retirement only. Never remove anti-replay evidence.
BEGIN;
SET LOCAL lock_timeout='2s';
DO $pre$ BEGIN
 IF current_user<>'postgres' OR current_setting('geofield.preview_project_ref',true) IS DISTINCT FROM 'mujwsfhkocsuuahlrssn' OR current_setting('geofield.retirement_consumers_removed',true) IS DISTINCT FROM 'yes' THEN RAISE EXCEPTION 'reviewed_preview_consumer_removal_required';END IF;
 IF EXISTS(SELECT 1 FROM gps_retirement_private.samples) OR EXISTS(SELECT 1 FROM gps_retirement_private.batches) THEN RAISE EXCEPTION 'retirement_keys_must_survive' USING ERRCODE='55000';END IF;
 IF EXISTS(SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname NOT IN('pg_catalog','information_schema','gps_retirement_private') AND p.proname NOT IN('read_tracker_withdrawal_preview','ingest_tracker_observation_preview') AND p.prosrc~*'gps_retirement_private|read_tracker_withdrawal_preview') THEN RAISE EXCEPTION 'retirement_consumer_still_present';END IF;
END $pre$;
DO $restore$ DECLARE x record;s text;BEGIN
 SELECT original_rpc INTO STRICT s FROM gps_retirement_private.installation;EXECUTE s;
 FOR x IN SELECT * FROM gps_privacy_private.protected_stores LOOP EXECUTE format('DROP TRIGGER gps_retirement_store ON %I.%I',x.schema_name,x.table_name);END LOOP;
END $restore$;
DROP TRIGGER gps_retirement_delete ON public.tracker_positions;
DROP TRIGGER gps_retirement_delete ON gps_ingestion_private.receipts;
DROP TRIGGER gps_retirement_receipt ON gps_ingestion_private.receipts;
DROP FUNCTION public.read_tracker_withdrawal_preview(text,jsonb) RESTRICT;
DROP TABLE gps_retirement_private.samples RESTRICT;
DROP TABLE gps_retirement_private.batches RESTRICT;
DROP TABLE gps_retirement_private.identity_key RESTRICT;
DROP TABLE gps_retirement_private.installation RESTRICT;
DO $functions$ DECLARE f record;BEGIN
 FOR f IN SELECT oid::regprocedure::text AS signature FROM pg_proc WHERE pronamespace='gps_retirement_private'::regnamespace LOOP EXECUTE 'DROP FUNCTION '||f.signature||' RESTRICT';END LOOP;
END $functions$;
DROP SCHEMA gps_retirement_private RESTRICT;
NOTIFY pgrst,'reload schema';
COMMIT;
