-- REVIEW ONLY. Preserve all existing definitions and history; refuse nonempty journal.
BEGIN;
SET LOCAL lock_timeout='5s'; SET LOCAL statement_timeout='30s';
LOCK TABLE public.operation_automation_recurrence_operations IN ACCESS EXCLUSIVE MODE;
DO $$ BEGIN IF EXISTS(SELECT 1 FROM public.operation_automation_recurrence_operations) THEN RAISE EXCEPTION 'recurrence_operations_exist' USING ERRCODE='55000'; END IF; END $$;
DROP FUNCTION public.read_operation_automation_recurrence_operation(uuid,uuid,uuid);
DROP FUNCTION public.write_operation_automation_recurrence(uuid,uuid,uuid,jsonb);
DROP TABLE public.operation_automation_recurrence_operations;
DROP FUNCTION operation_automation_private.guard_recurrence_operation();
DROP FUNCTION operation_automation_private.recurrence_receipt(uuid,uuid,uuid,jsonb,public.operation_automation_recurrences);
DROP FUNCTION operation_automation_private.recurrence_command(jsonb);
NOTIFY pgrst,'reload schema';
COMMIT;
