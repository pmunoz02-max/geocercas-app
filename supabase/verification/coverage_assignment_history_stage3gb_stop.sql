-- REVIEW ONLY. Independent authorization. Stops capture, retains every snapshot.
BEGIN;
SET LOCAL lock_timeout='2s';SET LOCAL statement_timeout='15s';
LOCK TABLE public.activities,public.asignaciones,public.personal IN SHARE ROW EXCLUSIVE MODE;
UPDATE operation_assignment_history_private.activation SET stopped_at=pg_catalog.clock_timestamp() WHERE singleton AND stopped_at IS NULL;
DROP TRIGGER aa_operation_assignment_history_guard ON public.asignaciones;
DROP TRIGGER aa_operation_assignment_history_guard ON public.activities;
DROP TRIGGER aa_operation_assignment_history_guard ON public.personal;
DROP TRIGGER zz_operation_assignment_history_capture ON public.asignaciones;
DROP TRIGGER zz_operation_assignment_history_dependency ON public.activities;
DROP TRIGGER zz_operation_assignment_history_dependency ON public.personal;
-- Private helpers and all snapshots remain closed. Separate migration required to restart.
COMMIT;
