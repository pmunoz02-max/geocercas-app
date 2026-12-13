BEGIN;
SET LOCAL lock_timeout='2s';SET LOCAL statement_timeout='15s';
DROP FUNCTION public.read_template_operation_origin(uuid,uuid,uuid);
NOTIFY pgrst,'reload schema';
COMMIT;
