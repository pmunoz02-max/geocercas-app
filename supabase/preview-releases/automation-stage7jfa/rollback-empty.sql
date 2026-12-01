-- REVIEW ONLY. Refuses any occurrence history; never deletes prior schedules or rules.
BEGIN;
SET LOCAL lock_timeout='5s'; SET LOCAL statement_timeout='30s';
LOCK TABLE public.operation_automation_occurrences IN ACCESS EXCLUSIVE MODE;
DO $$ BEGIN IF EXISTS(SELECT 1 FROM public.operation_automation_occurrences) THEN RAISE EXCEPTION 'occurrence_history_exists' USING ERRCODE='55000'; END IF; END $$;
DROP FUNCTION public.read_operation_automation_occurrence_operation(uuid,uuid,uuid);
DROP FUNCTION public.materialize_operation_automation_occurrence(uuid,uuid,uuid,jsonb);
DROP FUNCTION operation_automation_private.occurrence_receipt(public.operation_automation_occurrences);
DROP TABLE public.operation_automation_occurrences;
DROP FUNCTION operation_automation_private.guard_occurrence();
DROP FUNCTION operation_automation_private.occurrence_command(jsonb);
NOTIFY pgrst,'reload schema';
COMMIT;
