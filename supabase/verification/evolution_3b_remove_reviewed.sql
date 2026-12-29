-- Physical removal ONLY before use and after removing API consumer/flag.
BEGIN;
DO $guard$ DECLARE t text;n bigint;BEGIN
 FOREACH t IN ARRAY ARRAY['org_policy','tracker_policy','receipts','cursor_state','fence_state'] LOOP
  EXECUTE format('SELECT count(*) FROM gps_ingestion_private.%I',t) INTO n;
  IF n<>0 THEN RAISE EXCEPTION 'gps_data_or_configuration_present_use_logical_stop' USING ERRCODE='55000';END IF;
 END LOOP;
 IF EXISTS(SELECT 1 FROM public.tracker_geofence_events WHERE gps_receipt_id IS NOT NULL) THEN RAISE EXCEPTION 'gps_events_present' USING ERRCODE='55000';END IF;
 IF EXISTS(SELECT 1 FROM pg_proc p WHERE p.oid<>'public.ingest_tracker_observation_preview(text,jsonb)'::regprocedure AND p.prosrc LIKE '%ingest_tracker_observation_preview%') THEN RAISE EXCEPTION 'gps_consumer_present' USING ERRCODE='55000';END IF;
END $guard$;
DROP FUNCTION public.ingest_tracker_observation_preview(text,jsonb) RESTRICT;
DROP FUNCTION gps_ingestion_private.measure_fence(public.geofences,extensions.geometry) RESTRICT;
DROP INDEX public.gps_event_receipt_fence_type_uq;
ALTER TABLE public.tracker_geofence_events DROP COLUMN gps_receipt_id RESTRICT,DROP COLUMN gps_position_id RESTRICT,DROP COLUMN gps_recorded_at RESTRICT,DROP COLUMN gps_rule RESTRICT,DROP COLUMN gps_context_hash RESTRICT;
DROP TABLE gps_ingestion_private.fence_state RESTRICT;
DROP TABLE gps_ingestion_private.cursor_state RESTRICT;
DROP TABLE gps_ingestion_private.receipts RESTRICT;
DROP TABLE gps_ingestion_private.tracker_policy RESTRICT;
DROP TABLE gps_ingestion_private.org_policy RESTRICT;
DROP SCHEMA gps_ingestion_private RESTRICT;
NOTIFY pgrst,'reload schema';
COMMIT;
-- No CASCADE or DELETE. Dynamic SQL/HTTP consumers require operator confirmation.
