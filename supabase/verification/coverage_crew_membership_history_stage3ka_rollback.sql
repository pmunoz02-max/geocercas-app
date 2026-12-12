-- REVIEW ONLY. Separate authorization if executed remotely. Empty foundation only.
BEGIN;
SET LOCAL lock_timeout='2s';SET LOCAL statement_timeout='15s';
LOCK TABLE public.operation_crew_membership_versions IN ACCESS EXCLUSIVE MODE;
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM public.operation_crew_membership_versions) THEN RAISE EXCEPTION 'crew_membership_history_present';END IF;
END $$;
DROP TABLE public.operation_crew_membership_versions;
DROP FUNCTION operation_crew_history_private.prepare_version();
DROP FUNCTION operation_crew_history_private.immutable_version();
DROP SCHEMA operation_crew_history_private;
COMMIT;
