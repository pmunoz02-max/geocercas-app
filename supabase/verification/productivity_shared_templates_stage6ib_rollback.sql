-- Removes only API/helper functions; all 6I-A history is preserved.
BEGIN;
SET LOCAL lock_timeout='2s';SET LOCAL statement_timeout='15s';
DROP FUNCTION public.save_productivity_shared_template(uuid,uuid,uuid,jsonb);
DROP FUNCTION public.read_productivity_shared_templates(uuid,uuid,text,uuid,uuid,bigint);
DROP FUNCTION operation_report_templates_private.version_json(public.operation_report_template_versions);
DROP FUNCTION operation_report_templates_private.orders_available(uuid,jsonb);
DROP FUNCTION operation_report_templates_private.authorize(uuid,uuid,boolean);
COMMIT;
