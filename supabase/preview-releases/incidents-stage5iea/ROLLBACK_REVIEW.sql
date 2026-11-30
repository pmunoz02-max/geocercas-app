-- REVIEW ONLY. Refuse rollback if metadata or Storage objects exist. Never deletes files.
BEGIN;
SET LOCAL lock_timeout='2s';
SET LOCAL statement_timeout='15s';
LOCK TABLE public.incident_form_photos IN ACCESS EXCLUSIVE MODE;
LOCK TABLE storage.buckets IN SHARE ROW EXCLUSIVE MODE;
LOCK TABLE storage.objects IN SHARE ROW EXCLUSIVE MODE;
DO $$ BEGIN
 IF EXISTS(SELECT FROM public.incident_form_photos) OR EXISTS(SELECT FROM storage.objects WHERE bucket_id='incident-form-evidence-preview') THEN
  RAISE EXCEPTION 'rollback_refused_nonempty';
 END IF;
 IF NOT EXISTS(SELECT FROM storage.buckets WHERE id='incident-form-evidence-preview' AND name='incident-form-evidence-preview' AND NOT public
  AND file_size_limit=2097152 AND allowed_mime_types=ARRAY['image/jpeg','image/png']) THEN
  RAISE EXCEPTION 'rollback_refused_bucket_changed';
 END IF;
END $$;
DROP TABLE public.incident_form_photos;
DROP FUNCTION incident_forms_private.guard_photo();
DELETE FROM storage.buckets WHERE id='incident-form-evidence-preview';
COMMIT;
