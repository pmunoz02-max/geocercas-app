-- REVIEW ONLY. Separate authorization. Retain all versions and other history capture.
BEGIN;
SET LOCAL lock_timeout='2s';SET LOCAL statement_timeout='15s';
LOCK TABLE public.geofences IN SHARE ROW EXCLUSIVE MODE;
UPDATE operation_geofence_reference_private.activation SET stopped_at=pg_catalog.clock_timestamp() WHERE singleton AND stopped_at IS NULL;
DROP TRIGGER zz_operation_geofence_reference_capture ON public.geofences;
DROP TRIGGER operation_geofence_reference_source_no_truncate ON public.geofences;
-- Do not remove geometry/assignment hooks, private helpers or recorded versions.
COMMIT;
