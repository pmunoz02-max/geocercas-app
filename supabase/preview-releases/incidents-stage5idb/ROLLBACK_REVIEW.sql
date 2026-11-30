-- REVIEW ONLY. Preserve every accepted response operation.
BEGIN;
SET LOCAL lock_timeout='2s';SET LOCAL statement_timeout='15s';
LOCK TABLE public.incident_form_response_operations IN ACCESS EXCLUSIVE MODE;
DO $$ BEGIN IF EXISTS(SELECT FROM public.incident_form_response_operations) THEN RAISE EXCEPTION 'rollback_refused_nonempty';END IF;END $$;
DROP FUNCTION public.prepare_incident_form_response(uuid,uuid,uuid,jsonb),public.save_incident_form_response(uuid,uuid,uuid,jsonb),public.read_incident_form_capture(uuid,uuid,uuid),public.read_incident_form_responses(uuid,uuid,uuid,uuid,timestamptz,uuid);
DROP FUNCTION incident_forms_private.check_response_context(uuid,uuid,jsonb),incident_forms_private.capture_context(uuid,uuid,uuid),incident_forms_private.response_digest(uuid,jsonb),incident_forms_private.authorize_incident(uuid,uuid,uuid,boolean);
DROP TABLE public.incident_form_response_operations;
COMMIT;
