-- PROPOSAL ONLY; separate authorization required. Preserve all incident/history data.
BEGIN;
SET LOCAL lock_timeout='2s';
-- Refuse a rollback once catalog capture is in use, without discarding its history.
LOCK TABLE public.incident_catalog_selections IN ACCESS EXCLUSIVE MODE;
DO $$ BEGIN
 IF EXISTS(SELECT FROM public.incident_catalog_selections) THEN RAISE EXCEPTION 'rollback_refused_nonempty'; END IF;
END $$;
DROP FUNCTION public.create_incident_with_catalog(uuid,uuid,uuid,jsonb);
DROP FUNCTION public.read_incident_with_catalog(uuid,uuid,uuid,timestamptz,uuid);
DROP FUNCTION incident_catalog_private.authorize_capture(uuid,uuid,boolean);
COMMIT;
