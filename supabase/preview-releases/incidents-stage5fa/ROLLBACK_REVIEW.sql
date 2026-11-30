-- Review only. Never discard populated priority/responsible history.
BEGIN;
SET LOCAL lock_timeout='2s';
SET LOCAL statement_timeout='15s';
LOCK TABLE public.incident_triage,public.incident_triage_events,public.incident_triage_operations IN ACCESS EXCLUSIVE MODE;
DO $$ BEGIN
 IF EXISTS(SELECT FROM public.incident_triage) OR EXISTS(SELECT FROM public.incident_triage_events) OR EXISTS(SELECT FROM public.incident_triage_operations)
 THEN RAISE EXCEPTION 'rollback_refused_nonempty'; END IF;
END $$;
DROP FUNCTION public.list_incident_responsibles(uuid,uuid,uuid);
DROP FUNCTION public.read_incident_triage(uuid,uuid,uuid,bigint);
DROP FUNCTION public.save_incident_triage(uuid,uuid,uuid,jsonb);
DROP TABLE public.incident_triage_operations,public.incident_triage_events,public.incident_triage;
DROP FUNCTION incident_triage_private.authorize_manager(uuid,uuid,boolean);
DROP FUNCTION incident_triage_private.immutable_history();
DROP SCHEMA incident_triage_private;
COMMIT;
