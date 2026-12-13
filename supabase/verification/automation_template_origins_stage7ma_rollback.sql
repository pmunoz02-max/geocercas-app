BEGIN;
SET LOCAL lock_timeout='2s';SET LOCAL statement_timeout='15s';
DO $$BEGIN IF EXISTS(SELECT 1 FROM public.operation_automation_template_origins) THEN RAISE EXCEPTION 'template_origin_history_not_empty';END IF;END$$;
DROP TABLE public.operation_automation_template_origins;
DROP FUNCTION operation_automation_templates_private.prepare_origin();
DROP FUNCTION operation_automation_templates_private.immutable_origin();
DROP SCHEMA operation_automation_templates_private;
COMMIT;
