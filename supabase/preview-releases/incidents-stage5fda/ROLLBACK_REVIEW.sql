-- REVIEW ONLY. Removes only this reader and its dedicated index; no data deletion.
BEGIN;
SET LOCAL lock_timeout='2s';
SET LOCAL statement_timeout='15s';
DROP FUNCTION public.read_incident_management_report(uuid,uuid,timestamptz,uuid);
DROP INDEX public.incidents_management_report_cursor_idx;
COMMIT;
