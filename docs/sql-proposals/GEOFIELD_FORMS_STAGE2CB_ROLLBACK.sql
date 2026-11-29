-- REVIEW ONLY. Removes 2C-B RPCs only; preserves 2C-A schema and all evidence.
BEGIN;
SET LOCAL lock_timeout='5s';
DROP FUNCTION public.reserve_dynamic_form_photo(uuid,uuid,jsonb);
DROP FUNCTION public.confirm_dynamic_form_photo(uuid,uuid,uuid,jsonb);
DROP FUNCTION public.read_dynamic_form_photos(uuid,uuid,uuid);
DROP FUNCTION public.dynamic_photo_context(uuid,uuid,uuid,boolean);
NOTIFY pgrst,'reload schema';
COMMIT;
