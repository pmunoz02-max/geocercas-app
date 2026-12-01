-- REVIEW ONLY. Refuse rollback with history; no CASCADE.
BEGIN;
SET LOCAL lock_timeout='5s'; SET LOCAL statement_timeout='30s';
LOCK TABLE public.operation_automation_recurrences,public.operation_automation_recurrence_events IN ACCESS EXCLUSIVE MODE;
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM public.operation_automation_recurrences) OR EXISTS(SELECT 1 FROM public.operation_automation_recurrence_events) THEN RAISE EXCEPTION 'recurrence_data_exists' USING ERRCODE='55000'; END IF;
END $$;
DROP TABLE public.operation_automation_recurrence_events;
DROP TABLE public.operation_automation_recurrences;
DROP FUNCTION operation_automation_private.seed_recurrence_event();
DROP FUNCTION operation_automation_private.guard_recurrence_event();
DROP FUNCTION operation_automation_private.guard_recurrence();
COMMIT;
