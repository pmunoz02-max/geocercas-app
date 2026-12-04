-- REVIEW ONLY. Removes only the new diagnostic endpoint; preserves cron and data.
BEGIN;
SET LOCAL lock_timeout='2s'; SET LOCAL statement_timeout='15s';
DROP FUNCTION public.read_operation_automation_health(uuid,uuid);
NOTIFY pgrst,'reload schema';
COMMIT;
