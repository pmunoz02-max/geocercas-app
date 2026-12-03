-- REVIEW ONLY: exclusively Preview mujwsfhkocsuuahlrssn. Exact approval required.
-- Idempotent policy RPCs and fenced delegated coordination. No HTTP/UI, worker or cron.
BEGIN;
SET LOCAL lock_timeout='5s'; SET LOCAL statement_timeout='30s';
CREATE TABLE public.operation_automation_settings_operations (
 org_id uuid NOT NULL, operation_id uuid NOT NULL, actor_id uuid NOT NULL,
 event_version bigint NOT NULL CHECK(event_version>0),
 command jsonb NOT NULL CHECK(jsonb_typeof(command)='object' AND octet_length(command::text)<=4096),
 command_sha256 text NOT NULL CHECK(command_sha256 ~ '^[0-9a-f]{64}$'),
 recorded_at timestamptz NOT NULL CHECK(isfinite(recorded_at)),
 receipt jsonb NOT NULL CHECK(jsonb_typeof(receipt)='object' AND octet_length(receipt::text)<=16384),
 PRIMARY KEY(org_id,operation_id), UNIQUE(org_id,event_version),
 FOREIGN KEY(org_id,event_version) REFERENCES public.operation_automation_settings_events(org_id,version) ON DELETE RESTRICT,
 FOREIGN KEY(org_id,actor_id) REFERENCES public.org_members(org_id,user_id) ON DELETE RESTRICT
);
CREATE INDEX operation_automation_settings_operations_actor ON public.operation_automation_settings_operations(org_id,actor_id);
CREATE TABLE public.operation_automation_delegated_cycles (
 org_id uuid NOT NULL, cycle_id uuid NOT NULL, settings_version bigint NOT NULL CHECK(settings_version>0),
 delegated_actor_id uuid NOT NULL, admitted_at timestamptz NOT NULL CHECK(isfinite(admitted_at)),
 PRIMARY KEY(org_id,cycle_id),
 FOREIGN KEY(org_id,cycle_id) REFERENCES public.operation_automation_cycles(org_id,id) ON DELETE RESTRICT,
 FOREIGN KEY(org_id,settings_version) REFERENCES public.operation_automation_settings_events(org_id,version) ON DELETE RESTRICT,
 FOREIGN KEY(org_id,delegated_actor_id) REFERENCES public.org_members(org_id,user_id) ON DELETE RESTRICT
);
CREATE INDEX operation_automation_delegated_cycles_time ON public.operation_automation_delegated_cycles(org_id,admitted_at DESC,cycle_id);
CREATE INDEX operation_automation_delegated_cycles_policy ON public.operation_automation_delegated_cycles(org_id,settings_version);
CREATE INDEX operation_automation_delegated_cycles_actor ON public.operation_automation_delegated_cycles(org_id,delegated_actor_id);
CREATE INDEX operation_automation_cycle_operations_budget ON public.operation_automation_cycle_operations(org_id,recorded_at,cycle_id) WHERE occurrence_id IS NOT NULL;
ALTER TABLE public.operation_automation_settings_operations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.operation_automation_delegated_cycles ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.operation_automation_settings_operations,public.operation_automation_delegated_cycles FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION operation_automation_private.settings_command(c jsonb) RETURNS jsonb
LANGUAGE plpgsql IMMUTABLE SECURITY INVOKER SET search_path='' SET timezone='UTC' SET datestyle='ISO,YMD' AS $$
DECLARE a text; k text; v bigint; expiry timestamptz; delegate uuid;
BEGIN
 IF c IS NULL OR jsonb_typeof(c) IS DISTINCT FROM 'object' OR octet_length(c::text)>4096
 OR jsonb_typeof(c->'action') IS DISTINCT FROM 'string' OR jsonb_typeof(c->'reason') IS DISTINCT FROM 'string'
 OR length(c->>'reason') NOT BETWEEN 1 AND 240 OR btrim(c->>'reason')<>c->>'reason' THEN RAISE EXCEPTION 'invalid_settings_command' USING ERRCODE='22023'; END IF;
 a:=c->>'action';
 IF a='initialize' THEN
  IF c-ARRAY['action','reason']<>'{}'::jsonb THEN RAISE EXCEPTION 'invalid_settings_command' USING ERRCODE='22023'; END IF;
  RETURN c;
 END IF;
 IF a NOT IN ('configure','enable','disable','emergency_stop','clear_emergency')
 OR jsonb_typeof(c->'expected_version') IS DISTINCT FROM 'string' OR c->>'expected_version' !~ '^[1-9][0-9]{0,18}$'
 THEN RAISE EXCEPTION 'invalid_settings_command' USING ERRCODE='22023'; END IF;
 BEGIN v:=(c->>'expected_version')::bigint; EXCEPTION WHEN numeric_value_out_of_range THEN RAISE EXCEPTION 'invalid_settings_command' USING ERRCODE='22023'; END;
 IF v=9223372036854775807 THEN RAISE EXCEPTION 'invalid_settings_command' USING ERRCODE='22023'; END IF;
 IF a<>'configure' THEN
  IF c-ARRAY['action','reason','expected_version']<>'{}'::jsonb THEN RAISE EXCEPTION 'invalid_settings_command' USING ERRCODE='22023'; END IF;
  RETURN c;
 END IF;
 IF NOT c ?& ARRAY['delegated_actor_id','delegation_expires_at','min_cycle_interval_seconds','max_cycles_per_hour','max_candidates_per_cycle','max_materializations_per_utc_day']
 OR c-ARRAY['action','reason','expected_version','delegated_actor_id','delegation_expires_at','min_cycle_interval_seconds','max_cycles_per_hour','max_candidates_per_cycle','max_materializations_per_utc_day']<>'{}'::jsonb
 THEN RAISE EXCEPTION 'invalid_settings_command' USING ERRCODE='22023'; END IF;
 IF c->'delegated_actor_id'='null'::jsonb THEN
  IF c->'delegation_expires_at'<>'null'::jsonb THEN RAISE EXCEPTION 'invalid_settings_command' USING ERRCODE='22023'; END IF;
 ELSE
  IF jsonb_typeof(c->'delegated_actor_id') IS DISTINCT FROM 'string' OR c->>'delegated_actor_id' !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  OR jsonb_typeof(c->'delegation_expires_at') IS DISTINCT FROM 'string' OR c->>'delegation_expires_at' !~ '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,6})?Z$'
  THEN RAISE EXCEPTION 'invalid_settings_command' USING ERRCODE='22023'; END IF;
  BEGIN delegate:=(c->>'delegated_actor_id')::uuid; expiry:=(c->>'delegation_expires_at')::timestamptz;
  EXCEPTION WHEN invalid_datetime_format OR datetime_field_overflow THEN RAISE EXCEPTION 'invalid_settings_command' USING ERRCODE='22023'; END;
  IF NOT isfinite(expiry) THEN RAISE EXCEPTION 'invalid_settings_command' USING ERRCODE='22023'; END IF;
 END IF;
 FOREACH k IN ARRAY ARRAY['min_cycle_interval_seconds','max_cycles_per_hour','max_candidates_per_cycle','max_materializations_per_utc_day'] LOOP
  IF jsonb_typeof(c->k) IS DISTINCT FROM 'number' OR c->>k !~ '^[1-9][0-9]{0,3}$' THEN RAISE EXCEPTION 'invalid_settings_command' USING ERRCODE='22023'; END IF;
 END LOOP;
 IF (c->>'min_cycle_interval_seconds')::int NOT BETWEEN 300 AND 3600 OR (c->>'max_cycles_per_hour')::int NOT BETWEEN 1 AND 12
 OR (c->>'max_candidates_per_cycle')::int NOT BETWEEN 1 AND 5 OR (c->>'max_materializations_per_utc_day')::int NOT BETWEEN 1 AND 100
 THEN RAISE EXCEPTION 'invalid_settings_command' USING ERRCODE='22023'; END IF;
 RETURN (c-'delegated_actor_id'-'delegation_expires_at')||jsonb_build_object('delegated_actor_id',delegate,'delegation_expires_at',CASE WHEN expiry IS NULL THEN NULL ELSE to_char(expiry AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') END);
END $$;
CREATE FUNCTION operation_automation_private.settings_document(s public.operation_automation_settings) RETURNS jsonb
LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' SET timezone='UTC' AS $$
 SELECT (to_jsonb(s)-'version')||jsonb_build_object('version',s.version::text)
$$;
CREATE FUNCTION operation_automation_private.settings_receipt(p_actor uuid,p_operation uuid,c jsonb,s public.operation_automation_settings) RETURNS jsonb
LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$
 SELECT jsonb_build_object('schema_version',1,'kind','automation_settings_receipt','org_id',s.org_id,'user_id',p_actor,'operation_id',p_operation,
 'historical_receipt',true,'trigger_installed',false,'dispatch_enabled',false,'command',c,'settings',operation_automation_private.settings_document(s))
$$;
CREATE FUNCTION operation_automation_private.guard_settings_operation() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE s public.operation_automation_settings%ROWTYPE; c jsonb; a text;
BEGIN
 SELECT * INTO s FROM public.operation_automation_settings WHERE org_id=NEW.org_id;
 c:=operation_automation_private.settings_command(NEW.command); a:=c->>'action';
 IF s.org_id IS NULL OR s.version<>NEW.event_version OR s.last_actor_id<>NEW.actor_id OR s.updated_at<>NEW.recorded_at OR c<>NEW.command
 OR NEW.command_sha256<>encode(sha256(convert_to(c::text,'UTF8')),'hex') OR s.change_reason<>c->>'reason'
 OR (a='initialize' AND s.version<>1) OR (a<>'initialize' AND s.version<>(c->>'expected_version')::bigint+1)
 OR (a='enable' AND NOT s.periodic_enabled) OR (a='disable' AND s.periodic_enabled)
 OR (a='emergency_stop' AND (NOT s.emergency_stop OR s.periodic_enabled)) OR (a='clear_emergency' AND (s.emergency_stop OR s.periodic_enabled))
 OR (a='configure' AND (s.delegated_actor_id IS DISTINCT FROM (c->>'delegated_actor_id')::uuid OR s.delegation_expires_at IS DISTINCT FROM (c->>'delegation_expires_at')::timestamptz
 OR s.min_cycle_interval_seconds<>(c->>'min_cycle_interval_seconds')::int OR s.max_cycles_per_hour<>(c->>'max_cycles_per_hour')::int
 OR s.max_candidates_per_cycle<>(c->>'max_candidates_per_cycle')::int OR s.max_materializations_per_utc_day<>(c->>'max_materializations_per_utc_day')::int))
 OR NEW.receipt IS DISTINCT FROM operation_automation_private.settings_receipt(NEW.actor_id,NEW.operation_id,c,s)
 THEN RAISE EXCEPTION 'invalid_settings_operation' USING ERRCODE='55000'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER operation_automation_settings_operation_guard BEFORE INSERT ON public.operation_automation_settings_operations FOR EACH ROW EXECUTE FUNCTION operation_automation_private.guard_settings_operation();

CREATE FUNCTION public.write_operation_automation_settings(p_org uuid,p_actor uuid,p_operation uuid,p_command jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET timezone='UTC' SET datestyle='ISO,YMD' SET lock_timeout='2s' SET statement_timeout='15s' AS $$
DECLARE c jsonb; s public.operation_automation_settings%ROWTYPE; op public.operation_automation_settings_operations%ROWTYPE; result jsonb;
BEGIN
 PERFORM operation_automation_private.require_actor(p_org,p_actor);
 c:=operation_automation_private.settings_command(p_command);
 IF c->>'action'<>'emergency_stop' THEN PERFORM operation_automation_private.require_automation_settings_owner(p_org,p_actor); END IF;
 IF p_operation IS NULL THEN RAISE EXCEPTION 'invalid_operation' USING ERRCODE='22023'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(p_org::text||':policy',71040));
 SELECT * INTO op FROM public.operation_automation_settings_operations WHERE org_id=p_org AND operation_id=p_operation;
 IF FOUND THEN
  IF op.actor_id<>p_actor OR op.command<>c THEN RAISE EXCEPTION 'operation_conflict' USING ERRCODE='PT409'; END IF;
  RETURN op.receipt;
 END IF;
 IF c->>'action'='initialize' THEN
  IF EXISTS(SELECT 1 FROM public.operation_automation_settings WHERE org_id=p_org) THEN RAISE EXCEPTION 'settings_already_initialized' USING ERRCODE='PT409'; END IF;
  INSERT INTO public.operation_automation_settings(org_id,version,created_by,last_actor_id,change_reason)
  VALUES(p_org,1,p_actor,p_actor,c->>'reason') RETURNING * INTO s;
 ELSE
  SELECT * INTO s FROM public.operation_automation_settings WHERE org_id=p_org FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'settings_not_found' USING ERRCODE='P0002'; END IF;
  IF s.version<>(c->>'expected_version')::bigint THEN RAISE EXCEPTION 'automation_settings_version_conflict' USING ERRCODE='PT409'; END IF;
  IF c->>'action'='configure' THEN
   UPDATE public.operation_automation_settings SET delegated_actor_id=(c->>'delegated_actor_id')::uuid,delegation_expires_at=(c->>'delegation_expires_at')::timestamptz,
    min_cycle_interval_seconds=(c->>'min_cycle_interval_seconds')::int,max_cycles_per_hour=(c->>'max_cycles_per_hour')::smallint,
    max_candidates_per_cycle=(c->>'max_candidates_per_cycle')::smallint,max_materializations_per_utc_day=(c->>'max_materializations_per_utc_day')::smallint,
    version=version+1,last_actor_id=p_actor,change_reason=c->>'reason' WHERE org_id=p_org RETURNING * INTO s;
  ELSE
   UPDATE public.operation_automation_settings SET periodic_enabled=CASE WHEN c->>'action'='enable' THEN true WHEN c->>'action' IN ('disable','emergency_stop') THEN false ELSE periodic_enabled END,
    emergency_stop=CASE WHEN c->>'action'='emergency_stop' THEN true WHEN c->>'action'='clear_emergency' THEN false ELSE emergency_stop END,
    version=version+1,last_actor_id=p_actor,change_reason=c->>'reason' WHERE org_id=p_org RETURNING * INTO s;
  END IF;
 END IF;
 result:=operation_automation_private.settings_receipt(p_actor,p_operation,c,s);
 INSERT INTO public.operation_automation_settings_operations VALUES(p_org,p_operation,p_actor,s.version,c,encode(sha256(convert_to(c::text,'UTF8')),'hex'),s.updated_at,result);
 RETURN result;
END $$;
CREATE FUNCTION public.read_operation_automation_settings(p_org uuid,p_actor uuid,p_operation uuid DEFAULT NULL) RETURNS jsonb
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

CREATE FUNCTION operation_automation_private.assert_delegated_policy(s public.operation_automation_settings,p_actor uuid,p_version bigint) RETURNS void
LANGUAGE plpgsql VOLATILE SECURITY INVOKER SET search_path='' AS $$
BEGIN
 IF p_version IS NULL OR p_version<=0 OR s.org_id IS NULL OR s.version<>p_version OR NOT s.periodic_enabled OR s.emergency_stop
 OR s.delegated_actor_id IS DISTINCT FROM p_actor OR s.delegation_expires_at<=clock_timestamp() THEN
  RAISE EXCEPTION 'automation_policy_conflict' USING ERRCODE='PT409';
 END IF;
END $$;
CREATE FUNCTION operation_automation_private.guard_delegated_cycle() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE s public.operation_automation_settings%ROWTYPE; c public.operation_automation_cycles%ROWTYPE;
BEGIN
 SELECT * INTO s FROM public.operation_automation_settings WHERE org_id=NEW.org_id FOR UPDATE;
 PERFORM operation_automation_private.assert_delegated_policy(s,NEW.delegated_actor_id,NEW.settings_version);
 SELECT * INTO c FROM public.operation_automation_cycles WHERE org_id=NEW.org_id AND id=NEW.cycle_id;
 IF c.id IS NULL OR c.version<>1 OR c.created_by<>NEW.delegated_actor_id OR c.status<>'running' OR c.created_at<>NEW.admitted_at THEN RAISE EXCEPTION 'invalid_delegated_cycle' USING ERRCODE='55000'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER operation_automation_delegated_cycle_guard BEFORE INSERT ON public.operation_automation_delegated_cycles FOR EACH ROW EXECUTE FUNCTION operation_automation_private.guard_delegated_cycle();
DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['operation_automation_settings_operations','operation_automation_delegated_cycles'] LOOP
  EXECUTE format('CREATE TRIGGER record_frozen BEFORE UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION operation_automation_private.freeze_record()',t);
  EXECUTE format('CREATE TRIGGER truncate_frozen BEFORE TRUNCATE ON public.%I FOR EACH STATEMENT EXECUTE FUNCTION operation_automation_private.freeze_record()',t);
 END LOOP;
END $$;


CREATE FUNCTION operation_automation_private.materialize_occurrence_core(p_org uuid,p_actor uuid,p_operation uuid,p_command jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' SET timezone='UTC' SET datestyle='ISO,YMD' SET lock_timeout='2s' SET statement_timeout='15s' AS $$
DECLARE c jsonb; r public.operation_automation_recurrences%ROWTYPE; o public.operation_automation_occurrences%ROWTYPE; due timestamptz; moment timestamptz;
BEGIN
 PERFORM operation_automation_private.require_actor(p_org,p_actor);
 IF p_operation IS NULL THEN RAISE EXCEPTION 'invalid_operation' USING ERRCODE='22023'; END IF;
 c:=operation_automation_private.occurrence_command(p_command);
 PERFORM pg_advisory_xact_lock(hashtextextended(p_org::text||':occurrence-operation:'||p_operation::text,71022));
 SELECT * INTO o FROM public.operation_automation_occurrences WHERE org_id=p_org AND operation_id=p_operation;
 IF FOUND THEN
  IF o.actor_id<>p_actor OR o.command<>c THEN RAISE EXCEPTION 'operation_conflict' USING ERRCODE='PT409'; END IF;
  RETURN o.receipt;
 END IF;
 SELECT * INTO r FROM public.operation_automation_recurrences WHERE org_id=p_org AND id=(c->>'recurrence_id')::uuid FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'recurrence_not_found' USING ERRCODE='P0002'; END IF;
 IF r.status<>'active' OR r.version<>(c->>'expected_version')::bigint THEN RAISE EXCEPTION 'recurrence_version_conflict' USING ERRCODE='PT409'; END IF;
 PERFORM operation_automation_private.require_actor(r.org_id,r.created_by);
 IF NOT operation_automation_private.sources_current(r.org_id,r.template_job_id) THEN RAISE EXCEPTION 'source_version_conflict' USING ERRCODE='40001'; END IF;
 o.local_date:=(c->>'local_date')::date;
 IF o.local_date NOT BETWEEN r.starts_on AND r.ends_on OR (r.cadence='weekly' AND extract(isodow FROM o.local_date)<>r.iso_weekday) THEN RAISE EXCEPTION 'invalid_occurrence_date' USING ERRCODE='22023'; END IF;
 IF EXISTS(SELECT 1 FROM public.operation_automation_occurrences WHERE org_id=p_org AND recurrence_id=r.id AND local_date=o.local_date) THEN RAISE EXCEPTION 'occurrence_already_materialized' USING ERRCODE='PT409'; END IF;
 due:=operation_automation_private.recurrence_local_instant(o.local_date+r.local_time,r.time_zone);
 IF due IS NULL OR due IS DISTINCT FROM (c->>'expected_due_at')::timestamptz THEN RAISE EXCEPTION 'occurrence_resolution_conflict' USING ERRCODE='PT409'; END IF;
 moment:=clock_timestamp();
 -- Future only; revalidation in guard occurs after schedule insertion as well.
 IF due<moment+interval '1 minute' OR due>moment+interval '7 days' THEN RAISE EXCEPTION 'occurrence_window_conflict' USING ERRCODE='PT409'; END IF;
 o.id:=gen_random_uuid();o.org_id:=p_org;o.operation_id:=p_operation;o.actor_id:=p_actor;o.recurrence_id:=r.id;o.recurrence_version:=r.version;
 o.due_at:=due;o.expires_at:=due+r.window_minutes*interval '1 minute';o.command:=c;o.command_sha256:=encode(sha256(convert_to(c::text,'UTF8')),'hex');o.recurrence_snapshot:=to_jsonb(r);
 -- The internal schedule operation uses the new occurrence UUID, never a client schedule id.
 o.schedule_receipt:=public.write_operation_automation_schedule(p_org,p_actor,o.id,jsonb_build_object('action','create','template_job_id',r.template_job_id,'due_at',c->>'expected_due_at','expires_at',to_char(o.expires_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"')));
 o.schedule_id:=(o.schedule_receipt->'schedule'->>'id')::uuid;o.recorded_at:=clock_timestamp();o.receipt:=operation_automation_private.occurrence_receipt(o);
 INSERT INTO public.operation_automation_occurrences SELECT (o).*;
 RETURN o.receipt;
END $$;

CREATE FUNCTION operation_automation_private.write_cycle_core(p_org uuid,p_actor uuid,p_operation uuid,p_command jsonb,p_policy_version bigint) RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' SET timezone='UTC' SET datestyle='ISO,YMD' SET lock_timeout='2s' SET statement_timeout='15s' AS $$
DECLARE cmd jsonb; prior public.operation_automation_cycle_operations%ROWTYPE; c public.operation_automation_cycles%ROWTYPE;
 plan jsonb; item jsonb; child public.operation_automation_cycle_items%ROWTYPE; effect jsonb; receipt jsonb; ordinal integer:=0; occurrence uuid; policy public.operation_automation_settings%ROWTYPE; candidate_limit integer:=5;
BEGIN
 PERFORM operation_automation_private.require_actor(p_org,p_actor);
 IF p_operation IS NULL THEN RAISE EXCEPTION 'invalid_operation' USING ERRCODE='22023'; END IF;
 cmd:=operation_automation_private.cycle_command(p_command);
 PERFORM pg_advisory_xact_lock(hashtextextended(p_org::text||':cycle-operation:'||p_operation::text,71030));
 SELECT * INTO prior FROM public.operation_automation_cycle_operations WHERE org_id=p_org AND operation_id=p_operation;
 IF FOUND THEN
  IF prior.actor_id<>p_actor OR prior.command<>cmd THEN RAISE EXCEPTION 'operation_conflict' USING ERRCODE='PT409'; END IF;
  RETURN prior.receipt;
 END IF;
 IF cmd->>'action'='acquire' THEN
  -- Serialize acquisition only; the unique partial index also protects all other writers.
  PERFORM pg_advisory_xact_lock(hashtextextended(p_org::text||':cycle-acquire',71031));
  IF EXISTS(SELECT 1 FROM public.operation_automation_cycles WHERE org_id=p_org AND status='running') THEN RAISE EXCEPTION 'cycle_busy' USING ERRCODE='PT409'; END IF;
  IF EXISTS(SELECT 1 FROM public.operation_automation_cycles WHERE org_id=p_org AND slot_at=date_trunc('minute',clock_timestamp())) THEN RAISE EXCEPTION 'cycle_slot_conflict' USING ERRCODE='PT409'; END IF;
  IF EXISTS(SELECT 1 FROM public.operation_automation_cycle_items WHERE org_id=p_org AND operation_id=p_operation) THEN RAISE EXCEPTION 'reserved_item_operation' USING ERRCODE='PT409'; END IF;
  INSERT INTO public.operation_automation_cycles(org_id,operation_id,created_by,last_actor_id,kind,status,version,attempt)
  VALUES(p_org,p_operation,p_actor,p_actor,'materialize_only','running',1,1) RETURNING * INTO c;
  IF p_policy_version IS NOT NULL THEN
   SELECT * INTO policy FROM public.operation_automation_settings WHERE org_id=p_org;
   PERFORM operation_automation_private.assert_delegated_policy(policy,p_actor,p_policy_version);
   INSERT INTO public.operation_automation_delegated_cycles VALUES(p_org,c.id,p_policy_version,p_actor,c.created_at);
   candidate_limit:=policy.max_candidates_per_cycle;
  END IF;
  plan:=public.read_operation_automation_occurrence_candidates(p_org,p_actor,NULL,candidate_limit);
  IF jsonb_array_length(plan->'items')>candidate_limit THEN RAISE EXCEPTION 'automation_candidate_limit' USING ERRCODE='54000'; END IF;
  INSERT INTO public.operation_automation_cycle_plans VALUES(p_org,c.id,plan);
  FOR item IN SELECT value FROM jsonb_array_elements(plan->'items') LOOP
   ordinal:=ordinal+1;
   INSERT INTO public.operation_automation_cycle_items(org_id,cycle_id,operation_id,ordinal,command)
   VALUES(p_org,c.id,gen_random_uuid(),ordinal,operation_automation_private.occurrence_command(jsonb_build_object('action','materialize','recurrence_id',item->'recurrence_id',
    'expected_version',item->'recurrence_version','local_date',item->'local_date','expected_due_at',item->'due_at')));
  END LOOP;
 ELSE
  SELECT * INTO c FROM public.operation_automation_cycles WHERE org_id=p_org AND id=(cmd->>'cycle_id')::uuid FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'cycle_not_found' USING ERRCODE='P0002'; END IF;
  IF c.version<>(cmd->>'expected_version')::bigint OR c.lease_token<>(cmd->>'lease_token')::uuid OR c.status<>'running' THEN RAISE EXCEPTION 'cycle_lease_conflict' USING ERRCODE='PT409'; END IF;
  IF cmd->>'action'<>'stop' AND c.created_by<>p_actor THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
  IF cmd->>'action'<>'materialize' AND EXISTS(SELECT 1 FROM public.operation_automation_cycle_items WHERE org_id=p_org AND operation_id=p_operation) THEN RAISE EXCEPTION 'reserved_item_operation' USING ERRCODE='PT409'; END IF;
  IF cmd->>'action'='reclaim' THEN
   UPDATE public.operation_automation_cycles SET version=version+1,attempt=attempt+1,lease_token=gen_random_uuid(),last_actor_id=p_actor WHERE org_id=p_org AND id=c.id RETURNING * INTO c;
  ELSIF cmd->>'action'='stop' THEN
   UPDATE public.operation_automation_cycles SET version=version+1,status='stopped',stop_reason=cmd->>'reason',last_actor_id=p_actor WHERE org_id=p_org AND id=c.id RETURNING * INTO c;
  ELSIF cmd->>'action'='complete' THEN
   IF EXISTS(SELECT 1 FROM public.operation_automation_cycle_items i WHERE i.org_id=p_org AND i.cycle_id=c.id
    AND NOT EXISTS(SELECT 1 FROM public.operation_automation_cycle_operations o WHERE o.org_id=i.org_id AND o.cycle_id=i.cycle_id AND o.operation_id=i.operation_id AND o.occurrence_id IS NOT NULL)) THEN RAISE EXCEPTION 'cycle_items_pending' USING ERRCODE='PT409'; END IF;
   UPDATE public.operation_automation_cycles SET version=version+1,status='completed',last_actor_id=p_actor WHERE org_id=p_org AND id=c.id RETURNING * INTO c;
  ELSIF cmd->>'action'='materialize' THEN
   IF c.lease_until<=clock_timestamp() OR c.deadline_at<=clock_timestamp() THEN RAISE EXCEPTION 'cycle_lease_conflict' USING ERRCODE='PT409'; END IF;
   SELECT * INTO child FROM public.operation_automation_cycle_items WHERE org_id=p_org AND cycle_id=c.id AND operation_id=p_operation;
   IF NOT FOUND THEN RAISE EXCEPTION 'cycle_item_not_found' USING ERRCODE='P0002'; END IF;
   -- Same row lock, version and token protect the entire effect, including slow dependency locks.
   IF p_policy_version IS NULL THEN
    effect:=public.materialize_operation_automation_occurrence(p_org,p_actor,p_operation,child.command);
   ELSE
    effect:=operation_automation_private.materialize_occurrence_core(p_org,p_actor,p_operation,child.command);
   END IF;
   IF c.lease_until<=clock_timestamp() OR c.deadline_at<=clock_timestamp() THEN RAISE EXCEPTION 'cycle_lease_conflict' USING ERRCODE='PT409'; END IF;
   occurrence:=(effect->'occurrence'->>'id')::uuid;
  END IF;
 END IF;
 IF cmd->>'action'<>'stop' AND (c.lease_until<=clock_timestamp() OR c.deadline_at<=clock_timestamp()) THEN RAISE EXCEPTION 'cycle_lease_conflict' USING ERRCODE='PT409'; END IF;
 receipt:=operation_automation_private.cycle_receipt(p_actor,p_operation,cmd,c,effect);
 INSERT INTO public.operation_automation_cycle_operations(org_id,operation_id,cycle_id,actor_id,event_version,command,command_sha256,occurrence_id,recorded_at,receipt)
 VALUES(p_org,p_operation,c.id,p_actor,c.version,cmd,encode(sha256(convert_to(cmd::text,'UTF8')),'hex'),occurrence,clock_timestamp(),receipt);
 IF cmd->>'action'<>'stop' AND (c.lease_until<=clock_timestamp() OR c.deadline_at<=clock_timestamp()) THEN RAISE EXCEPTION 'cycle_lease_conflict' USING ERRCODE='PT409'; END IF;
 RETURN receipt;
END $$;

CREATE OR REPLACE FUNCTION public.materialize_operation_automation_occurrence(p_org uuid,p_actor uuid,p_operation uuid,p_command jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET timezone='UTC' SET datestyle='ISO,YMD' SET lock_timeout='2s' SET statement_timeout='15s' AS $$
BEGIN
 PERFORM operation_automation_private.require_actor(p_org,p_actor);
 IF EXISTS(SELECT 1 FROM public.operation_automation_cycle_items i JOIN public.operation_automation_delegated_cycles d USING(org_id,cycle_id) WHERE i.org_id=p_org AND i.operation_id=p_operation) THEN
  RAISE EXCEPTION 'delegated_cycle_required' USING ERRCODE='42501';
 END IF;
 RETURN operation_automation_private.materialize_occurrence_core(p_org,p_actor,p_operation,p_command);
END $$;

CREATE OR REPLACE FUNCTION public.write_operation_automation_cycle(p_org uuid,p_actor uuid,p_operation uuid,p_command jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET timezone='UTC' SET datestyle='ISO,YMD' SET lock_timeout='2s' SET statement_timeout='15s' AS $$
DECLARE cmd jsonb;
BEGIN
 PERFORM operation_automation_private.require_actor(p_org,p_actor);
 cmd:=operation_automation_private.cycle_command(p_command);
 IF EXISTS(SELECT 1 FROM public.operation_automation_delegated_cycles d WHERE d.org_id=p_org AND (d.cycle_id=(cmd->>'cycle_id')::uuid
  OR EXISTS(SELECT 1 FROM public.operation_automation_cycles c WHERE c.org_id=d.org_id AND c.id=d.cycle_id AND c.operation_id=p_operation)
  OR EXISTS(SELECT 1 FROM public.operation_automation_cycle_items i WHERE i.org_id=d.org_id AND i.cycle_id=d.cycle_id AND i.operation_id=p_operation)
  OR EXISTS(SELECT 1 FROM public.operation_automation_cycle_operations o WHERE o.org_id=d.org_id AND o.cycle_id=d.cycle_id AND o.operation_id=p_operation))) THEN
  RAISE EXCEPTION 'delegated_cycle_required' USING ERRCODE='42501';
 END IF;
 RETURN operation_automation_private.write_cycle_core(p_org,p_actor,p_operation,cmd,NULL);
END $$;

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

