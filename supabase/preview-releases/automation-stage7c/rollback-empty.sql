-- Preview only. Refuse data loss; do not remove 7A/7B.
BEGIN;
SET LOCAL lock_timeout='5s';
LOCK TABLE public.operation_automation_executions,public.operation_automation_execution_operations IN ACCESS EXCLUSIVE MODE;
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM public.operation_automation_executions) OR EXISTS(SELECT 1 FROM public.operation_automation_execution_operations) THEN
  RAISE EXCEPTION 'execution_history_exists' USING ERRCODE='55000';
 END IF;
END $$;
DROP FUNCTION public.read_operation_automation_execution(uuid,uuid,uuid);
DROP FUNCTION public.control_operation_automation(uuid,uuid,uuid,uuid,jsonb);
DROP FUNCTION operation_automation_private.sources_current(uuid,uuid);
DROP FUNCTION operation_automation_private.execution_document(public.operation_automation_executions);
DROP TABLE public.operation_automation_execution_operations;
DROP TABLE public.operation_automation_executions;
NOTIFY pgrst,'reload schema';
COMMIT;
