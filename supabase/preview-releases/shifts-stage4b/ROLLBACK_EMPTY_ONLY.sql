-- Only remove 4B if it has never persisted any operation/event or publication.
BEGIN;
SET LOCAL lock_timeout='2s';
SET LOCAL statement_timeout='15s';
LOCK TABLE public.operation_shift_plans,public.operation_shift_operations,public.operation_shift_events IN ACCESS EXCLUSIVE MODE;
DO $$BEGIN
 IF EXISTS(SELECT FROM public.operation_shift_operations) OR EXISTS(SELECT FROM public.operation_shift_events) OR EXISTS(SELECT FROM public.operation_shift_plans WHERE published_at IS NOT NULL OR published_context IS NOT NULL) THEN
  RAISE EXCEPTION 'shift_history_exists_preserve_data';
 END IF;
END$$;
DROP FUNCTION public.save_shift_plan(uuid,uuid,uuid,text,jsonb);
DROP FUNCTION public.read_shift_plans(uuid,uuid,text,uuid,text,uuid);
DROP FUNCTION operation_shifts_private.authorize(uuid,uuid,boolean);
DROP INDEX public.operation_shift_published_interval_idx;
DROP TABLE public.operation_shift_events;
DROP TABLE public.operation_shift_operations;
ALTER TABLE public.operation_shift_plans DROP CONSTRAINT operation_shift_publication_context, DROP COLUMN published_at, DROP COLUMN published_context;
COMMIT;
