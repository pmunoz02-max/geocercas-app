-- REVIEW ONLY. Removes 4E-B entry points/helpers; preserves 4E-A captures and history.
BEGIN;
SET LOCAL lock_timeout='2s';SET LOCAL statement_timeout='15s';
DROP FUNCTION public.save_shift_capture(uuid,uuid,uuid,jsonb,text);
DROP FUNCTION public.read_shift_captures(uuid,uuid,uuid,uuid,text);
DROP FUNCTION operation_shifts_private.capture_receipt(public.operation_shift_captures);
DROP FUNCTION operation_shifts_private.capture_authorize(uuid,uuid,text,boolean);
NOTIFY pgrst,'reload schema';
COMMIT;
