-- REVIEW ONLY. Separate exact approval required for any remote rollback.
-- Never remove the audit after catalog mutations; stop if journal or events contain rows.
BEGIN;
SET LOCAL lock_timeout='2s';
SET LOCAL statement_timeout='15s';
LOCK TABLE public.incident_catalog_operations,public.incident_catalog_events IN ACCESS EXCLUSIVE MODE;
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM public.incident_catalog_operations) OR EXISTS(SELECT 1 FROM public.incident_catalog_events) THEN
  RAISE EXCEPTION 'catalog_audit_not_empty_preserve_history' USING ERRCODE='55000';
 END IF;
END $$;
DROP FUNCTION public.save_incident_catalog(uuid,uuid,uuid,text,text,jsonb);
DROP FUNCTION public.read_incident_catalog(uuid,uuid,text,text,uuid,uuid,uuid,bigint,integer);
DROP FUNCTION incident_catalog_private.authorize(uuid,uuid,boolean);
DROP SCHEMA incident_catalog_private;
DROP TABLE public.incident_catalog_events;
DROP TABLE public.incident_catalog_operations;
COMMIT;
