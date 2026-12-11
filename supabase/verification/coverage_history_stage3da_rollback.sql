-- REVIEW ONLY. Empty foundation only. Never discard geometry history.
BEGIN;
SET LOCAL lock_timeout='2s';
LOCK TABLE public.operation_geofence_versions IN ACCESS EXCLUSIVE MODE;
DO $$ BEGIN IF EXISTS(SELECT 1 FROM public.operation_geofence_versions) THEN RAISE EXCEPTION 'geofence_history_present';END IF;END $$;
DROP TABLE public.operation_geofence_versions;
DROP FUNCTION operation_coverage_history_private.prepare_version();
DROP FUNCTION operation_coverage_history_private.immutable_version();
DROP SCHEMA operation_coverage_history_private;
COMMIT;
