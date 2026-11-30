-- REVIEW ONLY. Never discard responses.
BEGIN;
SET LOCAL lock_timeout='2s';
SET LOCAL statement_timeout='15s';
LOCK TABLE public.incident_form_responses IN ACCESS EXCLUSIVE MODE;
DO $$ BEGIN
 IF EXISTS(SELECT FROM public.incident_form_responses) THEN RAISE EXCEPTION 'rollback_refused_nonempty'; END IF;
END $$;
DROP TABLE public.incident_form_responses;
DROP FUNCTION incident_forms_private.guard_response();
COMMIT;
