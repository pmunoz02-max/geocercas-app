-- REVIEW ONLY. Removes the read RPC, preserves observation hooks and all history.
BEGIN;
SET LOCAL lock_timeout='2s';
DROP FUNCTION public.read_geofence_history(uuid,uuid,uuid,timestamptz);
COMMIT;
