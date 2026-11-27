-- Proposal rollback: only if new audit/idempotency tables are empty.
-- With data, preserve history and review revocation of RPC EXECUTE instead.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='30s';
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM public.operations_requests) OR EXISTS(SELECT 1 FROM public.operations_events)
 THEN RAISE EXCEPTION 'Operations history exists; preserve it and review a non-destructive rollback'; END IF;
END $$;
DROP FUNCTION public.read_operations_core(uuid,uuid,boolean,text,uuid,uuid);
DROP FUNCTION public.save_operations_core(uuid,uuid,uuid,text,jsonb);
DROP FUNCTION public.operations_check_participant(uuid,uuid,uuid,public.work_orders);
DROP FUNCTION public.operations_actor_role(uuid,uuid);
DROP TABLE public.operations_events;
DROP TABLE public.operations_requests;
COMMIT;
