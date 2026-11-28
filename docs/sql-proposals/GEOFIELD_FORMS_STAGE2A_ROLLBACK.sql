-- REVIEW ONLY. Refuses removal if any definition/version exists. No CASCADE.
BEGIN;
SET LOCAL lock_timeout='5s';
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM public.dynamic_forms) OR EXISTS(SELECT 1 FROM public.dynamic_form_versions) THEN
  RAISE EXCEPTION 'form_history_present_rollback_refused';
 END IF;
END $$;
DROP TABLE public.dynamic_form_versions;
DROP TABLE public.dynamic_forms;
DROP FUNCTION public.guard_dynamic_form_version();
DROP FUNCTION public.guard_dynamic_form_catalog();
COMMIT;
