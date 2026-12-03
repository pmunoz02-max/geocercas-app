-- REVIEW ONLY 7L-F-C: scoped read API. Preview mujwsfhkocsuuahlrssn.
BEGIN;SET LOCAL lock_timeout='5s';SET LOCAL statement_timeout='30s';
DO $$ BEGIN
 IF md5(replace(pg_get_functiondef('operation_automation_private.settings_receipt(uuid,uuid,jsonb,public.operation_automation_settings)'::regprocedure),chr(13)||chr(10),chr(10)))<>'af24e0e71994494732a0ef99ae9e0b29'
 OR md5(replace(pg_get_functiondef('public.read_operation_automation_settings(uuid,uuid,uuid)'::regprocedure),chr(13)||chr(10),chr(10)))<>'bf4526d7a2722110ece9b8a0280f84dd' THEN
 RAISE EXCEPTION 'trigger_read_prior_definition_mismatch' USING ERRCODE='55000'; END IF;
END $$;
CREATE FUNCTION operation_automation_trigger_private.scheduler_state() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path='' AS $$
DECLARE n integer:=0;a boolean:=false;v boolean:=false;
 expected text:='SET statement_timeout=''15s''; SET lock_timeout=''2s''; SET geofield.project_ref=''mujwsfhkocsuuahlrssn''; SELECT operation_automation_trigger_private.run_tick();';
BEGIN
 IF to_regclass('cron.job') IS NOT NULL THEN
  EXECUTE 'SELECT count(*),coalesce(bool_or(active),false),count(*)=1 AND coalesce(bool_and(database=current_database() AND username=''postgres'' AND schedule=''* * * * *'' AND command=$1),false) FROM cron.job WHERE jobname=''geofield-preview-materialize-v1'''
  INTO n,a,v USING expected;
 END IF;
 RETURN jsonb_build_object('installed',n>0,'active',a,'verified',v);
END $$;
CREATE FUNCTION operation_automation_trigger_private.tick_document(t operation_automation_trigger_private.ticks) RETURNS jsonb
LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' SET timezone='UTC' AS $$
 SELECT (to_jsonb(t)-ARRAY['settings_version','control_version','organization_version'])||
 jsonb_build_object('settings_version',t.settings_version::text,'control_version',t.control_version::text,'organization_version',t.organization_version::text)
$$;
CREATE FUNCTION public.read_operation_automation_trigger(p_org uuid,p_actor uuid,p_mode text DEFAULT 'status',p_tick uuid DEFAULT NULL,p_before timestamptz DEFAULT NULL,p_cutoff timestamptz DEFAULT NULL,p_limit integer DEFAULT 20) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' SET timezone='UTC' SET lock_timeout='2s' SET statement_timeout='15s' AS $$
DECLARE moment timestamptz:=statement_timestamp();cutoff timestamptz;result jsonb;items jsonb;more boolean;last_slot timestamptz;
 ctl operation_automation_trigger_private.control%ROWTYPE;
 enrollment operation_automation_trigger_private.organizations%ROWTYPE;
 policy public.operation_automation_settings%ROWTYPE;
 tick operation_automation_trigger_private.ticks%ROWTYPE;
 scheduler jsonb;delegation boolean:=false;budget boolean:=false;ready boolean:=false;next_at timestamptz;running uuid;
 gc bigint;gm bigint;oc bigint;om bigint;hour_count bigint;day_count bigint;state jsonb;
