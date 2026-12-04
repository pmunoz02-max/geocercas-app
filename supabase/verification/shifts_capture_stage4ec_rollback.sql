-- REVIEW ONLY. Remove only own-plan discovery; preserve all captures and 4E-B RPCs.
BEGIN;SET LOCAL lock_timeout='2s';
DROP FUNCTION public.list_shift_capture_plans(uuid,uuid,uuid,text);
NOTIFY pgrst,'reload schema';COMMIT;
