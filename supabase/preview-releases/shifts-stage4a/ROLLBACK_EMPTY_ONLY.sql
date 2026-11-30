-- Administrative rollback ONLY if this foundation is empty and has no new dependencies.
BEGIN;
SET LOCAL lock_timeout='2s';
SET LOCAL statement_timeout='15s';
LOCK TABLE public.operation_shift_plans IN ACCESS EXCLUSIVE MODE;
DO $$BEGIN IF EXISTS(SELECT 1 FROM public.operation_shift_plans) THEN RAISE EXCEPTION 'shift_data_exists_preserve_history'; END IF; END$$;
DROP TABLE public.operation_shift_plans;
DROP FUNCTION operation_shifts_private.check_zone();
DROP SCHEMA operation_shifts_private;
COMMIT;
