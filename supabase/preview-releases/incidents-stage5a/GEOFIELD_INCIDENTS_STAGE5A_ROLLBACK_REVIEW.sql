-- Review only. Separate exact approval required before any remote rollback.
BEGIN;
SET LOCAL lock_timeout='2s';
SET LOCAL statement_timeout='15s';
LOCK TABLE public.incident_categories,public.incident_subcategories IN ACCESS EXCLUSIVE MODE;
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM public.incident_categories) OR EXISTS(SELECT 1 FROM public.incident_subcategories) THEN
  RAISE EXCEPTION 'catalog_not_empty_preserve_history' USING ERRCODE='55000';
 END IF;
END $$;
DROP TABLE public.incident_subcategories;
DROP TABLE public.incident_categories;
COMMIT;
