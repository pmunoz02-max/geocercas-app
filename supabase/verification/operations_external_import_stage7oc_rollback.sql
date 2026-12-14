-- Refuses to remove any imported history.
BEGIN;
SET LOCAL lock_timeout='2s';SET LOCAL statement_timeout='15s';
LOCK TABLE public.operation_csv_import_batches,public.operation_external_declarations IN ACCESS EXCLUSIVE MODE;
DO $$BEGIN IF EXISTS(SELECT 1 FROM public.operation_csv_import_batches) OR EXISTS(SELECT 1 FROM public.operation_external_declarations) THEN RAISE EXCEPTION 'import_history_not_empty';END IF;END $$;
DROP FUNCTION public.import_operation_external_csv(uuid,uuid,uuid,jsonb),public.read_operation_csv_imports(uuid,uuid,text,uuid,timestamptz,uuid);
DROP FUNCTION operation_csv_import_private.receipt(public.operation_csv_import_batches),operation_csv_import_private.batch_json(public.operation_csv_import_batches);
DROP TABLE public.operation_external_declarations,public.operation_csv_import_batches;
DROP FUNCTION operation_csv_import_private.freeze();
DROP SCHEMA operation_csv_import_private;
COMMIT;
