-- Conservative stop after installation, with or without existing tombstones.
-- No deletion of permanent keys, restoration of withdrawn GPS, or permissive grants.
BEGIN;
UPDATE gps_privacy_private.installation_state SET block_all=true;
UPDATE gps_ingestion_private.org_policy SET enabled=false WHERE enabled;
NOTIFY pgrst,'reload schema';
COMMIT;
