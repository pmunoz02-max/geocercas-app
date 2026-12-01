-- Preview only. Removes only the new read-only RPC; preserves all data and prior RPCs.
BEGIN;
SET LOCAL lock_timeout='5s'; SET LOCAL statement_timeout='30s';
DROP FUNCTION public.read_operation_automation_dispatch_candidates(uuid,uuid,integer);
NOTIFY pgrst,'reload schema';
COMMIT;
