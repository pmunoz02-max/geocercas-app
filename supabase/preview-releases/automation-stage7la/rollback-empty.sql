-- REVIEW ONLY. Never discard cycle history; no CASCADE.
BEGIN;
SET LOCAL lock_timeout='5s'; SET LOCAL statement_timeout='30s';
LOCK TABLE public.operation_automation_cycles,public.operation_automation_cycle_events IN ACCESS EXCLUSIVE MODE;
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM public.operation_automation_cycles) OR EXISTS(SELECT 1 FROM public.operation_automation_cycle_events) THEN
  RAISE EXCEPTION 'cycle_history_exists' USING ERRCODE='55000';
 END IF;
END $$;
DROP TABLE public.operation_automation_cycle_events;
DROP TABLE public.operation_automation_cycles;
DROP FUNCTION operation_automation_private.seed_cycle_event();
DROP FUNCTION operation_automation_private.guard_cycle_event();
DROP FUNCTION operation_automation_private.guard_cycle();
COMMIT;
