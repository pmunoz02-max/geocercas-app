-- REVIEW ONLY. Preview only; not automatically executed.
-- Refuses to remove populated history. Prefer disabling UI/API and retaining data.
BEGIN;
SET LOCAL lock_timeout='5s';
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM public.work_crews) OR EXISTS(SELECT 1 FROM public.work_crew_memberships)
 OR EXISTS(SELECT 1 FROM public.work_participant_crews)
 OR EXISTS(SELECT 1 FROM public.operations_events WHERE entity_type='crew' OR action LIKE 'crew:%') THEN
  RAISE EXCEPTION 'crew_history_present_rollback_refused';
 END IF;
END $$;
DROP FUNCTION public.read_operations_crews(uuid,uuid,text,uuid,uuid);
DROP FUNCTION public.save_operations_crew(uuid,uuid,uuid,text,jsonb);
DROP TABLE public.work_participant_crews;
DROP TABLE public.work_crew_memberships;
DROP TABLE public.work_crews;
ALTER TABLE public.operations_events DROP CONSTRAINT operations_events_entity_type_check;
ALTER TABLE public.operations_events ADD CONSTRAINT operations_events_entity_type_check CHECK(entity_type IN ('settings','unit','order','participant'));
COMMIT;
