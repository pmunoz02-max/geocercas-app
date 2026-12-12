-- Separate authorization required. Preserves all sources and earlier readers.
BEGIN;
SET LOCAL lock_timeout='2s'; SET LOCAL statement_timeout='15s';
DROP FUNCTION public.read_gps_attribution_page(uuid,uuid,uuid,timestamptz,timestamptz,integer,integer,timestamptz,timestamptz,uuid);
COMMIT;
