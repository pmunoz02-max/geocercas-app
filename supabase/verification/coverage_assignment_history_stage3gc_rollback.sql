-- REVIEW ONLY. Retire only the reader; preserve all history and active capture.
BEGIN;
SET LOCAL lock_timeout='2s';SET LOCAL statement_timeout='15s';
DROP FUNCTION public.read_assignment_history(uuid,uuid,uuid,timestamptz);
COMMIT;
