-- Conservative rollback: never restore unguarded writes or delete evidence.
BEGIN;
UPDATE gps_privacy_private.installation_state SET block_all=true;
UPDATE gps_ingestion_private.org_policy SET enabled=false WHERE enabled;
REVOKE EXECUTE ON FUNCTION public.ingest_tracker_observation_preview(text,jsonb) FROM service_role;
NOTIFY pgrst,'reload schema';
COMMIT;
