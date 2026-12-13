-- Preserve all assignment and acknowledgement history.
BEGIN;
SET LOCAL lock_timeout='2s';SET LOCAL statement_timeout='15s';
DROP FUNCTION public.read_internal_report_deliveries(uuid,uuid,text,uuid,timestamptz,uuid);
DROP FUNCTION public.read_internal_report_recipients(uuid,uuid,uuid);
DROP INDEX public.operation_report_deliveries_sent_page_idx;
COMMIT;
