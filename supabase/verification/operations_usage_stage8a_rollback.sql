-- REVIEW ONLY: remove only the Stage 8A aggregate reader. No domain data changes.
BEGIN;
SET LOCAL lock_timeout='2s';
DROP FUNCTION public.read_operations_usage(uuid,uuid,integer);
NOTIFY pgrst,'reload schema';
COMMIT;
