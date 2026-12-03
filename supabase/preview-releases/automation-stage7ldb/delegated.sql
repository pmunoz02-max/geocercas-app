CREATE FUNCTION public.write_operation_automation_delegated_cycle(p_org uuid,p_actor uuid,p_operation uuid,p_settings_version bigint,p_command jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET timezone='UTC' SET datestyle='ISO,YMD' SET lock_timeout='2s' SET statement_timeout='15s' AS $$
DECLARE s public.operation_automation_settings%ROWTYPE; b public.operation_automation_delegated_cycles%ROWTYPE;
 op public.operation_automation_cycle_operations%ROWTYPE; cmd jsonb; result jsonb; n bigint; last_cycle timestamptz; effect_at timestamptz;
BEGIN
 PERFORM operation_automation_private.require_actor(p_org,p_actor);
 cmd:=operation_automation_private.cycle_command(p_command);
 IF p_operation IS NULL OR p_settings_version IS NULL OR p_settings_version<=0 THEN RAISE EXCEPTION 'invalid_operation' USING ERRCODE='22023'; END IF;
 -- Global lock order: current actor -> policy advisory/row -> operation -> cycle -> effect.
 PERFORM pg_advisory_xact_lock(hashtextextended(p_org::text||':policy',71040));
 SELECT * INTO s FROM public.operation_automation_settings WHERE org_id=p_org FOR UPDATE;
 PERFORM pg_advisory_xact_lock(hashtextextended(p_org::text||':cycle-operation:'||p_operation::text,71030));
 SELECT * INTO op FROM public.operation_automation_cycle_operations WHERE org_id=p_org AND operation_id=p_operation;
 IF FOUND THEN
  SELECT * INTO b FROM public.operation_automation_delegated_cycles WHERE org_id=p_org AND cycle_id=op.cycle_id;
  IF b.cycle_id IS NULL OR b.settings_version<>p_settings_version OR op.actor_id<>p_actor OR op.command<>cmd THEN RAISE EXCEPTION 'operation_conflict' USING ERRCODE='PT409'; END IF;
  -- Recovery precedes active-policy checks, but never current identity/membership checks.
  RETURN jsonb_build_object('schema_version',1,'kind','automation_delegated_cycle_receipt','org_id',p_org,'user_id',p_actor,'settings_version',b.settings_version::text,'receipt',op.receipt);
 END IF;
 IF cmd->>'action'='acquire' THEN
  PERFORM operation_automation_private.assert_delegated_policy(s,p_actor,p_settings_version);
  SELECT count(*),max(admitted_at) INTO n,last_cycle FROM public.operation_automation_delegated_cycles
   WHERE org_id=p_org AND admitted_at>clock_timestamp()-interval '1 hour';
  IF n>=s.max_cycles_per_hour THEN RAISE EXCEPTION 'automation_hourly_cycle_limit' USING ERRCODE='54000'; END IF;
  -- Look up last admission independently of the rolling-hour aggregate.
  SELECT max(admitted_at) INTO last_cycle FROM public.operation_automation_delegated_cycles WHERE org_id=p_org;
  IF last_cycle IS NOT NULL AND last_cycle+s.min_cycle_interval_seconds*interval '1 second'>clock_timestamp() THEN RAISE EXCEPTION 'automation_cycle_interval' USING ERRCODE='PT409'; END IF;
 ELSE
  SELECT * INTO b FROM public.operation_automation_delegated_cycles WHERE org_id=p_org AND cycle_id=(cmd->>'cycle_id')::uuid;
  IF NOT FOUND THEN RAISE EXCEPTION 'delegated_cycle_not_found' USING ERRCODE='P0002'; END IF;
  IF b.settings_version<>p_settings_version THEN RAISE EXCEPTION 'automation_policy_conflict' USING ERRCODE='PT409'; END IF;
  -- Safe close/recovery remains possible after disable, revocation of the delegate, expiry or cutoff.
  IF cmd->>'action' IN ('reclaim','materialize') THEN PERFORM operation_automation_private.assert_delegated_policy(s,p_actor,p_settings_version); END IF;
 END IF;
 IF cmd->>'action'='materialize' THEN
  SELECT count(*) INTO n FROM public.operation_automation_cycle_operations o JOIN public.operation_automation_delegated_cycles d USING(org_id,cycle_id)
   WHERE o.org_id=p_org AND o.occurrence_id IS NOT NULL AND o.recorded_at>=date_trunc('day',clock_timestamp()) AND o.recorded_at<date_trunc('day',clock_timestamp())+interval '1 day';
  IF n>=s.max_materializations_per_utc_day THEN RAISE EXCEPTION 'automation_daily_effect_limit' USING ERRCODE='54000'; END IF;
 END IF;
 result:=operation_automation_private.write_cycle_core(p_org,p_actor,p_operation,cmd,p_settings_version);
 IF cmd->>'action' IN ('acquire','reclaim','materialize') THEN PERFORM operation_automation_private.assert_delegated_policy(s,p_actor,p_settings_version); END IF;
 IF cmd->>'action'='materialize' THEN
  SELECT recorded_at INTO effect_at FROM public.operation_automation_cycle_operations WHERE org_id=p_org AND operation_id=p_operation;
  SELECT count(*) INTO n FROM public.operation_automation_cycle_operations o JOIN public.operation_automation_delegated_cycles d USING(org_id,cycle_id)
   WHERE o.org_id=p_org AND o.occurrence_id IS NOT NULL AND o.recorded_at>=date_trunc('day',effect_at) AND o.recorded_at<date_trunc('day',effect_at)+interval '1 day';
  IF n>s.max_materializations_per_utc_day THEN RAISE EXCEPTION 'automation_daily_effect_limit' USING ERRCODE='54000'; END IF;
 END IF;
 RETURN jsonb_build_object('schema_version',1,'kind','automation_delegated_cycle_receipt','org_id',p_org,'user_id',p_actor,'settings_version',p_settings_version::text,'receipt',result);
END $$;
CREATE FUNCTION public.read_operation_automation_delegated_cycle(p_org uuid,p_actor uuid,p_cycle uuid DEFAULT NULL,p_operation uuid DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' SET timezone='UTC' SET lock_timeout='2s' SET statement_timeout='15s' AS $$
DECLARE result jsonb; b public.operation_automation_delegated_cycles%ROWTYPE; cid uuid;
BEGIN
 result:=public.read_operation_automation_cycle(p_org,p_actor,p_cycle,p_operation);
 cid:=(result->'cycle'->>'id')::uuid;
 SELECT * INTO b FROM public.operation_automation_delegated_cycles WHERE org_id=p_org AND cycle_id=cid;
 IF NOT FOUND THEN RAISE EXCEPTION 'delegated_cycle_not_found' USING ERRCODE='P0002'; END IF;
 RETURN jsonb_build_object('schema_version',1,'kind',CASE WHEN p_operation IS NULL THEN 'automation_delegated_cycle_detail' ELSE 'automation_delegated_cycle_receipt' END,
  'org_id',p_org,'user_id',p_actor,'settings_version',b.settings_version::text,CASE WHEN p_operation IS NULL THEN 'detail' ELSE 'receipt' END,result);
END $$;
REVOKE ALL ON FUNCTION operation_automation_private.settings_command(jsonb),operation_automation_private.settings_document(public.operation_automation_settings),
 operation_automation_private.settings_receipt(uuid,uuid,jsonb,public.operation_automation_settings),operation_automation_private.guard_settings_operation(),
 operation_automation_private.assert_delegated_policy(public.operation_automation_settings,uuid,bigint),operation_automation_private.guard_delegated_cycle(),
 operation_automation_private.write_cycle_core(uuid,uuid,uuid,jsonb,bigint),operation_automation_private.materialize_occurrence_core(uuid,uuid,uuid,jsonb)
 FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.write_operation_automation_settings(uuid,uuid,uuid,jsonb),public.read_operation_automation_settings(uuid,uuid,uuid),
 public.write_operation_automation_delegated_cycle(uuid,uuid,uuid,bigint,jsonb),public.read_operation_automation_delegated_cycle(uuid,uuid,uuid,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.write_operation_automation_settings(uuid,uuid,uuid,jsonb),public.read_operation_automation_settings(uuid,uuid,uuid),
 public.write_operation_automation_delegated_cycle(uuid,uuid,uuid,bigint,jsonb),public.read_operation_automation_delegated_cycle(uuid,uuid,uuid,uuid) TO service_role;
COMMENT ON TABLE public.operation_automation_delegated_cycles IS '7L-D-B immutable policy generation binding. Only delegated cycles consume policy budgets. Manual 7L-C unchanged; manual endpoints reject bound cycles/child operations. No worker or trigger installed.';
NOTIFY pgrst,'reload schema';
COMMIT;
