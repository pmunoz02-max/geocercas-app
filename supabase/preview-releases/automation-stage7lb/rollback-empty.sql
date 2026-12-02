-- REVIEW ONLY. Preserve all 7L-A cycles/events and all 7J-F materializations.
BEGIN;
SET LOCAL lock_timeout='5s'; SET LOCAL statement_timeout='30s';
LOCK TABLE public.operation_automation_cycle_plans,public.operation_automation_cycle_items,public.operation_automation_cycle_operations IN ACCESS EXCLUSIVE MODE;
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM public.operation_automation_cycle_plans) OR EXISTS(SELECT 1 FROM public.operation_automation_cycle_items) OR EXISTS(SELECT 1 FROM public.operation_automation_cycle_operations) THEN RAISE EXCEPTION 'cycle_coordination_history_exists' USING ERRCODE='55000'; END IF;
END $$;
DROP FUNCTION public.write_operation_automation_cycle(uuid,uuid,uuid,jsonb);
DROP FUNCTION public.read_operation_automation_cycle(uuid,uuid,uuid,uuid);
DROP TABLE public.operation_automation_cycle_operations;
DROP TABLE public.operation_automation_cycle_items;
DROP TABLE public.operation_automation_cycle_plans;
DROP FUNCTION operation_automation_private.guard_cycle_operation();
DROP FUNCTION operation_automation_private.guard_cycle_item();
DROP FUNCTION operation_automation_private.guard_cycle_plan();
DROP FUNCTION operation_automation_private.cycle_receipt(uuid,uuid,jsonb,public.operation_automation_cycles,jsonb);
DROP FUNCTION operation_automation_private.cycle_document(public.operation_automation_cycles);
DROP FUNCTION operation_automation_private.cycle_command(jsonb);
NOTIFY pgrst,'reload schema';
COMMIT;
