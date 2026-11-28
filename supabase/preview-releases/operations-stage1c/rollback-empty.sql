-- LOCAL ONLY fixture data is synthetic; hosted rollback requires a separate review.
BEGIN;
SET LOCAL lock_timeout='5s';
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM public.work_execution_sessions) OR EXISTS(SELECT 1 FROM public.work_progress_entries) THEN
  RAISE EXCEPTION 'Preserve execution history: rollback refused';
 END IF;
END $$;
DROP FUNCTION public.read_work_execution(uuid,uuid,boolean,text,uuid,uuid);
DROP FUNCTION public.save_work_execution(uuid,uuid,boolean,uuid,text,jsonb);
DROP TABLE public.work_progress_entries;
DROP TABLE public.work_execution_sessions;
ALTER TABLE public.work_order_participants DROP CONSTRAINT work_participants_execution_reference;
NOTIFY pgrst,'reload schema';
COMMIT;
