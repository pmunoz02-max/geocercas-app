-- PROPOSAL ONLY. Separate authorization required. Never discard used history.
BEGIN;
SET LOCAL lock_timeout='2s';
LOCK TABLE public.incident_catalog_selections IN ACCESS EXCLUSIVE MODE;
DO $$ BEGIN
 IF EXISTS(SELECT FROM public.incident_catalog_selections) THEN
  RAISE EXCEPTION 'rollback_refused_nonempty';
 END IF;
END $$;
DROP TABLE public.incident_catalog_selections;
DROP FUNCTION incident_catalog_private.incident_catalog_selection_guard();
COMMIT;
