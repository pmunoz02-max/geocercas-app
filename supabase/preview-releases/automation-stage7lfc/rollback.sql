BEGIN;SET LOCAL lock_timeout='5s';SET LOCAL statement_timeout='30s';
DO $$BEGIN IF (operation_automation_trigger_private.scheduler_state()->>'installed')::boolean THEN RAISE EXCEPTION 'scheduler_prevents_read_rollback' USING ERRCODE='55000'; END IF;END$$;
CREATE OR REPLACE FUNCTION operation_automation_private.settings_receipt(p_actor uuid,p_operation uuid,c jsonb,s public.operation_automation_settings) RETURNS jsonb
LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$
 SELECT jsonb_build_object('schema_version',1,'kind','automation_settings_receipt','org_id',s.org_id,'user_id',p_actor,'operation_id',p_operation,
 'historical_receipt',true,'trigger_installed',false,'dispatch_enabled',false,'command',c,'settings',operation_automation_private.settings_document(s))
$$;
CREATE OR REPLACE FUNCTION public.read_operation_automation_settings(p_org uuid,p_actor uuid,p_operation uuid DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' SET timezone='UTC' SET lock_timeout='2s' SET statement_timeout='15s' AS $$
DECLARE s public.operation_automation_settings%ROWTYPE; op public.operation_automation_settings_operations%ROWTYPE; active boolean:=false;
BEGIN
 PERFORM operation_automation_private.require_recurrence_reader(p_org,p_actor);
 IF p_operation IS NOT NULL THEN
  SELECT * INTO op FROM public.operation_automation_settings_operations WHERE org_id=p_org AND operation_id=p_operation;
  IF NOT FOUND THEN RAISE EXCEPTION 'settings_operation_not_found' USING ERRCODE='P0002'; END IF;
  IF op.actor_id<>p_actor THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
  IF op.command->>'action'<>'emergency_stop' THEN
   IF NOT EXISTS(SELECT 1 FROM public.org_members WHERE org_id=p_org AND user_id=p_actor AND role='owner') OR NOT EXISTS(SELECT 1 FROM public.memberships WHERE org_id=p_org AND user_id=p_actor AND role='owner') THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
  END IF;
  RETURN op.receipt;
 END IF;
 SELECT * INTO s FROM public.operation_automation_settings WHERE org_id=p_org;
 IF FOUND THEN
  active:=s.periodic_enabled AND NOT s.emergency_stop AND s.delegation_expires_at>statement_timestamp()
   AND EXISTS(SELECT 1 FROM public.org_members WHERE org_id=p_org AND user_id=s.delegated_actor_id AND is_active IS TRUE AND role IN ('owner','admin'))
   AND EXISTS(SELECT 1 FROM public.memberships WHERE org_id=p_org AND user_id=s.delegated_actor_id AND revoked_at IS NULL AND role IN ('owner','admin'));
 END IF;
 RETURN jsonb_build_object('schema_version',1,'kind','automation_settings_detail','org_id',p_org,'user_id',p_actor,'states_as_of_query',true,
  'configured',s.org_id IS NOT NULL,'effective_periodic_enabled',coalesce(active,false),'trigger_installed',false,'dispatch_enabled',false,
  'settings',CASE WHEN s.org_id IS NULL THEN NULL ELSE operation_automation_private.settings_document(s) END);
END $$;
DROP FUNCTION public.read_operation_automation_trigger(uuid,uuid,text,uuid,timestamptz,timestamptz,integer);
DROP FUNCTION operation_automation_trigger_private.tick_document(operation_automation_trigger_private.ticks);
DROP FUNCTION operation_automation_trigger_private.scheduler_state();
NOTIFY pgrst,'reload schema';
COMMIT;