BEGIN
 PERFORM operation_automation_private.require_recurrence_reader(p_org,p_actor);
 IF p_mode IS NULL OR p_mode NOT IN ('status','history','detail') OR p_limit IS NULL OR p_limit NOT BETWEEN 1 AND 50
 OR (p_mode='detail' AND (p_tick IS NULL OR p_before IS NOT NULL OR p_cutoff IS NOT NULL))
 OR (p_mode<>'detail' AND p_tick IS NOT NULL) OR (p_mode='status' AND (p_before IS NOT NULL OR p_cutoff IS NOT NULL))
 OR ((p_before IS NULL)<>(p_cutoff IS NULL))
 OR (p_before IS NOT NULL AND (NOT isfinite(p_before) OR NOT isfinite(p_cutoff) OR p_before<>date_trunc('minute',p_before) OR p_cutoff>moment OR p_before>p_cutoff))
 THEN RAISE EXCEPTION 'invalid_trigger_query' USING ERRCODE='22023'; END IF;
 result:=jsonb_build_object('schema_version',1,'kind','automation_trigger_'||p_mode,'org_id',p_org,'user_id',p_actor,'queried_at',moment,'states_as_of_query',true,'dispatch_enabled',false,'report_execution_enabled',false);
 IF p_mode='detail' THEN
  SELECT * INTO tick FROM operation_automation_trigger_private.ticks WHERE org_id=p_org AND id=p_tick;
  IF NOT FOUND THEN RAISE EXCEPTION 'tick_not_found' USING ERRCODE='P0002'; END IF;
  RETURN result||jsonb_build_object('tick',operation_automation_trigger_private.tick_document(tick));
 ELSIF p_mode='history' THEN
  cutoff:=coalesce(p_cutoff,moment);
  SELECT count(*)>p_limit INTO more FROM (SELECT 1 FROM operation_automation_trigger_private.ticks WHERE org_id=p_org AND finished_at<=cutoff AND (p_before IS NULL OR slot_at<p_before) ORDER BY slot_at DESC LIMIT p_limit+1) x;
  SELECT coalesce(jsonb_agg(operation_automation_trigger_private.tick_document(t) ORDER BY t.slot_at DESC),'[]'::jsonb),min(t.slot_at) INTO items,last_slot
   FROM (SELECT * FROM operation_automation_trigger_private.ticks WHERE org_id=p_org AND finished_at<=cutoff AND (p_before IS NULL OR slot_at<p_before) ORDER BY slot_at DESC LIMIT p_limit) t;
  RETURN result||jsonb_build_object('history_cutoff',cutoff,'items',items,'has_more',more,'next_before',CASE WHEN more THEN last_slot END);
 END IF;
 SELECT * INTO ctl FROM operation_automation_trigger_private.control WHERE singleton;
 SELECT * INTO enrollment FROM operation_automation_trigger_private.organizations WHERE org_id=p_org;
 SELECT * INTO policy FROM public.operation_automation_settings WHERE org_id=p_org;
 scheduler:=operation_automation_trigger_private.scheduler_state();
 delegation:=coalesce(policy.periodic_enabled AND NOT policy.emergency_stop AND policy.delegation_expires_at>moment
 AND EXISTS(SELECT 1 FROM public.org_members WHERE org_id=p_org AND user_id=policy.delegated_actor_id AND is_active AND role IN ('owner','admin'))
 AND EXISTS(SELECT 1 FROM public.memberships WHERE org_id=p_org AND user_id=policy.delegated_actor_id AND revoked_at IS NULL AND role IN ('owner','admin')),false);
 SELECT coalesce(sum(accepted_cycles),0),coalesce(sum(materializations),0) INTO gc,gm FROM operation_automation_trigger_private.ticks WHERE pilot_id=ctl.pilot_id;
 SELECT coalesce(sum(accepted_cycles),0),coalesce(sum(materializations),0) INTO oc,om FROM operation_automation_trigger_private.ticks WHERE pilot_id=ctl.pilot_id AND org_id=p_org;
 SELECT count(*) INTO hour_count FROM public.operation_automation_delegated_cycles WHERE org_id=p_org AND admitted_at>moment-interval '1 hour';
 SELECT count(*) INTO day_count FROM public.operation_automation_cycle_operations o JOIN public.operation_automation_delegated_cycles d USING(org_id,cycle_id) WHERE o.org_id=p_org AND o.occurrence_id IS NOT NULL AND o.recorded_at>=date_trunc('day',moment) AND o.recorded_at<date_trunc('day',moment)+interval '1 day';
 SELECT max(admitted_at)+policy.min_cycle_interval_seconds*interval '1 second' INTO next_at FROM public.operation_automation_delegated_cycles WHERE org_id=p_org;
 SELECT id INTO running FROM public.operation_automation_cycles WHERE org_id=p_org AND status='running';
 budget:=coalesce(gc<ctl.max_pilot_cycles AND (ctl.max_pilot_materializations=0 OR gm<ctl.max_pilot_materializations)
 AND oc<enrollment.max_pilot_cycles AND (enrollment.max_pilot_materializations=0 OR om<enrollment.max_pilot_materializations)
 AND hour_count<policy.max_cycles_per_hour AND day_count<policy.max_materializations_per_utc_day,false);
 ready:=coalesce(to_regprocedure('operation_automation_trigger_private.run_tick()') IS NOT NULL AND (scheduler->>'verified')::boolean AND (scheduler->>'active')::boolean AND ctl.enabled AND ctl.pilot_expires_at>moment
 AND enrollment.admitted AND NOT enrollment.blocked AND enrollment.pilot_expires_at>moment AND delegation AND budget AND running IS NULL AND (next_at IS NULL OR next_at<=moment),false);
 SELECT * INTO tick FROM operation_automation_trigger_private.ticks WHERE org_id=p_org ORDER BY slot_at DESC LIMIT 1;
 state:=jsonb_build_object('runner_installed',to_regprocedure('operation_automation_trigger_private.run_tick()') IS NOT NULL,
 'scheduler_installed',(scheduler->>'installed')::boolean,'scheduler_active',(scheduler->>'active')::boolean,'scheduler_verified',(scheduler->>'verified')::boolean,
 'global_configured',ctl.singleton IS NOT NULL,'global_enabled',coalesce(ctl.enabled,false),'global_expires_at',ctl.pilot_expires_at,
 'admission_configured',enrollment.org_id IS NOT NULL,'admitted',coalesce(enrollment.admitted,false),'blocked',coalesce(enrollment.blocked,false),
 'admission_expires_at',enrollment.pilot_expires_at,'consecutive_failures',coalesce(enrollment.consecutive_failures,0),
 'delegation_valid',delegation,'delegation_expires_at',policy.delegation_expires_at,'emergency_stop',coalesce(policy.emergency_stop,false),
 'budget_available',budget,'authorization_ready',ready,'next_cycle_not_before',next_at,'running_cycle_id',running,
 'last_tick',CASE WHEN tick.id IS NULL THEN NULL ELSE operation_automation_trigger_private.tick_document(tick) END);
 RETURN result||jsonb_build_object('state',state);
