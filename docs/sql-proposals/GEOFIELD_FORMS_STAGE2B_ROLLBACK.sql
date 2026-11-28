-- REVIEW ONLY. Preview only; refuses to remove any Forms 2B history.
BEGIN;
SET LOCAL lock_timeout='5s';
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM public.dynamic_form_assignments) OR EXISTS(SELECT 1 FROM public.dynamic_form_responses)
 OR EXISTS(SELECT 1 FROM public.operations_events WHERE action LIKE 'forms:%') THEN RAISE EXCEPTION 'forms_history_present_rollback_refused';END IF;
END $$;
DROP FUNCTION public.read_dynamic_forms(uuid,uuid,text,uuid,uuid);
DROP FUNCTION public.save_dynamic_form(uuid,uuid,uuid,text,jsonb);
DROP FUNCTION public.dynamic_form_context(uuid,uuid,uuid,boolean);
DROP TABLE public.dynamic_form_responses;
DROP TABLE public.dynamic_form_assignments;
DROP FUNCTION public.guard_dynamic_assignment();
DROP FUNCTION public.guard_dynamic_response();
ALTER TABLE public.dynamic_form_versions DROP CONSTRAINT dynamic_version_form_reference;
ALTER TABLE public.operations_events DROP CONSTRAINT operations_events_entity_type_check;
ALTER TABLE public.operations_events ADD CONSTRAINT operations_events_entity_type_check CHECK(entity_type IN ('settings','unit','order','participant','crew'));
COMMIT;
