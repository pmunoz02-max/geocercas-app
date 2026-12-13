BEGIN;
SET LOCAL lock_timeout='2s';SET LOCAL statement_timeout='15s';
DROP FUNCTION public.request_template_operation_automation(uuid,uuid,uuid,jsonb);
DROP FUNCTION public.recover_template_operation_automation(uuid,uuid,uuid);
DROP FUNCTION operation_automation_templates_private.receipt(public.operation_automation_template_origins);
NOTIFY pgrst,'reload schema';
COMMIT;
