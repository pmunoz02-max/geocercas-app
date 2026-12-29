-- Prepared only. Apply only with explicit Preview authorization and API flag OFF.
BEGIN;
UPDATE gps_ingestion_private.org_policy SET enabled=false;
REVOKE EXECUTE ON FUNCTION public.ingest_tracker_observation_preview(text,jsonb) FROM service_role;
NOTIFY pgrst,'reload schema';
COMMIT;
-- Original positions, receipts and events remain. No automatic retry/fallback.