END $$;
REVOKE ALL ON FUNCTION public.read_operation_automation_trigger(uuid,uuid,text,uuid,timestamptz,timestamptz,integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.read_operation_automation_trigger(uuid,uuid,text,uuid,timestamptz,timestamptz,integer) TO service_role;
REVOKE ALL ON FUNCTION operation_automation_trigger_private.scheduler_state(),operation_automation_trigger_private.tick_document(operation_automation_trigger_private.ticks) FROM PUBLIC,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION operation_automation_private.settings_receipt(p_actor uuid,p_operation uuid,c jsonb,s public.operation_automation_settings) RETURNS jsonb
LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$
 SELECT jsonb_build_object('schema_version',1,'kind','automation_settings_receipt','org_id',s.org_id,'user_id',p_actor,'operation_id',p_operation,
 'historical_receipt',true,'trigger_installed',(operation_automation_trigger_private.scheduler_state()->>'installed')::boolean,'dispatch_enabled',false,'command',c,'settings',operation_automation_private.settings_document(s))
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
  'configured',s.org_id IS NOT NULL,'effective_periodic_enabled',coalesce(active,false),'trigger_installed',(operation_automation_trigger_private.scheduler_state()->>'installed')::boolean,'dispatch_enabled',false,
  'settings',CASE WHEN s.org_id IS NULL THEN NULL ELSE operation_automation_private.settings_document(s) END);
END $$;
NOTIFY pgrst,'reload schema';
COMMIT;
