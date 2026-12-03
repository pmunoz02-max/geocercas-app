-- REVIEW ONLY. Refuse rollback once configuration history exists. No CASCADE.
BEGIN;
SET LOCAL lock_timeout='5s'; SET LOCAL statement_timeout='30s';
LOCK TABLE public.operation_automation_settings,public.operation_automation_settings_events IN ACCESS EXCLUSIVE MODE;
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM public.operation_automation_settings) OR EXISTS(SELECT 1 FROM public.operation_automation_settings_events) THEN
  RAISE EXCEPTION 'automation_settings_history_exists' USING ERRCODE='55000';
 END IF;
END $$;
DROP TABLE public.operation_automation_settings_events;
DROP TABLE public.operation_automation_settings;
DROP FUNCTION operation_automation_private.seed_automation_settings_event();
DROP FUNCTION operation_automation_private.guard_automation_settings_event();
DROP FUNCTION operation_automation_private.guard_automation_settings();
DROP FUNCTION operation_automation_private.require_automation_settings_owner(uuid,uuid);
COMMIT;
