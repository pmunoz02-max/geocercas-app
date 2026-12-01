-- Preview only, explicit rollback authorization required. Refuses to remove stored requests.
BEGIN;
SET LOCAL lock_timeout='5s';
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM public.operation_automation_jobs) OR EXISTS(SELECT 1 FROM public.operation_automation_job_orders) OR EXISTS(SELECT 1 FROM public.operation_automation_events) THEN
  RAISE EXCEPTION 'automation_rollback_requires_empty_tables';
 END IF;
END $$;
DROP TABLE public.operation_automation_events;
DROP TABLE public.operation_automation_job_orders;
DROP TABLE public.operation_automation_jobs;
DROP FUNCTION operation_automation_private.guard_child();
DROP FUNCTION operation_automation_private.seed_request();
DROP FUNCTION operation_automation_private.guard_request();
DROP FUNCTION operation_automation_private.freeze_record();
DROP SCHEMA operation_automation_private;
COMMIT;
