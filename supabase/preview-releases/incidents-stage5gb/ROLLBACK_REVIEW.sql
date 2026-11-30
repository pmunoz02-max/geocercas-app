-- REVIEW ONLY: remove these API entry points, preserve all corrective-action data.
BEGIN;
SET LOCAL lock_timeout='2s';
SET LOCAL statement_timeout='15s';
DROP FUNCTION public.save_incident_corrective_action(uuid,uuid,uuid,jsonb);
DROP FUNCTION public.read_incident_corrective_actions(uuid,uuid,uuid,uuid);
DROP FUNCTION public.read_incident_corrective_action(uuid,uuid,uuid,uuid,bigint);
COMMIT;
