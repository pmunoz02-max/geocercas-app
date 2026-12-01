-- Preview only; removes only7B RPC/helpers, preserves every7A request and source.
BEGIN;
SET LOCAL lock_timeout='5s';
DROP FUNCTION public.read_operation_automation(uuid,uuid,text,uuid,jsonb);
DROP FUNCTION public.request_operation_automation(uuid,uuid,uuid,jsonb);
DROP FUNCTION operation_automation_private.request_document(public.operation_automation_jobs,uuid);
DROP FUNCTION operation_automation_private.require_actor(uuid,uuid);
DROP FUNCTION operation_automation_private.canonical_request(jsonb);
NOTIFY pgrst,'reload schema';
COMMIT;
