-- REVIEW ONLY. Empty foundation only; never remove review history.
BEGIN;
SET LOCAL lock_timeout='2s';
LOCK TABLE public.operation_shift_reviews IN ACCESS EXCLUSIVE MODE;
DO $$ BEGIN IF EXISTS(SELECT 1 FROM public.operation_shift_reviews) THEN RAISE EXCEPTION 'review_history_present'; END IF; END $$;
DROP TABLE public.operation_shift_reviews;
DROP FUNCTION operation_shifts_private.review_snapshot();
DROP FUNCTION operation_shifts_private.review_immutable();
COMMIT;
