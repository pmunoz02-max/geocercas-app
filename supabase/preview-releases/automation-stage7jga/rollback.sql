-- REVIEW ONLY: removes only the new reader/helper/index. Preserves all history.
BEGIN;
SET LOCAL lock_timeout='5s'; SET LOCAL statement_timeout='30s';
DROP FUNCTION public.read_operation_automation_occurrences(uuid,uuid,uuid,uuid,jsonb,integer);
DROP FUNCTION operation_automation_private.occurrence_history_document(public.operation_automation_occurrences);
DROP INDEX public.operation_automation_occurrences_rule_history_idx;
NOTIFY pgrst,'reload schema';
COMMIT;
