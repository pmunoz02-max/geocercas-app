-- Removes only the new read function; no table or position deletion.
BEGIN;
SET LOCAL lock_timeout='2s';
DROP FUNCTION public.read_gps_coverage_page(uuid,uuid,timestamptz,timestamptz,uuid,uuid,integer,timestamptz,text,timestamptz,uuid);
COMMIT;
