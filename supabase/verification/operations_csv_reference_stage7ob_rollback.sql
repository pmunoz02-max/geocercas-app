BEGIN;
SET LOCAL lock_timeout='2s';SET LOCAL statement_timeout='15s';
DROP FUNCTION public.validate_operation_csv_references(uuid,uuid,text,jsonb);
COMMIT;
