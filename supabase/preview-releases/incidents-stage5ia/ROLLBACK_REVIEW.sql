-- REVIEW ONLY. Refuse to discard configuration history.
BEGIN;
SET LOCAL lock_timeout='2s';
SET LOCAL statement_timeout='15s';
LOCK TABLE public.incident_form_bindings IN ACCESS EXCLUSIVE MODE;
DO $$ BEGIN
 IF EXISTS(SELECT FROM public.incident_form_bindings) THEN RAISE EXCEPTION 'rollback_refused_nonempty'; END IF;
END $$;
DROP TABLE public.incident_form_bindings;
DROP FUNCTION incident_forms_private.guard_binding();
DROP SCHEMA incident_forms_private;
COMMIT;
