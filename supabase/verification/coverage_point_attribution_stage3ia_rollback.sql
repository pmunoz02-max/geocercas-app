-- REVIEW ONLY. Separate authorization required. Retains every source, history and previous reader.
BEGIN;
SET LOCAL lock_timeout='2s';SET LOCAL statement_timeout='15s';
DROP FUNCTION public.read_gps_observed_attribution(uuid,uuid,uuid,integer);
COMMIT;
