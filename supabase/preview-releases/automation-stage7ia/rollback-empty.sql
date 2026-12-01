-- REVIEW ONLY: rollback only while both new tables are empty. Never CASCADE.
BEGIN;
SET LOCAL lock_timeout='5s'; SET LOCAL statement_timeout='30s';
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM public.operation_automation_schedules) OR EXISTS(SELECT 1 FROM public.operation_automation_schedule_events) THEN
  RAISE EXCEPTION 'schedule_data_exists' USING ERRCODE='55000';
 END IF;
END $$;
DROP TABLE public.operation_automation_schedule_events;
DROP TABLE public.operation_automation_schedules;
DROP FUNCTION operation_automation_private.seed_schedule_event();
DROP FUNCTION operation_automation_private.guard_schedule_event();
DROP FUNCTION operation_automation_private.guard_schedule();
COMMIT;
