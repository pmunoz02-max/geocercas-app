-- REVIEW ONLY. Preserve all configuration audit/journal history.
BEGIN;
SET LOCAL lock_timeout='2s';
SET LOCAL statement_timeout='15s';
LOCK TABLE public.incident_form_binding_events,public.incident_form_binding_operations IN ACCESS EXCLUSIVE MODE;
DO $$ BEGIN
 IF EXISTS(SELECT FROM public.incident_form_binding_events) OR EXISTS(SELECT FROM public.incident_form_binding_operations) THEN RAISE EXCEPTION 'rollback_refused_nonempty'; END IF;
END $$;
DROP FUNCTION public.save_incident_form_binding(uuid,uuid,uuid,jsonb);
DROP FUNCTION public.read_incident_form_bindings(uuid,uuid,text,uuid,uuid,bigint);
DROP TABLE public.incident_form_binding_events,public.incident_form_binding_operations;
DROP FUNCTION incident_forms_private.immutable_history();
COMMIT;
