-- REVIEW ONLY. Empty 2C-A rollback. Never remove populated evidence/history.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='30s';
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM public.dynamic_form_photos) OR EXISTS(SELECT 1 FROM public.dynamic_form_versions WHERE definition->'schema_version'='2'::jsonb)
 OR EXISTS(SELECT 1 FROM storage.objects WHERE bucket_id='dynamic-form-evidence-preview') THEN RAISE EXCEPTION 'forms_2c_history_preserved';END IF;
END $$;
DROP TABLE public.dynamic_form_photos;
DROP FUNCTION public.guard_dynamic_form_photo();
DROP TRIGGER dynamic_form_v2_units_guard ON public.dynamic_form_versions;
DROP FUNCTION public.guard_dynamic_form_units();
ALTER TABLE public.dynamic_form_versions DROP CONSTRAINT dynamic_form_versions_definition_check1;
ALTER TABLE public.dynamic_form_versions ADD CONSTRAINT dynamic_form_versions_definition_check1 CHECK(coalesce(
 definition->'schema_version'='1'::jsonb AND jsonb_typeof(definition->'title')='object'
 AND jsonb_typeof(definition->'fields')='array' AND jsonb_array_length(definition->'fields') BETWEEN 1 AND 50,false));
DELETE FROM storage.buckets WHERE id='dynamic-form-evidence-preview';
COMMIT;
