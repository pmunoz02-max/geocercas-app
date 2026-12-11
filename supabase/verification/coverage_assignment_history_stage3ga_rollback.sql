-- REVIEW ONLY. Empty foundation only; independent authorization if needed remotely.
BEGIN;
SET LOCAL lock_timeout='2s';
SET LOCAL statement_timeout='15s';
LOCK TABLE public.operation_assignment_versions IN ACCESS EXCLUSIVE MODE;
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM public.operation_assignment_versions) THEN
  RAISE EXCEPTION 'assignment_history_present';
 END IF;
END $$;
DROP TABLE public.operation_assignment_versions;
DROP FUNCTION operation_assignment_history_private.prepare_version();
DROP FUNCTION operation_assignment_history_private.immutable_version();
DROP SCHEMA operation_assignment_history_private;
COMMIT;
