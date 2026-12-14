BEGIN;
SET LOCAL lock_timeout='2s';
DROP FUNCTION public.read_incident_action_report(uuid,uuid,jsonb,uuid);
COMMIT;
