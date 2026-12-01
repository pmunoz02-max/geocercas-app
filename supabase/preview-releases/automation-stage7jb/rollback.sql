-- REVIEW ONLY: remove only new readers/resolver, preserve definitions and history.
BEGIN;
SET LOCAL lock_timeout='5s'; SET LOCAL statement_timeout='30s';
DROP FUNCTION public.resolve_operation_automation_recurrence(uuid,uuid,uuid,timestamptz,integer,integer);
DROP FUNCTION public.read_operation_automation_recurrences(uuid,uuid,uuid,uuid,integer);
DROP FUNCTION operation_automation_private.recurrence_local_instant(timestamp,text);
DROP FUNCTION operation_automation_private.recurrence_document(public.operation_automation_recurrences);
DROP FUNCTION operation_automation_private.require_recurrence_reader(uuid,uuid);
NOTIFY pgrst,'reload schema';
COMMIT;
