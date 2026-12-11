-- Review only: removes API/functions only, preserves every 4GA row and trigger.
BEGIN;
SET LOCAL lock_timeout='2s';
DROP FUNCTION public.save_shift_review(uuid,uuid,uuid,jsonb);
DROP FUNCTION public.read_shift_reviews(uuid,uuid,uuid,uuid,bigint);
DROP FUNCTION operation_shifts_private.review_source(uuid,uuid);
COMMIT;
