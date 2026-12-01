-- Preview-only reversal: removes only the two functions added by7K-A; preserves all history.
BEGIN;
SET LOCAL lock_timeout='5s'; SET LOCAL statement_timeout='30s';
DROP FUNCTION public.read_operation_automation_occurrence_candidates(uuid,uuid,jsonb,integer);
DROP FUNCTION operation_automation_private.occurrence_candidates_page(uuid,uuid,timestamptz,uuid,integer);
NOTIFY pgrst,'reload schema';
COMMIT;
