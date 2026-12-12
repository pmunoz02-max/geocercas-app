-- REVIEW ONLY. Separate approval remotely. Retains every source/capture/history and previous GPS reader.
BEGIN;
SET LOCAL lock_timeout='2s';SET LOCAL statement_timeout='15s';
DROP FUNCTION public.read_gps_observed_crew_context(uuid,uuid,uuid,integer);
DROP FUNCTION public.read_user_observed_crews(uuid,uuid,uuid,timestamptz);
DROP FUNCTION public.read_crew_membership_history(uuid,uuid,uuid,timestamptz);
COMMIT;
