-- REVIEW ONLY. Refuse to discard any corrective-action history.
BEGIN;
SET LOCAL lock_timeout='2s';
SET LOCAL statement_timeout='15s';
LOCK TABLE public.incident_corrective_actions,public.incident_corrective_action_events,public.incident_corrective_action_operations IN ACCESS EXCLUSIVE MODE;
DO $$ BEGIN
 IF EXISTS(SELECT FROM public.incident_corrective_actions) OR EXISTS(SELECT FROM public.incident_corrective_action_events) OR EXISTS(SELECT FROM public.incident_corrective_action_operations)
 THEN RAISE EXCEPTION 'rollback_refused_nonempty'; END IF;
END $$;
DROP TABLE public.incident_corrective_action_operations,public.incident_corrective_action_events,public.incident_corrective_actions;
DROP FUNCTION incident_actions_private.guard_action();
DROP FUNCTION incident_actions_private.immutable_history();
DROP SCHEMA incident_actions_private;
COMMIT;
