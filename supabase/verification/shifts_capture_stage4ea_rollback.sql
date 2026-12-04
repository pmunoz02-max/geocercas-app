-- REVIEW ONLY. Rollback only while no captures exist. No CASCADE or history deletion.
BEGIN;
SET LOCAL lock_timeout='2s';
LOCK TABLE public.operation_shift_captures IN ACCESS EXCLUSIVE MODE;
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM public.operation_shift_captures) THEN
  RAISE EXCEPTION 'shift_captures_not_empty';
 END IF;
END $$;
DROP TABLE public.operation_shift_captures;
DROP FUNCTION operation_shifts_private.capture_snapshot();
DROP FUNCTION operation_shifts_private.capture_immutable();
COMMIT;
