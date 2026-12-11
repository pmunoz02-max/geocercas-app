-- REVIEW ONLY. Stops new observation; preserves all snapshots and activation boundary.
BEGIN;
SET LOCAL lock_timeout='2s';
LOCK TABLE public.geofences IN SHARE ROW EXCLUSIVE MODE;
UPDATE operation_coverage_history_private.activation SET stopped_at=pg_catalog.clock_timestamp()
WHERE singleton AND stopped_at IS NULL;
DROP TRIGGER zz_operation_geofence_history_capture ON public.geofences;
DROP TRIGGER operation_geofence_history_no_truncate ON public.geofences;
DROP FUNCTION operation_coverage_history_private.capture_geofence_change();
-- No table/history deletion. Reactivation requires a separate reviewed migration.
COMMIT;
