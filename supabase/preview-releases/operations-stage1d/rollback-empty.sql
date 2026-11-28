-- REVIEW ONLY. Rollback only when all photo metadata and stored objects are absent.
BEGIN;
SET LOCAL lock_timeout='5s';
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM public.work_device_events) OR EXISTS(SELECT 1 FROM public.work_progress_photos) OR EXISTS(SELECT 1 FROM storage.objects WHERE bucket_id='operations-evidence') THEN RAISE EXCEPTION 'Preserve evidence: rollback refused'; END IF;
END $$;
DROP FUNCTION public.read_work_execution_device(uuid,uuid,boolean,text,uuid,uuid);
DROP FUNCTION public.save_work_execution_device(uuid,uuid,boolean,uuid,text,jsonb);
DROP TABLE public.work_device_events;
DROP FUNCTION public.read_operations_setup(uuid,uuid,text,uuid);
DROP FUNCTION public.attach_work_photo(uuid,uuid,boolean,uuid,jsonb);
DROP FUNCTION public.read_work_photos(uuid,uuid,boolean,uuid,boolean);
DROP FUNCTION public.operations_photo_entry(uuid,uuid,boolean,uuid,boolean);
DROP TABLE public.work_progress_photos;
-- Empty private bucket intentionally remains. Remove only through the Storage API after review.
NOTIFY pgrst,'reload schema';
COMMIT;
