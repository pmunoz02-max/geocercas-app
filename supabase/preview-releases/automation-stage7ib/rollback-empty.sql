-- REVIEW ONLY: preserves all 7I-A schedules and events; refuses loss of 7I-B receipts.
BEGIN;
SET LOCAL lock_timeout='5s'; SET LOCAL statement_timeout='30s';
DO $$ BEGIN IF EXISTS(SELECT 1 FROM public.operation_automation_schedule_operations) THEN RAISE EXCEPTION 'schedule_operations_exist' USING ERRCODE='55000'; END IF; END $$;
DROP FUNCTION public.read_operation_automation_schedule(uuid,uuid,text,uuid,jsonb);
DROP FUNCTION public.write_operation_automation_schedule(uuid,uuid,uuid,jsonb);
DROP TABLE public.operation_automation_schedule_operations;
DROP INDEX public.operation_automation_schedules_history_idx;
DROP FUNCTION operation_automation_private.guard_schedule_operation();
DROP FUNCTION operation_automation_private.schedule_document(public.operation_automation_schedules);
DROP FUNCTION operation_automation_private.schedule_command(jsonb);
COMMIT;
