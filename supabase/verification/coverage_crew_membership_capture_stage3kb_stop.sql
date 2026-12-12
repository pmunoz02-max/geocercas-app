-- REVIEW ONLY. Separate authorization. Stops capture without deleting or reopening history.
BEGIN;
SET LOCAL lock_timeout='2s';SET LOCAL statement_timeout='15s';
LOCK TABLE public.work_crews,public.work_crew_memberships,public.personal IN SHARE ROW EXCLUSIVE MODE;
UPDATE operation_crew_history_private.activation SET stopped_at=pg_catalog.clock_timestamp() WHERE singleton AND stopped_at IS NULL;
DROP TRIGGER aa_operation_crew_history_guard ON public.work_crews;
DROP TRIGGER aa_operation_crew_history_guard ON public.work_crew_memberships;
DROP TRIGGER aa_operation_crew_history_guard ON public.personal;
DROP TRIGGER zz_operation_crew_history_capture ON public.work_crew_memberships;
DROP TRIGGER zz_operation_crew_history_dependency ON public.work_crews;
DROP TRIGGER zz_operation_crew_history_dependency ON public.personal;
-- All snapshots/private helpers and previous assignment-history triggers remain closed and intact.
COMMIT;
