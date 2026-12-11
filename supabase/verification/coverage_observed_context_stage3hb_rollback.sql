-- REVIEW ONLY. Separate approval required. Removes only the two 3H-B readers.
-- No CASCADE: unexpected dependencies abort. Capture hooks/history remain intact.
BEGIN;
SET LOCAL lock_timeout='2s';
SET LOCAL statement_timeout='15s';
DROP FUNCTION public.read_assignment_observed_context(uuid,uuid,uuid,timestamptz);
DROP FUNCTION public.read_geofence_reference_history(uuid,uuid,uuid,timestamptz);
COMMIT;
