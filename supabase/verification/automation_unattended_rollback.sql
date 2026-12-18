-- Empty-install rollback only. Never discard policies, reservations or receipts.
BEGIN;
SET LOCAL lock_timeout='5s';SET LOCAL statement_timeout='15s';
LOCK TABLE operation_automation_unattended.policies,operation_automation_unattended.runs,operation_automation_unattended.budgets,operation_automation_unattended.operations,operation_automation_unattended.events IN ACCESS EXCLUSIVE MODE;
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM operation_automation_unattended.policies) OR EXISTS(SELECT 1 FROM operation_automation_unattended.runs)
 OR EXISTS(SELECT 1 FROM operation_automation_unattended.operations) OR EXISTS(SELECT 1 FROM operation_automation_unattended.events)
 THEN RAISE EXCEPTION 'unattended_history_exists' USING ERRCODE='55000';END IF;
END $$;
DROP FUNCTION public.configure_operation_unattended(uuid,uuid,uuid,text,jsonb);
DROP FUNCTION public.claim_operation_unattended(uuid,uuid);
DROP FUNCTION public.step_operation_unattended(uuid,uuid,uuid,text,jsonb);
DROP FUNCTION public.read_operation_unattended(uuid,uuid);
DROP FUNCTION operation_automation_unattended.document(operation_automation_unattended.runs);
DROP TABLE operation_automation_unattended.events,operation_automation_unattended.operations,operation_automation_unattended.budgets,operation_automation_unattended.runs,operation_automation_unattended.policies;
DROP SCHEMA operation_automation_unattended;
COMMIT;
