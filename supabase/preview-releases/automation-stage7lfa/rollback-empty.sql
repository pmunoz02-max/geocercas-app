-- REVIEW ONLY. Empty rollback refuses any state/history. No CASCADE.
BEGIN;
SET LOCAL lock_timeout='5s'; SET LOCAL statement_timeout='30s';
LOCK TABLE operation_automation_trigger_private.control,operation_automation_trigger_private.organizations,operation_automation_trigger_private.events,operation_automation_trigger_private.ticks,operation_automation_trigger_private.position IN ACCESS EXCLUSIVE MODE;
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM operation_automation_trigger_private.control)
 OR EXISTS(SELECT 1 FROM operation_automation_trigger_private.organizations)
 OR EXISTS(SELECT 1 FROM operation_automation_trigger_private.events)
 OR EXISTS(SELECT 1 FROM operation_automation_trigger_private.ticks)
 OR EXISTS(SELECT 1 FROM operation_automation_trigger_private.position) THEN
 RAISE EXCEPTION 'trigger_history_exists' USING ERRCODE='55000'; END IF;
END $$;
DROP TABLE operation_automation_trigger_private.position;
DROP TABLE operation_automation_trigger_private.ticks;
DROP TABLE operation_automation_trigger_private.events;
DROP TABLE operation_automation_trigger_private.organizations;
DROP TABLE operation_automation_trigger_private.control;
DROP FUNCTION operation_automation_trigger_private.guard_position();
DROP FUNCTION operation_automation_trigger_private.guard_tick();
DROP FUNCTION operation_automation_trigger_private.guard_event();
DROP FUNCTION operation_automation_trigger_private.audit_config();
DROP FUNCTION operation_automation_trigger_private.guard_config();
DROP FUNCTION operation_automation_trigger_private.reject_history_mutation();
DROP SCHEMA operation_automation_trigger_private;
COMMIT;
